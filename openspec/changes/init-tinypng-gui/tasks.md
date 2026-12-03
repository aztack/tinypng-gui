## 1. Tauri v2 Project Scaffold & Tooling

- [x] 1.1 Configure `package.json`, `tsconfig.json`, `tsconfig.node.json`, `vite.config.ts` (Tailwind CSS v4), `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `src-tauri/capabilities/default.json`
- [x] 1.2 Generate cross-platform app icons (`src-tauri/icons/`) and install npm + Cargo dependencies

## 2. Rust Core Discovery & Filtering (`src-tauri/src/core/`)

- [x] 2.1 Implement `size.rs` (`parse_size`) and `glob.rs` (`glob_to_regex` with normalized `/` separators and explicit `base_dir`)
- [x] 2.2 Implement `gitignore.rs` parsing per-`base_dir` `.gitignore` rules with hardcoded `.git/` exclusion
- [x] 2.3 Implement `cache.rs` MD5 hashing and `.tinypng-cache.json` v1 object + legacy array compatibility
- [x] 2.4 Implement `scanner.rs` recursive discovery, extension filtering, deduplication, `minCompressSize`, and structured `skipReason` reporting

## 3. Rust Batch Compression Engine (`src-tauri/src/core/`)

- [x] 3.1 Implement TinyPNG HTTPS upload and atomic temp-file download (`reqwest` with `rustls-tls`, closed file handle before `rename`, `.tmp` cleanup on error/cancel)
- [x] 3.2 Implement fixed-concurrency worker pool (`Semaphore`), incremental retry backoff (`500 * (attempt + 1)` ms), `minCompressRate`, `dryRun`, cache writeback, and `CancellationToken` abort handling

## 4. Tauri v2 Backend IPC, Settings & Preview Protocol (`src-tauri/src/`)

- [x] 4.1 Implement `models.rs` serde camelCase contracts and `settings.rs` persistent store under `app_config_dir/settings.json`
- [x] 4.2 Implement `commands.rs` (`get_app_info`, `load_settings`, `save_settings`, `scan_sources`, `start_compression`, `cancel_compression`) with live `compress:progress` event emission
- [x] 4.3 Register allowlisted `tinypng-preview` custom protocol in `lib.rs` supporting macOS and Windows origins and HTTP 403 rejection for unregistered paths

## 5. Classic Workbench Frontend (`src/`)

- [x] 5.1 Build Tailwind CSS v4 theme tokens and shadcn/ui Radix primitives (`button`, `input`, `switch`, `tabs`, `badge`, `tooltip`) in `src/components/ui/`
- [x] 5.2 Build `Toolbar`, `DropStrip` (with Tauri `onDragDropEvent`), `QueueTable`, and `StatusBar`
- [x] 5.3 Build `InspectorPanel` with interactive `ComparePreview` split slider, Reveal in Folder action, and validated `SettingsForm`
- [x] 5.4 Wire `App.tsx` end-to-end with `src/lib/tauri.ts` for scan preview, start/cancel batch, retry failed only, live progress, and settings persistence
- [x] 5.5 Add English (`en`, default) and Simplified Chinese (`zh`) localization (`src/i18n/messages.ts`) with persistent `language` setting in Rust `models.rs` and UI switchers

## 6. Verification & Tests

- [x] 6.1 Add Rust unit tests in `src-tauri/src/core/` covering `parse_size`, glob include/exclude, `.gitignore`, MD5 cache v1/legacy, scanner skip reasons, `outputDir` structure preservation, cancellation, and retry isolation
- [x] 6.2 Verify `npm run typecheck`, `npm run build`, `npm run test:rust`, `cargo check`, `npm run spec:validate`, and smoke-test scan/compression behavior without modifying `../tinypng-cli/tests/fixtures/`
