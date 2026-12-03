use chrono::{SecondsFormat, Utc};
use md5::{Digest, Md5};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CacheFileV1 {
    version: u32,
    md5: Vec<String>,
    updated_at: String,
}

pub fn resolve_cache_path(base_dir: &Path, cache_file: &str) -> PathBuf {
    let trimmed = cache_file.trim();
    let candidate = if trimmed.is_empty() {
        Path::new(".tinypng-cache.json")
    } else {
        Path::new(trimmed)
    };

    if candidate.is_absolute() {
        candidate.to_path_buf()
    } else {
        base_dir.join(candidate)
    }
}

pub fn hash_file_md5(path: &Path) -> Result<String, String> {
    let mut file =
        File::open(path).map_err(|err| format!("Failed to open {}: {err}", path.display()))?;
    let mut hasher = Md5::new();
    let mut buf = [0u8; 64 * 1024];

    loop {
        let n = file
            .read(&mut buf)
            .map_err(|err| format!("Failed to read {}: {err}", path.display()))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }

    let digest = hasher.finalize();
    Ok(digest.iter().map(|b| format!("{b:02x}")).collect())
}

pub fn read_cache(cache_path: &Path) -> Result<HashSet<String>, String> {
    let raw = match fs::read_to_string(cache_path) {
        Ok(content) => content,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(HashSet::new()),
        Err(err) => {
            return Err(format!(
                "Failed to read cache {}: {err}",
                cache_path.display()
            ))
        }
    };

    let value: Value = serde_json::from_str(&raw)
        .map_err(|err| format!("Invalid JSON in cache {}: {err}", cache_path.display()))?;

    let mut set = HashSet::new();
    if let Some(arr) = value.as_array() {
        for entry in arr {
            if let Some(s) = entry.as_str() {
                set.insert(s.to_string());
            }
        }
    } else if let Some(arr) = value.get("md5").and_then(|v| v.as_array()) {
        for entry in arr {
            if let Some(s) = entry.as_str() {
                set.insert(s.to_string());
            }
        }
    }

    Ok(set)
}

pub fn write_cache(cache_path: &Path, md5_set: &HashSet<String>) -> Result<(), String> {
    if let Some(parent) = cache_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|err| format!("Failed to create cache dir {}: {err}", parent.display()))?;
        }
    }

    let mut sorted: Vec<String> = md5_set.iter().cloned().collect();
    sorted.sort();

    let payload = CacheFileV1 {
        version: 1,
        md5: sorted,
        updated_at: Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true),
    };

    let serialized = serde_json::to_string_pretty(&payload)
        .map_err(|err| format!("Failed to serialize cache: {err}"))?;

    fs::write(cache_path, format!("{serialized}
"))
        .map_err(|err| format!("Failed to write cache {}: {err}", cache_path.display()))
}

#[cfg(test)]
mod tests {
    use super::{hash_file_md5, read_cache, write_cache};
    use std::collections::HashSet;
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn reads_legacy_array_and_writes_v1_format() {
        let dir = tempdir().unwrap();
        let cache_path = dir.path().join(".tinypng-cache.json");

        fs::write(&cache_path, r#"["bbb","aaa"]"#).unwrap();
        let loaded = read_cache(&cache_path).unwrap();
        assert!(loaded.contains("aaa"));
        assert!(loaded.contains("bbb"));

        let mut next = HashSet::from(["ccc".to_string(), "aaa".to_string()]);
        next.insert("bbb".to_string());
        write_cache(&cache_path, &next).unwrap();

        let raw = fs::read_to_string(&cache_path).unwrap();
        let parsed: serde_json::Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(parsed["version"], 1);
        assert_eq!(parsed["md5"], serde_json::json!(["aaa", "bbb", "ccc"]));
        assert!(parsed["updatedAt"].as_str().is_some());

        let reloaded = read_cache(&cache_path).unwrap();
        assert_eq!(reloaded, next);
    }

    #[test]
    fn computes_md5_hex() {
        let dir = tempdir().unwrap();
        let file = dir.path().join("sample.bin");
        fs::write(&file, b"hello").unwrap();
        assert_eq!(
            hash_file_md5(&file).unwrap(),
            "5d41402abc4b2a76b9719d911017c592"
        );
    }
}
