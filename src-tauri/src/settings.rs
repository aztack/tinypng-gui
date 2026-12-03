use crate::models::CompressionSettings;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn settings_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|err| format!("Failed to resolve app config directory: {err}"))?;
    Ok(dir.join("settings.json"))
}

pub fn load_settings(app: &AppHandle) -> Result<CompressionSettings, String> {
    let path = settings_file_path(app)?;
    let raw = match fs::read_to_string(&path) {
        Ok(content) => content,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            return Ok(CompressionSettings::default());
        }
        Err(err) => return Err(format!("Failed to read settings {}: {err}", path.display())),
    };

    let parsed: CompressionSettings = serde_json::from_str(&raw).unwrap_or_default();
    if parsed.validate().is_err() {
        return Ok(CompressionSettings::default());
    }
    Ok(parsed)
}

pub fn save_settings(
    app: &AppHandle,
    settings: &CompressionSettings,
) -> Result<CompressionSettings, String> {
    settings.validate()?;
    let path = settings_file_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|err| format!("Failed to create config directory {}: {err}", parent.display()))?;
    }

    let serialized = serde_json::to_string_pretty(settings)
        .map_err(|err| format!("Failed to serialize settings: {err}"))?;
    fs::write(&path, format!("{serialized}
"))
        .map_err(|err| format!("Failed to write settings {}: {err}", path.display()))?;

    Ok(settings.clone())
}
