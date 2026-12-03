## Why

`tinypng-cli` already solves batch compression for AVIF, WebP, PNG, and JPEG assets via TinyPNG, but designers and developers frequently need a lightweight native desktop workflow on both macOS and Windows with drag-and-drop selection, pre-upload preview of matched and skipped files, live per-file progress, cancellation, and interactive before/after visual comparison. Building `tinypng-gui` with Tauri v2 (Rust backend + React/Tailwind v4/shadcn frontend) delivers CLI capability parity in a small, fast cross-platform desktop binary.

## What Changes

- Establish a Tauri v2 cross-platform (macOS & Windows) desktop architecture with a pure-Rust domain core (`src-tauri/src/core/`), minimal Tauri v2 capability permissions, and a React + TypeScript + Tailwind CSS v4 + shadcn/ui (Radix UI + Lucide) Classic Workbench frontend (`src/`).
- Introduce multi-source image discovery and filtering in Rust supporting native Tauri drag-and-drop and open dialogs, recursive scanning of AVIF/WebP/PNG/JPEG, `include`/`exclude` glob patterns, `.gitignore` rules, `minCompressSize`, and `.tinypng-cache.json` MD5 cache inspection before upload.
- Introduce a concurrent Rust TinyPNG batch compression engine aligned with `tinypng-cli` protocol and cache semantics while adding explicit per-source `baseDir`, live per-file byte deltas via Tauri events, safe default `output-dir` mode, atomic cross-platform temp-file writes, mid-batch cancellation via `CancellationToken`, and retry-failed-only execution.
- Introduce the Classic Workbench UI featuring a top action toolbar, overwrite safety banner, drag-and-drop strip, batch queue table, right docked inspector with Before/After interactive image comparison (via allowlisted `tinypng-preview` custom protocol) and full compression settings form persisted to app config storage, plus a bottom aggregate savings status bar.

## Capabilities

### New Capabilities
- `image-discovery-and-filtering`: Native Tauri drag-and-drop and dialog-based source selection, recursive scanning for AVIF/WebP/PNG/JPEG, cross-platform normalized glob include/exclude matching, `.gitignore` filtering, `minCompressSize` filtering, `.tinypng-cache.json` MD5 cache checks, and pre-compression scan preview with explicit skip reasons.
- `batch-compression-engine`: Rust TinyPNG `/backend/opt/shrink` upload, fixed-concurrency `tokio` worker pool, retry backoff and timeout handling, `minCompressRate` enforcement, atomic temp-file download and rename, output directory preservation vs explicit overwrite, dry-run mode, cache persistence, mid-batch cancellation, and failed-item retry.
- `desktop-workspace-ui`: Tauri v2 Classic Workbench desktop interface built with React, Tailwind CSS v4, shadcn/ui (Radix primitives), and Lucide Icons, featuring typed Tauri IPC, real-time progress and byte-savings display, validated persistent settings, allowlisted local Before/After image preview, and native reveal-in-folder integration on macOS and Windows.

### Modified Capabilities

## Impact

- **Repository**: Standalone Tauri v2 + React + TypeScript application in `tinypng-gui/` (`package.json`, `vite.config.ts`, `src/`, `src-tauri/`).
- **Frontend Dependencies**: `react`, `react-dom`, `@tauri-apps/api`, `@tauri-apps/plugin-dialog`, `@tauri-apps/plugin-opener`, `@radix-ui/react-tabs`, `@radix-ui/react-switch`, `@radix-ui/react-tooltip`, `@radix-ui/react-slot`, `lucide-react`, `clsx`, `tailwind-merge`, plus `tailwindcss`, `@tailwindcss/vite`, `@tauri-apps/cli`, `vite`, and `typescript` as devDependencies.
- **Rust Dependencies**: `tauri`, `tauri-plugin-dialog`, `tauri-plugin-opener`, `reqwest` (`rustls-tls`), `tokio`, `tokio-util`, `serde`, `serde_json`, `md-5`, `regex`, `chrono`, `rand`, `uuid`, `urlencoding`.
- **External Systems**: Communicates with `https://tinypng.com/backend/opt/shrink` and reads/writes local image files, `.gitignore`, `.tinypng-cache.json`, and Tauri `app_config_dir/settings.json`.
- **Sibling Repository**: Does not modify `../tinypng-cli`; maintains file-format and behavioral compatibility with `tinypng-cli`.
