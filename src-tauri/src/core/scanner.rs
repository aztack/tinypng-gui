use super::cache::{hash_file_md5, read_cache, resolve_cache_path};
use super::gitignore::GitIgnoreMatcher;
use super::glob::{compile_matchers, normalize_slashes, GlobMatcher};
use super::is_supported_extension;
use crate::models::{CompressionSettings, ImageItemStatus, ImageTaskItem, ScanCounts, ScanResult, SkipReason};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

fn canonical_or_abs(path: &Path) -> PathBuf {
    fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf())
}

fn collect_files_recursive(dir: &Path, base_dir: &Path, out: &mut Vec<PathBuf>) -> Result<(), String> {
    let entries = fs::read_dir(dir)
        .map_err(|err| format!("Failed to read directory {}: {err}", dir.display()))?;

    for entry in entries {
        let entry = entry.map_err(|err| format!("Failed to read entry in {}: {err}", dir.display()))?;
        let path = entry.path();
        let file_type = entry
            .file_type()
            .map_err(|err| format!("Failed to stat {}: {err}", path.display()))?;

        let rel = path
            .strip_prefix(base_dir)
            .map(|p| normalize_slashes(&p.to_string_lossy()))
            .unwrap_or_default();

        if file_type.is_dir() {
            let name = entry.file_name();
            if GitIgnoreMatcher::is_git_internal(&rel) || name == "node_modules" {
                continue;
            }
            collect_files_recursive(&path, base_dir, out)?;
        } else if file_type.is_file() {
            if GitIgnoreMatcher::is_git_internal(&rel) {
                continue;
            }
            out.push(path);
        }
    }

    Ok(())
}

fn evaluate_file(
    file_path: &Path,
    base_dir: &Path,
    settings: &CompressionSettings,
    include_matchers: &[GlobMatcher],
    exclude_matchers: &[GlobMatcher],
    gitignore: &GitIgnoreMatcher,
    cache_set: &HashSet<String>,
) -> Result<Option<ImageTaskItem>, String> {
    let ext_lower = file_path
        .extension()
        .map(|e| format!(".{}", e.to_string_lossy().to_ascii_lowercase()))
        .unwrap_or_default();

    if !is_supported_extension(&ext_lower) {
        return Ok(None);
    }

    let abs_path = canonical_or_abs(file_path);
    let abs_base = canonical_or_abs(base_dir);
    let rel_path = abs_path
        .strip_prefix(&abs_base)
        .map(|p| normalize_slashes(&p.to_string_lossy()))
        .unwrap_or_else(|_| {
            abs_path
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default()
        });

    if GitIgnoreMatcher::is_git_internal(&rel_path) {
        return Ok(None);
    }

    let meta = fs::metadata(&abs_path)
        .map_err(|err| format!("Failed to stat {}: {err}", abs_path.display()))?;
    let original_size = meta.len();

    let (status, skip_reason, md5) = if settings.use_git_ignore && gitignore.is_ignored(&rel_path, false) {
        (ImageItemStatus::Skipped, Some(SkipReason::Gitignored), None)
    } else if (!include_matchers.is_empty()
        && !include_matchers.iter().any(|m| m.is_match(&abs_path, &rel_path)))
        || exclude_matchers.iter().any(|m| m.is_match(&abs_path, &rel_path))
    {
        (ImageItemStatus::Skipped, Some(SkipReason::Excluded), None)
    } else if original_size <= settings.min_compress_size {
        (ImageItemStatus::Skipped, Some(SkipReason::BelowMinSize), None)
    } else if settings.use_cache {
        let digest = hash_file_md5(&abs_path)?;
        if cache_set.contains(&digest) {
            (ImageItemStatus::Skipped, Some(SkipReason::Cached), Some(digest))
        } else {
            (ImageItemStatus::Ready, None, Some(digest))
        }
    } else {
        (ImageItemStatus::Ready, None, None)
    };

    let path_str = abs_path.to_string_lossy().to_string();
    Ok(Some(ImageTaskItem {
        id: path_str.clone(),
        path: path_str,
        base_dir: abs_base.to_string_lossy().to_string(),
        relative_path: rel_path,
        extension: ext_lower,
        original_size,
        md5,
        status,
        skip_reason,
        output_path: None,
        compressed_size: None,
        saved_bytes: None,
        saved_percent: None,
        error: None,
        updated_at_ms: None,
    }))
}

pub fn scan_sources(source_paths: &[String], settings: &CompressionSettings) -> Result<ScanResult, String> {
    settings.validate()?;

    let include_matchers = compile_matchers(&settings.include_patterns)?;
    let exclude_matchers = compile_matchers(&settings.exclude_patterns)?;

    let mut gitignore_cache: HashMap<PathBuf, GitIgnoreMatcher> = HashMap::new();
    let mut md5_caches: HashMap<PathBuf, HashSet<String>> = HashMap::new();
    let mut seen: HashSet<PathBuf> = HashSet::new();
    let mut items: Vec<ImageTaskItem> = Vec::new();

    for raw_source in source_paths {
        let trimmed = raw_source.trim();
        if trimmed.is_empty() {
            continue;
        }
        let source_path = Path::new(trimmed);
        if !source_path.exists() {
            continue;
        }

        let abs_source = canonical_or_abs(source_path);
        let meta = fs::metadata(&abs_source)
            .map_err(|err| format!("Failed to stat {}: {err}", abs_source.display()))?;

        let (base_dir, candidate_files) = if meta.is_dir() {
            let mut found = Vec::new();
            collect_files_recursive(&abs_source, &abs_source, &mut found)?;
            (abs_source, found)
        } else if meta.is_file() {
            let parent = abs_source
                .parent()
                .map(|p| p.to_path_buf())
                .unwrap_or_else(|| PathBuf::from("."));
            (parent, vec![abs_source])
        } else {
            continue;
        };

        if !gitignore_cache.contains_key(&base_dir) {
            let matcher = GitIgnoreMatcher::load(&base_dir, settings.use_git_ignore)?;
            gitignore_cache.insert(base_dir.clone(), matcher);
        }

        let cache_path = resolve_cache_path(&base_dir, &settings.cache_file);
        if settings.use_cache && !md5_caches.contains_key(&cache_path) {
            let loaded = read_cache(&cache_path)?;
            md5_caches.insert(cache_path.clone(), loaded);
        }

        let gitignore = &gitignore_cache[&base_dir];
        let empty_set = HashSet::new();
        let cache_set = if settings.use_cache {
            md5_caches.get(&cache_path).unwrap_or(&empty_set)
        } else {
            &empty_set
        };

        for file_path in candidate_files {
            let abs_file = canonical_or_abs(&file_path);
            if !seen.insert(abs_file.clone()) {
                continue;
            }
            if let Some(item) = evaluate_file(
                &abs_file,
                &base_dir,
                settings,
                &include_matchers,
                &exclude_matchers,
                gitignore,
                cache_set,
            )? {
                items.push(item);
            }
        }
    }

    items.sort_by(|a, b| {
        a.base_dir
            .cmp(&b.base_dir)
            .then_with(|| a.relative_path.cmp(&b.relative_path))
    });

    let ready = items
        .iter()
        .filter(|item| item.status == ImageItemStatus::Ready)
        .count();
    let skipped = items.len().saturating_sub(ready);

    Ok(ScanResult {
        counts: ScanCounts {
            total: items.len(),
            ready,
            skipped,
        },
        items,
    })
}

#[cfg(test)]
mod tests {
    use super::scan_sources;
    use crate::core::cache::{hash_file_md5, write_cache};
    use crate::models::{CompressionSettings, ImageItemStatus, SkipReason};
    use std::collections::HashSet;
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn scans_dedupes_and_classifies_skip_reasons() {
        let dir = tempdir().unwrap();
        let root = dir.path();

        fs::create_dir_all(root.join("icons")).unwrap();
        fs::create_dir_all(root.join("dist")).unwrap();
        fs::create_dir_all(root.join(".git")).unwrap();
        fs::write(root.join(".gitignore"), "dist/
").unwrap();

        fs::write(root.join("icons/ok.png"), vec![1u8; 2048]).unwrap();
        fs::write(root.join("icons/tiny.WEBP"), vec![2u8; 100]).unwrap();
        fs::write(root.join("icons/skip.backup.png"), vec![3u8; 2048]).unwrap();
        fs::write(root.join("icons/cached.jpg"), vec![4u8; 2048]).unwrap();
        fs::write(root.join("icons/readme.txt"), b"ignore me").unwrap();
        fs::write(root.join("dist/ignored.png"), vec![5u8; 2048]).unwrap();
        fs::write(root.join(".git/internal.png"), vec![6u8; 2048]).unwrap();

        let cached_md5 = hash_file_md5(&root.join("icons/cached.jpg")).unwrap();
        write_cache(
            &root.join(".tinypng-cache.json"),
            &HashSet::from([cached_md5]),
        )
        .unwrap();

        let settings = CompressionSettings {
            exclude_patterns: vec!["**/*.backup.png".to_string()],
            min_compress_size: 512,
            ..CompressionSettings::default()
        };

        let result = scan_sources(
            &[
                root.to_string_lossy().to_string(),
                root.join("icons/ok.png").to_string_lossy().to_string(),
            ],
            &settings,
        )
        .unwrap();

        assert_eq!(result.counts.total, 5);
        assert_eq!(result.counts.ready, 1);
        assert_eq!(result.counts.skipped, 4);

        let by_rel = |rel: &str| result.items.iter().find(|i| i.relative_path == rel).unwrap();
        assert_eq!(by_rel("icons/ok.png").status, ImageItemStatus::Ready);
        assert_eq!(by_rel("icons/tiny.WEBP").skip_reason, Some(SkipReason::BelowMinSize));
        assert_eq!(by_rel("icons/skip.backup.png").skip_reason, Some(SkipReason::Excluded));
        assert_eq!(by_rel("icons/cached.jpg").skip_reason, Some(SkipReason::Cached));
        assert_eq!(by_rel("dist/ignored.png").skip_reason, Some(SkipReason::Gitignored));
        assert!(result.items.iter().all(|i| !i.relative_path.starts_with(".git")));
    }
}
