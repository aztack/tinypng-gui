use crate::core::compressor::{default_tinypng_compressor, run_batch_compression};
use crate::core::scanner::scan_sources as core_scan_sources;
use crate::core::size::parse_size as core_parse_size;
use crate::models::{AppInfo, BatchSummary, CompressRequest, CompressionSettings, ScanResult};
use crate::{settings, AppState};
use std::path::Path;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio_util::sync::CancellationToken;
use uuid::Uuid;

#[tauri::command]
pub fn get_app_info(app: AppHandle) -> AppInfo {
    let pkg = app.package_info();
    AppInfo {
        name: pkg.name.clone(),
        version: pkg.version.to_string(),
        platform: std::env::consts::OS.to_string(),
    }
}

#[tauri::command]
pub fn parse_size_input(value: String) -> Result<u64, String> {
    core_parse_size(&value)
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<CompressionSettings, String> {
    settings::load_settings(&app)
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    settings_payload: CompressionSettings,
) -> Result<CompressionSettings, String> {
    settings::save_settings(&app, &settings_payload)
}

#[tauri::command]
pub async fn scan_sources(
    source_paths: Vec<String>,
    settings_payload: CompressionSettings,
    state: State<'_, AppState>,
) -> Result<ScanResult, String> {
    let result = tokio::task::spawn_blocking(move || core_scan_sources(&source_paths, &settings_payload))
        .await
        .map_err(|err| format!("Scan task failed: {err}"))??;

    state.allow_preview_paths(result.items.iter().map(|i| Path::new(&i.path)));
    Ok(result)
}

#[tauri::command]
pub async fn start_compression(
    app: AppHandle,
    request: CompressRequest,
    state: State<'_, AppState>,
) -> Result<BatchSummary, String> {
    let batch_id = request
        .batch_id
        .filter(|id| !id.trim().is_empty())
        .unwrap_or_else(|| Uuid::new_v4().to_string());

    let cancel_token = CancellationToken::new();
    {
        let mut active = state.active_batches.lock().await;
        active.insert(batch_id.clone(), cancel_token.clone());
    }

    state.allow_preview_paths(request.items.iter().map(|i| Path::new(&i.path)));

    let app_for_events = app.clone();
    let result = run_batch_compression(
        batch_id.clone(),
        request.items,
        request.settings,
        cancel_token,
        move |progress| {
            if let Some(output_path) = progress.item.output_path.as_deref() {
                app_for_events
                    .state::<AppState>()
                    .allow_preview_paths(std::iter::once(Path::new(output_path)));
            }
            let _ = app_for_events.emit("compress:progress", &progress);
        },
        default_tinypng_compressor(),
    )
    .await;

    {
        let mut active = state.active_batches.lock().await;
        active.remove(&batch_id);
    }

    if let Ok(ref summary) = result {
        let output_paths: Vec<&Path> = summary
            .items
            .iter()
            .filter_map(|i| i.output_path.as_deref())
            .map(Path::new)
            .collect();
        state.allow_preview_paths(output_paths.into_iter());
    }

    result
}

#[tauri::command]
pub async fn cancel_compression(batch_id: String, state: State<'_, AppState>) -> Result<bool, String> {
    let active = state.active_batches.lock().await;
    if let Some(token) = active.get(&batch_id) {
        token.cancel();
        Ok(true)
    } else {
        Ok(false)
    }
}
