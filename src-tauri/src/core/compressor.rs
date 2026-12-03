use super::cache::{hash_file_md5, read_cache, resolve_cache_path, write_cache};
use super::{DEFAULT_USER_AGENT, TINYPNG_ENDPOINT};
use crate::models::{
    BatchProgressEvent, BatchSummary, CompressionSettings, ImageItemStatus, ImageTaskItem,
    OutputMode, SkipReason,
};
use rand::Rng;
use reqwest::header::{HeaderMap, HeaderValue, CACHE_CONTROL, CONTENT_TYPE, USER_AGENT};
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::future::Future;
use std::path::{Path, PathBuf};
use std::pin::Pin;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::io::AsyncWriteExt;
use tokio::sync::{Mutex, Semaphore};
use tokio_util::sync::CancellationToken;

#[derive(Debug, Clone)]
pub struct CompressOutcome {
    pub tinyfied: bool,
    pub saved_percent: f64,
    pub compressed_size: Option<u64>,
}

pub type StageCallback = Arc<dyn Fn(ImageItemStatus) + Send + Sync>;

pub type CompressImageFn = Arc<
    dyn Fn(
            PathBuf,
            PathBuf,
            f64,
            u64,
            CancellationToken,
            StageCallback,
        ) -> Pin<Box<dyn Future<Output = Result<CompressOutcome, String>> + Send>>
        + Send
        + Sync,
>;

#[derive(Debug, Deserialize)]
struct TinyPngResponse {
    output: Option<TinyPngOutput>,
    message: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TinyPngOutput {
    url: Option<String>,
    ratio: Option<f64>,
    size: Option<u64>,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn random_ipv4() -> String {
    let mut rng = rand::thread_rng();
    format!(
        "{}.{}.{}.{}",
        rng.gen_range(1..=254),
        rng.gen_range(0..=255),
        rng.gen_range(0..=255),
        rng.gen_range(1..=254)
    )
}

pub fn resolve_output_path(item: &ImageTaskItem, settings: &CompressionSettings) -> PathBuf {
    match settings.output_mode {
        OutputMode::Overwrite => PathBuf::from(&item.path),
        OutputMode::OutputDir => {
            let mut target = PathBuf::from(settings.output_dir.trim());
            for segment in item.relative_path.split('/') {
                if !segment.is_empty() {
                    target.push(segment);
                }
            }
            target
        }
    }
}

async fn download_atomic(
    client: &reqwest::Client,
    url: &str,
    target_path: &Path,
    timeout_ms: u64,
    cancel: &CancellationToken,
) -> Result<u64, String> {
    if let Some(parent) = target_path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|err| format!("Failed to create output directory {}: {err}", parent.display()))?;
    }

    let temp_path = PathBuf::from(format!(
        "{}.tinypng-{}-{}.tmp",
        target_path.display(),
        std::process::id(),
        now_ms()
    ));

    let download_result: Result<u64, String> = async {
        let mut response = tokio::select! {
            _ = cancel.cancelled() => return Err("Cancelled".to_string()),
            res = client
                .get(url)
                .header(USER_AGENT, DEFAULT_USER_AGENT)
                .timeout(Duration::from_millis(timeout_ms))
                .send() => res.map_err(|err| format!("Download request failed: {err}"))?,
        };

        if !response.status().is_success() {
            return Err(format!("Download responded with HTTP {}", response.status().as_u16()));
        }

        let mut file = tokio::fs::File::create(&temp_path)
            .await
            .map_err(|err| format!("Failed to create temp file {}: {err}", temp_path.display()))?;

        let mut written: u64 = 0;
        loop {
            let chunk = tokio::select! {
                _ = cancel.cancelled() => return Err("Cancelled".to_string()),
                next = response.chunk() => next.map_err(|err| format!("Download stream failed: {err}"))?,
            };
            let Some(bytes) = chunk else {
                break;
            };
            written += bytes.len() as u64;
            file.write_all(&bytes)
                .await
                .map_err(|err| format!("Failed to write temp file: {err}"))?;
        }

        file.flush()
            .await
            .map_err(|err| format!("Failed to flush temp file: {err}"))?;
        drop(file);

        tokio::fs::rename(&temp_path, target_path)
            .await
            .map_err(|err| format!("Failed to move compressed file to {}: {err}", target_path.display()))?;

        Ok(written)
    }
    .await;

    if download_result.is_err() {
        let _ = tokio::fs::remove_file(&temp_path).await;
    }

    download_result
}

pub fn default_tinypng_compressor() -> CompressImageFn {
    let client = reqwest::Client::builder()
        .build()
        .expect("failed to construct reqwest client");

    Arc::new(
        move |input_path, output_path, min_compress_rate, timeout_ms, cancel, on_stage| {
            let client = client.clone();
            Box::pin(async move {
                if cancel.is_cancelled() {
                    return Err("Cancelled".to_string());
                }

                on_stage(ImageItemStatus::Uploading);
                let bytes = tokio::fs::read(&input_path)
                    .await
                    .map_err(|err| format!("Failed to read {}: {err}", input_path.display()))?;

                let mut headers = HeaderMap::new();
                headers.insert(CACHE_CONTROL, HeaderValue::from_static("no-cache"));
                headers.insert(
                    CONTENT_TYPE,
                    HeaderValue::from_static("application/x-www-form-urlencoded"),
                );
                headers.insert(USER_AGENT, HeaderValue::from_static(DEFAULT_USER_AGENT));
                if let Ok(token) = HeaderValue::from_str(&now_ms().to_string()) {
                    headers.insert("Postman-Token", token);
                }
                if let Ok(ip) = HeaderValue::from_str(&random_ipv4()) {
                    headers.insert("X-Forwarded-For", ip);
                }

                let response = tokio::select! {
                    _ = cancel.cancelled() => return Err("Cancelled".to_string()),
                    res = client
                        .post(TINYPNG_ENDPOINT)
                        .headers(headers)
                        .timeout(Duration::from_millis(timeout_ms))
                        .body(bytes)
                        .send() => res.map_err(|err| {
                            if err.is_timeout() {
                                format!("Request timed out after {timeout_ms}ms")
                            } else {
                                format!("Upload failed: {err}")
                            }
                        })?,
                };

                let status = response.status();
                let raw_text = tokio::select! {
                    _ = cancel.cancelled() => return Err("Cancelled".to_string()),
                    text = response.text() => text.map_err(|err| format!("Failed reading TinyPNG response: {err}"))?,
                };

                let payload: TinyPngResponse = serde_json::from_str(&raw_text).map_err(|_| {
                    let snippet: String = raw_text.chars().take(120).collect();
                    format!("TinyPNG returned an invalid response: {snippet}")
                })?;

                if !status.is_success() {
                    return Err(payload
                        .message
                        .unwrap_or_else(|| format!("TinyPNG responded with HTTP {}", status.as_u16())));
                }

                let output = payload.output.ok_or_else(|| {
                    "TinyPNG response did not include output.url and output.ratio".to_string()
                })?;
                let url = output.url.ok_or_else(|| {
                    "TinyPNG response did not include output.url and output.ratio".to_string()
                })?;
                let ratio = output.ratio.ok_or_else(|| {
                    "TinyPNG response did not include output.url and output.ratio".to_string()
                })?;

                let saved_percent = (1.0 - ratio) * 100.0;
                if saved_percent <= min_compress_rate {
                    return Ok(CompressOutcome {
                        tinyfied: false,
                        saved_percent,
                        compressed_size: output.size,
                    });
                }

                on_stage(ImageItemStatus::Downloading);
                let written_bytes =
                    download_atomic(&client, &url, &output_path, timeout_ms, &cancel).await?;

                Ok(CompressOutcome {
                    tinyfied: true,
                    saved_percent,
                    compressed_size: Some(written_bytes),
                })
            })
        },
    )
}

async fn run_with_retries(
    input_path: PathBuf,
    output_path: PathBuf,
    settings: &CompressionSettings,
    cancel: &CancellationToken,
    on_stage: StageCallback,
    compressor: &CompressImageFn,
) -> Result<CompressOutcome, String> {
    let mut last_error = String::new();
    for attempt in 0..=settings.retries {
        if cancel.is_cancelled() {
            return Err("Cancelled".to_string());
        }

        match (compressor)(
            input_path.clone(),
            output_path.clone(),
            settings.min_compress_rate,
            settings.timeout,
            cancel.clone(),
            on_stage.clone(),
        )
        .await
        {
            Ok(outcome) => return Ok(outcome),
            Err(err) => {
                if cancel.is_cancelled() || err == "Cancelled" {
                    return Err("Cancelled".to_string());
                }
                last_error = err;
                if attempt < settings.retries {
                    let delay = Duration::from_millis(500 * (attempt as u64 + 1));
                    tokio::select! {
                        _ = cancel.cancelled() => return Err("Cancelled".to_string()),
                        _ = tokio::time::sleep(delay) => {}
                    }
                }
            }
        }
    }

    Err(last_error)
}

pub async fn run_batch_compression<F>(
    batch_id: String,
    items: Vec<ImageTaskItem>,
    settings: CompressionSettings,
    cancel: CancellationToken,
    on_progress: F,
    compressor: CompressImageFn,
) -> Result<BatchSummary, String>
where
    F: Fn(BatchProgressEvent) + Send + Sync + 'static,
{
    settings.validate()?;
    if !settings.dry_run
        && settings.output_mode == OutputMode::OutputDir
        && settings.output_dir.trim().is_empty()
    {
        return Err("Please select an output directory before starting compression".to_string());
    }

    let on_progress = Arc::new(on_progress);
    let total = items.len();

    if settings.dry_run {
        let mut results = Vec::with_capacity(total);
        for (idx, mut item) in items.into_iter().enumerate() {
            item.status = ImageItemStatus::Skipped;
            item.skip_reason = Some(SkipReason::DryRun);
            item.error = None;
            on_progress(BatchProgressEvent {
                batch_id: batch_id.clone(),
                completed: idx + 1,
                total,
                item: item.clone(),
            });
            results.push(item);
        }
        return Ok(build_summary(batch_id, false, results));
    }

    let cache_store: Arc<Mutex<HashMap<PathBuf, HashSet<String>>>> =
        Arc::new(Mutex::new(HashMap::new()));
    let dirty_caches: Arc<Mutex<HashSet<PathBuf>>> = Arc::new(Mutex::new(HashSet::new()));

    if settings.use_cache {
        let mut guard = cache_store.lock().await;
        for item in &items {
            let cache_path = resolve_cache_path(Path::new(&item.base_dir), &settings.cache_file);
            if !guard.contains_key(&cache_path) {
                let loaded = read_cache(&cache_path)?;
                guard.insert(cache_path, loaded);
            }
        }
    }

    let semaphore = Arc::new(Semaphore::new(settings.concurrents));
    let completed = Arc::new(AtomicUsize::new(0));
    let settings_arc = Arc::new(settings);
    let mut handles = Vec::with_capacity(total);

    for mut item in items {
        item.status = ImageItemStatus::Queued;
        item.skip_reason = None;
        item.error = None;
        on_progress(BatchProgressEvent {
            batch_id: batch_id.clone(),
            completed: completed.load(Ordering::SeqCst),
            total,
            item: item.clone(),
        });

        let permit_sem = semaphore.clone();
        let cancel_tok = cancel.clone();
        let progress_cb = on_progress.clone();
        let batch_id_clone = batch_id.clone();
        let settings_clone = settings_arc.clone();
        let comp_fn = compressor.clone();
        let completed_clone = completed.clone();
        let cache_store_clone = cache_store.clone();
        let dirty_clone = dirty_caches.clone();

        handles.push(tokio::spawn(async move {
            let _permit = tokio::select! {
                _ = cancel_tok.cancelled() => {
                    item.status = ImageItemStatus::Cancelled;
                    let done = completed_clone.fetch_add(1, Ordering::SeqCst) + 1;
                    progress_cb(BatchProgressEvent {
                        batch_id: batch_id_clone,
                        completed: done,
                        total,
                        item: item.clone(),
                    });
                    return item;
                }
                permit = permit_sem.acquire_owned() => match permit {
                    Ok(p) => p,
                    Err(_) => {
                        item.status = ImageItemStatus::Cancelled;
                        return item;
                    }
                }
            };

            if cancel_tok.is_cancelled() {
                item.status = ImageItemStatus::Cancelled;
                let done = completed_clone.fetch_add(1, Ordering::SeqCst) + 1;
                progress_cb(BatchProgressEvent {
                    batch_id: batch_id_clone,
                    completed: done,
                    total,
                    item: item.clone(),
                });
                return item;
            }

            let input_path = PathBuf::from(&item.path);
            let output_path = resolve_output_path(&item, &settings_clone);

            let stage_item = item.clone();
            let stage_cb_progress = progress_cb.clone();
            let stage_batch_id = batch_id_clone.clone();
            let stage_completed = completed_clone.clone();
            let stage_cb: StageCallback = Arc::new(move |stage| {
                let mut interim = stage_item.clone();
                interim.status = stage;
                stage_cb_progress(BatchProgressEvent {
                    batch_id: stage_batch_id.clone(),
                    completed: stage_completed.load(Ordering::SeqCst),
                    total,
                    item: interim,
                });
            });

            match run_with_retries(
                input_path.clone(),
                output_path.clone(),
                &settings_clone,
                &cancel_tok,
                stage_cb,
                &comp_fn,
            )
            .await
            {
                Ok(outcome) => {
                    if outcome.tinyfied {
                        let comp_size = outcome.compressed_size.unwrap_or(item.original_size);
                        let saved_bytes = item.original_size.saturating_sub(comp_size);
                        item.status = ImageItemStatus::Compressed;
                        item.output_path = Some(output_path.to_string_lossy().to_string());
                        item.compressed_size = Some(comp_size);
                        item.saved_bytes = Some(saved_bytes);
                        item.saved_percent = Some(outcome.saved_percent);
                        item.updated_at_ms = Some(now_ms());

                        if settings_clone.use_cache {
                            let md5_to_store = match settings_clone.output_mode {
                                OutputMode::Overwrite => hash_file_md5(&output_path).ok(),
                                OutputMode::OutputDir => item
                                    .md5
                                    .clone()
                                    .or_else(|| hash_file_md5(&input_path).ok()),
                            };
                            if let Some(digest) = md5_to_store {
                                let cache_path = resolve_cache_path(
                                    Path::new(&item.base_dir),
                                    &settings_clone.cache_file,
                                );
                                let mut store = cache_store_clone.lock().await;
                                store.entry(cache_path.clone()).or_default().insert(digest);
                                dirty_clone.lock().await.insert(cache_path);
                            }
                        }
                    } else {
                        item.status = ImageItemStatus::Skipped;
                        item.skip_reason = Some(SkipReason::BelowMinRate);
                        item.saved_percent = Some(outcome.saved_percent);
                    }
                }
                Err(err) => {
                    if cancel_tok.is_cancelled() || err == "Cancelled" {
                        item.status = ImageItemStatus::Cancelled;
                        item.error = None;
                    } else {
                        item.status = ImageItemStatus::Failed;
                        item.error = Some(err);
                    }
                }
            }

            let done = completed_clone.fetch_add(1, Ordering::SeqCst) + 1;
            progress_cb(BatchProgressEvent {
                batch_id: batch_id_clone,
                completed: done,
                total,
                item: item.clone(),
            });
            item
        }));
    }

    let mut finished_items = Vec::with_capacity(total);
    for handle in handles {
        if let Ok(item) = handle.await {
            finished_items.push(item);
        }
    }

    if settings_arc.use_cache {
        let store = cache_store.lock().await;
        let dirty = dirty_caches.lock().await;
        for cache_path in dirty.iter() {
            if let Some(set) = store.get(cache_path) {
                write_cache(cache_path, set)?;
            }
        }
    }

    Ok(build_summary(batch_id, cancel.is_cancelled(), finished_items))
}

fn build_summary(batch_id: String, cancelled: bool, items: Vec<ImageTaskItem>) -> BatchSummary {
    let mut compressed = 0usize;
    let mut skipped = 0usize;
    let mut failed = 0usize;
    let mut cancelled_count = 0usize;
    let mut total_original_bytes = 0u64;
    let mut total_compressed_bytes = 0u64;

    for item in &items {
        match item.status {
            ImageItemStatus::Compressed => {
                compressed += 1;
                total_original_bytes += item.original_size;
                total_compressed_bytes += item.compressed_size.unwrap_or(item.original_size);
            }
            ImageItemStatus::Skipped => skipped += 1,
            ImageItemStatus::Failed => failed += 1,
            ImageItemStatus::Cancelled => cancelled_count += 1,
            _ => {}
        }
    }

    let total_saved_bytes = total_original_bytes.saturating_sub(total_compressed_bytes);
    let total_saved_percent = if total_original_bytes > 0 {
        (total_saved_bytes as f64 / total_original_bytes as f64) * 100.0
    } else {
        0.0
    };

    BatchSummary {
        batch_id,
        cancelled,
        compressed,
        skipped,
        failed,
        cancelled_count,
        total_original_bytes,
        total_compressed_bytes,
        total_saved_bytes,
        total_saved_percent,
        items,
    }
}

#[cfg(test)]
mod tests {
    use super::{run_batch_compression, CompressImageFn, CompressOutcome};
    use crate::core::cache::read_cache;
    use crate::core::scanner::scan_sources;
    use crate::models::{CompressionSettings, ImageItemStatus, OutputMode, SkipReason};
    use std::fs;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;
    use std::time::Duration;
    use tempfile::tempdir;
    use tokio_util::sync::CancellationToken;

    #[tokio::test]
    async fn preserves_output_structure_isolates_failures_and_updates_cache() {
        let dir = tempdir().unwrap();
        let src_dir = dir.path().join("src");
        let out_dir = dir.path().join("out");
        fs::create_dir_all(src_dir.join("nested")).unwrap();
        fs::write(src_dir.join("nested/a.png"), vec![1u8; 2000]).unwrap();
        fs::write(src_dir.join("nested/b.png"), vec![2u8; 2000]).unwrap();
        fs::write(src_dir.join("nested/c.png"), vec![3u8; 2000]).unwrap();

        let settings = CompressionSettings {
            output_mode: OutputMode::OutputDir,
            output_dir: out_dir.to_string_lossy().to_string(),
            min_compress_rate: 10.0,
            retries: 0,
            use_cache: true,
            ..CompressionSettings::default()
        };

        let scanned = scan_sources(&[src_dir.to_string_lossy().to_string()], &settings).unwrap();
        assert_eq!(scanned.counts.ready, 3);

        let mock: CompressImageFn = Arc::new(|input, output, min_rate, _timeout, _cancel, on_stage| {
            Box::pin(async move {
                let name = input.file_name().unwrap().to_string_lossy().to_string();
                on_stage(ImageItemStatus::Uploading);
                if name == "b.png" {
                    return Err("simulated timeout".to_string());
                }
                if name == "c.png" {
                    let rate = 5.0;
                    if rate <= min_rate {
                        return Ok(CompressOutcome {
                            tinyfied: false,
                            saved_percent: rate,
                            compressed_size: Some(1900),
                        });
                    }
                }
                on_stage(ImageItemStatus::Downloading);
                if let Some(p) = output.parent() {
                    tokio::fs::create_dir_all(p).await.unwrap();
                }
                tokio::fs::write(&output, vec![9u8; 800]).await.unwrap();
                Ok(CompressOutcome {
                    tinyfied: true,
                    saved_percent: 60.0,
                    compressed_size: Some(800),
                })
            })
        });

        let events = Arc::new(AtomicUsize::new(0));
        let events_cb = events.clone();
        let summary = run_batch_compression(
            "batch-1".to_string(),
            scanned.items,
            settings.clone(),
            CancellationToken::new(),
            move |_| {
                events_cb.fetch_add(1, Ordering::SeqCst);
            },
            mock,
        )
        .await
        .unwrap();

        assert_eq!(summary.compressed, 1);
        assert_eq!(summary.skipped, 1);
        assert_eq!(summary.failed, 1);
        assert_eq!(summary.total_saved_bytes, 1200);
        assert!(out_dir.join("nested/a.png").exists());
        assert!(!out_dir.join("nested/c.png").exists());
        assert!(events.load(Ordering::SeqCst) >= 3);

        let c_item = summary
            .items
            .iter()
            .find(|i| i.relative_path == "nested/c.png")
            .unwrap();
        assert_eq!(c_item.skip_reason, Some(SkipReason::BelowMinRate));

        let cache = read_cache(&src_dir.join(".tinypng-cache.json")).unwrap();
        assert_eq!(cache.len(), 1);
    }

    #[tokio::test]
    async fn cancels_in_flight_batch() {
        let dir = tempdir().unwrap();
        let src_dir = dir.path().join("src");
        let out_dir = dir.path().join("out");
        fs::create_dir_all(&src_dir).unwrap();
        fs::write(src_dir.join("slow.png"), vec![1u8; 1024]).unwrap();

        let settings = CompressionSettings {
            output_mode: OutputMode::OutputDir,
            output_dir: out_dir.to_string_lossy().to_string(),
            use_cache: false,
            retries: 0,
            ..CompressionSettings::default()
        };

        let scanned = scan_sources(&[src_dir.to_string_lossy().to_string()], &settings).unwrap();
        let cancel = CancellationToken::new();
        let cancel_trigger = cancel.clone();

        let mock: CompressImageFn = Arc::new(|_in, _out, _rate, _timeout, cancel, _stage| {
            Box::pin(async move {
                tokio::select! {
                    _ = cancel.cancelled() => Err("Cancelled".to_string()),
                    _ = tokio::time::sleep(Duration::from_secs(5)) => Ok(CompressOutcome {
                        tinyfied: true,
                        saved_percent: 50.0,
                        compressed_size: Some(512),
                    })
                }
            })
        });

        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(40)).await;
            cancel_trigger.cancel();
        });

        let summary = run_batch_compression(
            "batch-cancel".to_string(),
            scanned.items,
            settings,
            cancel,
            |_| {},
            mock,
        )
        .await
        .unwrap();

        assert!(summary.cancelled);
        assert_eq!(summary.cancelled_count, 1);
    }
}
