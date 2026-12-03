## Context

`tinypng-cli` (`../tinypng-cli`) is a finished, zero-dependency Node.js ESM tool that compresses AVIF, WebP, PNG, and JPEG images via `https://tinypng.com/backend/opt/shrink` with glob filtering, `.gitignore` parsing, `.tinypng-cache.json` MD5 caching, fixed concurrency, retry backoff, and atomic temp-file writes.

`tinypng-gui` lives in a standalone Git repository (`https://github.com/aztack/tinypng-gui`) targeting both macOS and Windows. To deliver a small native binary with low memory usage and full desktop file-system ergonomics, the user confirmed **Tauri v2 (Rust backend + React/TypeScript frontend)**, **Tailwind CSS v4 + shadcn/ui (Radix UI) + Lucide Icons**, and the **Classic Workbench** layout.

## Goals / Non-Goals

**Goals:**
- Cross-platform macOS and Windows desktop experience with small binary size, native WebView rendering, native drag-and-drop real paths, native file/folder pickers, and Reveal in Finder / Explorer.
- Full behavioral and data-format parity with `tinypng-cli` (supported formats, TinyPNG endpoint/headers, glob include/exclude, `.gitignore` + `.git/`, `parseSize`, `minCompressRate`, concurrency, retries/backoff, timeout, dry-run, `.tinypng-cache.json` v1 + legacy array compatibility, `outputDir` structure preservation).
- Safe, interactive Classic Workbench UX: safe default `outputMode: "output-dir"`, explicit overwrite warning strip, two-phase scan preview with skip reasons, live per-file progress and savings, interactive Before/After split image preview, mid-batch cancellation, and retry-failed-only execution.
- Clean testability: pure-Rust `src-tauri/src/core/` independent of Tauri window APIs so `cargo test` validates scanning, filtering, caching, atomic writes, retries, and cancellation offline.

**Non-Goals:**
- Official TinyPNG paid API key management, image resizing, cropping, or manual format conversion.
- Modifying `../tinypng-cli` or bundling a Node.js runtime/sidecar inside the Tauri app.
- Code signing, notarization, or auto-updater publishing pipelines in this initial release.

## Decisions

### 1. Desktop shell & backend: Tauri v2 + pure Rust core (`src-tauri/src/core/`)
- **Choice**: Implement scanning, filtering, caching, and TinyPNG HTTP compression directly in Rust inside `src-tauri/src/core/` using `tokio`, `reqwest` (`rustls-tls`), `md-5`, `regex`, and `tokio-util::sync::CancellationToken`.
- **Rationale**: Eliminates Node.js sidecar bloat and packaging complexity, works identically on macOS and Windows without OpenSSL system dependencies, supports real cooperative cancellation via `CancellationToken`, and keeps installer size small.
- **Alternatives considered**:
  - *Electron + Node.js*: Rejected by user due to heavy runtime size and preference for Tauri across macOS and Windows.
  - *Tauri + Node sidecar running `tinypng-cli`*: Defeats Tauri's small-footprint advantage and still lacks structured scan metadata, byte deltas, and per-request cancellation.

### 2. Frontend UI stack: React 19 + TypeScript + Vite + Tailwind CSS v4 + shadcn/ui + Lucide
- **Choice**: Use `@tailwindcss/vite` (Tailwind v4), lightweight Radix UI primitives (`Tabs`, `Switch`, `Tooltip`, `Slot`) wrapped as local shadcn-style components in `src/components/ui/`, and `lucide-react`.
- **Rationale**: Zero heavy component runtime, accessible keyboard/focus behavior out of the box, native light/dark system theming via CSS variables, and tight desktop spacing for the Classic Workbench layout.

### 3. Allowlisted cross-platform preview protocol (`tinypng-preview`)
- **Choice**: Register a Tauri v2 custom URI scheme protocol `tinypng-preview` in `src-tauri/src/lib.rs` backed by an in-memory allowlist (`RwLock<HashSet<PathBuf>>`) populated from active scanned inputs and generated outputs; frontend constructs URLs using `convertFileSrc(filePath, "tinypng-preview")` (which maps to `tinypng-preview://localhost/...` on macOS and `http://tinypng-preview.localhost/...` on Windows) with a cache-busting timestamp query parameter.
- **Rationale**: Keeps local preview secure (HTTP 403 for any path not in the active session allowlist), avoids exposing arbitrary filesystem reads, works consistently on macOS WKWebView and Windows WebView2, and immediately refreshes overwritten images.

### 4. Cross-platform path & atomic write invariants
- **Choice**: Normalize all path separators to `/` when evaluating glob patterns, `.gitignore` rules, and display `relativePath`. During downloads, write into `<target>.tinypng-<pid>-<timestamp>.tmp`, explicitly flush and drop the file handle before `tokio::fs::rename`, and remove the temp file on error or cancellation.
- **Rationale**: Prevents Windows backslash mismatch in glob/gitignore matching and avoids Windows file-lock errors when atomically replacing existing files.

### 5. Cache interoperability vs app preferences
- **Choice**: Store UI settings (`CompressionSettings`) in Tauri's `app_config_dir()/settings.json`, while resolving relative `cacheFile` (default `.tinypng-cache.json`) per dropped source `baseDir` (or directly when absolute).
- **Rationale**: Preserves seamless cache sharing when developers alternate between `tinypng-cli` and `tinypng-gui` on the same project folder.

## Risks / Trade-offs

- **[Upstream TinyPNG web endpoint instability]** `https://tinypng.com/backend/opt/shrink` is an unofficial endpoint that may throttle or change format → Use randomized `X-Forwarded-For`, Chrome `User-Agent`, retry backoff `500 * (attempt + 1)` ms, strict JSON parsing, and injectable compressor callback for offline tests.
- **[Behavioral drift between Rust core and JS CLI]** Separate implementations in Rust and JS could diverge → Mirror `tinypng-cli` edge cases (glob, `.gitignore`, `parseSize`, `.tinypng-cache.json` v1/legacy) in Rust unit tests under `src-tauri/src/core/`.
- **[Windows vs macOS WebView & path nuances]** Custom protocol origins and file locks differ between WKWebView and WebView2 → Use Tauri's `convertFileSrc` helper, drop temp file handles before `rename`, and avoid platform-specific shell assumptions.
