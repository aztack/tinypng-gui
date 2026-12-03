pub mod commands;
pub mod core;
pub mod models;
pub mod settings;

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;
use tauri::http::{header, Response, StatusCode};
use tauri::Manager;
use tokio::sync::Mutex;
use tokio_util::sync::CancellationToken;

pub struct AppState {
    pub active_batches: Mutex<HashMap<String, CancellationToken>>,
    pub preview_allowlist: RwLock<HashSet<PathBuf>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            active_batches: Mutex::new(HashMap::new()),
            preview_allowlist: RwLock::new(HashSet::new()),
        }
    }
}

impl AppState {
    pub fn allow_preview_paths<'a>(&self, paths: impl Iterator<Item = &'a Path>) {
        if let Ok(mut guard) = self.preview_allowlist.write() {
            for p in paths {
                if let Ok(canon) = fs::canonicalize(p) {
                    guard.insert(canon);
                }
            }
        }
    }

    pub fn is_preview_allowed(&self, candidate: &Path) -> bool {
        let Ok(canon) = fs::canonicalize(candidate) else {
            return false;
        };
        self.preview_allowlist
            .read()
            .map(|guard| guard.contains(&canon))
            .unwrap_or(false)
    }
}

fn decode_preview_path(uri_path: &str) -> Option<PathBuf> {
    let without_leading_slash = uri_path.strip_prefix('/').unwrap_or(uri_path);
    let decoded = urlencoding::decode(without_leading_slash).ok()?;
    if decoded.is_empty() {
        return None;
    }
    Some(PathBuf::from(decoded.as_ref()))
}

fn mime_for_path(path: &Path) -> &'static str {
    match path
        .extension()
        .map(|e| e.to_string_lossy().to_ascii_lowercase())
        .as_deref()
    {
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("avif") => "image/avif",
        _ => "application/octet-stream",
    }
}

fn build_error_response(status: StatusCode, body: &str) -> Response<Vec<u8>> {
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, "text/plain; charset=utf-8")
        .body(body.as_bytes().to_vec())
        .unwrap_or_else(|_| Response::new(Vec::new()))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .register_uri_scheme_protocol("tinypng-preview", |ctx, request| {
            let Some(file_path) = decode_preview_path(request.uri().path()) else {
                return build_error_response(StatusCode::BAD_REQUEST, "Invalid preview path");
            };

            let state = ctx.app_handle().state::<AppState>();
            if !state.is_preview_allowed(&file_path) {
                return build_error_response(StatusCode::FORBIDDEN, "Preview path not authorized");
            }

            match fs::read(&file_path) {
                Ok(bytes) => Response::builder()
                    .status(StatusCode::OK)
                    .header(header::CONTENT_TYPE, mime_for_path(&file_path))
                    .header(header::CACHE_CONTROL, "no-store")
                    .body(bytes)
                    .unwrap_or_else(|_| build_error_response(StatusCode::INTERNAL_SERVER_ERROR, "Response error")),
                Err(_) => build_error_response(StatusCode::NOT_FOUND, "Preview image not found"),
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_info,
            commands::parse_size_input,
            commands::load_settings,
            commands::save_settings,
            commands::scan_sources,
            commands::start_compression,
            commands::cancel_compression,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::{decode_preview_path, AppState};
    use std::fs;
    use std::path::PathBuf;
    use tempfile::tempdir;

    #[test]
    fn decodes_convert_file_src_paths_for_macos_and_windows() {
        assert_eq!(
            decode_preview_path("/%2FUsers%2Fdemo%2Fhero%20banner.png"),
            Some(PathBuf::from("/Users/demo/hero banner.png"))
        );
        assert_eq!(
            decode_preview_path("/C%3A%5CUsers%5Cdemo%5Chero.png"),
            Some(PathBuf::from(r"C:\Users\demo\hero.png"))
        );
    }

    #[test]
    fn enforces_preview_allowlist() {
        let dir = tempdir().unwrap();
        let allowed = dir.path().join("ok.png");
        let blocked = dir.path().join("secret.png");
        fs::write(&allowed, b"ok").unwrap();
        fs::write(&blocked, b"secret").unwrap();

        let state = AppState::default();
        state.allow_preview_paths(std::iter::once(allowed.as_path()));
        assert!(state.is_preview_allowed(&allowed));
        assert!(!state.is_preview_allowed(&blocked));
    }
}
