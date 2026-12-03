pub mod cache;
pub mod compressor;
pub mod gitignore;
pub mod glob;
pub mod scanner;
pub mod size;

pub const TINYPNG_ENDPOINT: &str = "https://tinypng.com/backend/opt/shrink";
pub const DEFAULT_USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

pub fn is_supported_extension(ext_with_dot_lower: &str) -> bool {
    matches!(
        ext_with_dot_lower,
        ".avif" | ".jpeg" | ".jpg" | ".png" | ".webp"
    )
}
