use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    En,
    Zh,
}

impl Default for Language {
    fn default() -> Self {
        Self::En
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum OutputMode {
    OutputDir,
    Overwrite,
}

impl Default for OutputMode {
    fn default() -> Self {
        Self::OutputDir
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CompressionSettings {
    pub language: Language,
    pub output_mode: OutputMode,
    pub output_dir: String,
    pub include_patterns: Vec<String>,
    pub exclude_patterns: Vec<String>,
    pub use_git_ignore: bool,
    pub min_compress_size: u64,
    pub min_compress_rate: f64,
    pub concurrents: usize,
    pub use_cache: bool,
    pub cache_file: String,
    pub dry_run: bool,
    pub retries: usize,
    pub timeout: u64,
}

impl Default for CompressionSettings {
    fn default() -> Self {
        Self {
            language: Language::En,
            output_mode: OutputMode::OutputDir,
            output_dir: String::new(),
            include_patterns: Vec::new(),
            exclude_patterns: Vec::new(),
            use_git_ignore: true,
            min_compress_size: 0,
            min_compress_rate: 0.0,
            concurrents: 6,
            use_cache: true,
            cache_file: ".tinypng-cache.json".to_string(),
            dry_run: false,
            retries: 3,
            timeout: 30_000,
        }
    }
}

impl CompressionSettings {
    pub fn validate(&self) -> Result<(), String> {
        if self.concurrents == 0 || self.concurrents > 32 {
            return Err("concurrents must be between 1 and 32".to_string());
        }
        if !self.min_compress_rate.is_finite()
            || self.min_compress_rate < 0.0
            || self.min_compress_rate > 100.0
        {
            return Err("minCompressRate must be between 0 and 100".to_string());
        }
        if self.timeout < 1_000 {
            return Err("timeout must be at least 1000ms".to_string());
        }
        if self.use_cache && self.cache_file.trim().is_empty() {
            return Err("cacheFile cannot be empty when cache is enabled".to_string());
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum SkipReason {
    Cached,
    BelowMinSize,
    Excluded,
    Gitignored,
    BelowMinRate,
    DryRun,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ImageItemStatus {
    Ready,
    Queued,
    Uploading,
    Downloading,
    Compressed,
    Skipped,
    Failed,
    Cancelled,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageTaskItem {
    pub id: String,
    pub path: String,
    pub base_dir: String,
    pub relative_path: String,
    pub extension: String,
    pub original_size: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub md5: Option<String>,
    pub status: ImageItemStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub skip_reason: Option<SkipReason>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub output_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub compressed_size: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub saved_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub saved_percent: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub updated_at_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanCounts {
    pub total: usize,
    pub ready: usize,
    pub skipped: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult {
    pub items: Vec<ImageTaskItem>,
    pub counts: ScanCounts,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompressRequest {
    pub batch_id: Option<String>,
    pub items: Vec<ImageTaskItem>,
    pub settings: CompressionSettings,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchProgressEvent {
    pub batch_id: String,
    pub completed: usize,
    pub total: usize,
    pub item: ImageTaskItem,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchSummary {
    pub batch_id: String,
    pub cancelled: bool,
    pub compressed: usize,
    pub skipped: usize,
    pub failed: usize,
    pub cancelled_count: usize,
    pub total_original_bytes: u64,
    pub total_compressed_bytes: u64,
    pub total_saved_bytes: u64,
    pub total_saved_percent: f64,
    pub items: Vec<ImageTaskItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub platform: String,
}

#[cfg(test)]
mod tests {
    use super::{CompressionSettings, Language};

    #[test]
    fn defaults_language_to_english_including_legacy_json() {
        assert_eq!(CompressionSettings::default().language, Language::En);
        let legacy: CompressionSettings = serde_json::from_str(r#"{"concurrents":4}"#).unwrap();
        assert_eq!(legacy.language, Language::En);
        assert_eq!(legacy.concurrents, 4);

        let zh: CompressionSettings = serde_json::from_str(r#"{"language":"zh"}"#).unwrap();
        assert_eq!(zh.language, Language::Zh);
    }
}
