# TinyPNG GUI

A lightweight, cross-platform desktop application for batch-compressing **AVIF**, **WebP**, **PNG**, and **JPEG** images through TinyPNG.

Built with **Tauri v2 (Rust)** and **React + TypeScript + Tailwind CSS v4**, TinyPNG GUI brings full behavioral and cache compatibility with [tinypng-cli](https://github.com/aztack/tinypng-cli) into an interactive macOS and Windows desktop workbench (~14 MB macOS app bundle).

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://opensource.org/licenses/MIT)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-1.90%2B-orange?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)

## Features

- **Multi-format batch compression**: Recursively scans and compresses `.avif`, `.webp`, `.png`, `.jpg`, and `.jpeg` files.
- **Native drag-and-drop & pickers**: Drop files or nested project folders anywhere in the window, or use native macOS/Windows file and directory dialogs with automatic path deduplication.
- **Two-phase local scan preview**: Inspect matched files, original byte sizes, and exact skip reasons (`cached`, `below-min-size`, `excluded`, `.gitignore`) locally before sending a single byte over the network.
- **Safe-by-default output**: Defaults to exporting compressed images into a separate output directory while preserving relative folder structure. In-place overwrite requires explicit selection and displays a persistent warning banner.
- **Atomic file writes**: Downloads stream into a sibling `.tmp` file, flush and close the file handle, and atomically rename into place—preventing partial overwrites and Windows file-lock errors.
- **Interactive Before / After comparison**: Compare original and compressed results side by side with a split slider served over an allowlisted local `tinypng-preview` protocol, and reveal any file in Finder or Explorer.
- **Resilient batch execution**: Configurable worker concurrency, automatic retries with incremental backoff, mid-batch cancellation via `CancellationToken`, single-item fault isolation, and one-click retry for failed items only.
- **CLI cache interoperability**: Reads and writes `.tinypng-cache.json` in v1 format (and accepts legacy JSON array caches), allowing seamless alternation between `tinypng-cli` and `tinypng-gui` on the same repository.
- **Bilingual UI & native theming**: Supports English (default) and Simplified Chinese (`EN` / `中文`) with persisted preferences and automatic light/dark system appearance.

## Workflow

1. **Add sources**: Drag files or project folders into the window, or click **Add Images** / **Add Folder**.
2. **Review scan results**: Check ready and skipped items in the queue table along with each item's skip reason.
3. **Configure options**: Keep **Output Folder** (recommended) or explicitly switch to **Overwrite**, and tune concurrency, glob filters, minimum size, minimum savings rate, `.gitignore`, MD5 cache, or **Dry-run** mode.
4. **Compress & monitor**: Start the batch to watch per-file stages (`Queued → Uploading → Downloading → Compressed`) and aggregate byte savings in real time; cancel anytime or retry only failed items.
5. **Inspect results**: Select any row to drag the **Compare** split slider and open the output location in your system file manager.

## Configuration & CLI Parity

Every setting maps directly to `tinypng-cli` options and is persisted in your OS app config directory (`settings.json`):

| Setting | Default | Description |
| --- | --- | --- |
| `language` | `en` | UI language: `en` (English) or `zh` (Simplified Chinese). |
| `outputMode` | `output-dir` | Export to a separate directory (`output-dir`) or replace originals in place (`overwrite`). |
| `outputDir` | `""` | Destination directory when `outputMode` is `output-dir`; preserves relative paths per source root. |
| `concurrents` | `6` | Parallel upload/download workers (`1–32`). |
| `minCompressSize` | `0` | Skip files at or below this threshold (supports `b`, `kb`/`k`, `mb`/`m`). |
| `minCompressRate` | `0` | Minimum savings percentage (`0–100`) required before writing compressed output. |
| `includePatterns` | `[]` | Glob patterns (`**`, `*`, `?`) to narrow matched images. |
| `excludePatterns` | `[]` | Glob patterns to exclude from compression. |
| `useGitIgnore` | `true` | Apply `.gitignore` rules per source folder (`.git/` is always ignored). |
| `useCache` / `cacheFile` | `true` / `.tinypng-cache.json` | Skip unchanged images by MD5 hash; compatible with `tinypng-cli` v1 and legacy array cache files. |
| `dryRun` | `false` | Run queue simulation without network requests or file writes. |
| `retries` / `timeout` | `3` / `30000` ms | Per-image retry count (backoff `500 * (attempt + 1)` ms) and HTTP request timeout. |

## Getting Started

### Download Prebuilt Release

Download the latest installer from the [GitHub Releases](https://github.com/aztack/tinypng-gui/releases) page.

- **macOS**: Open the `.dmg` and drag **TinyPNG.app** into **Applications**. Because prebuilt releases are ad-hoc signed without Apple notarization, macOS Gatekeeper may block the first launch with a damaged-app warning; clear the download quarantine flag once:

```bash
xattr -cr /Applications/TinyPNG.app
```

### Prerequisites

- **Node.js** `>= 20` (with `npm`)
- **Rust** `>= 1.90` (stable toolchain via `rustup` or Homebrew)
- **Platform build tools**:
  - **macOS**: Xcode Command Line Tools
  - **Windows**: Microsoft C++ Build Tools and WebView2 Runtime (preinstalled on Windows 10/11)

### Install & Run in Development

```bash
git clone https://github.com/aztack/tinypng-gui.git
cd tinypng-gui
npm install
npm run tauri:dev
```

### Build a Desktop Bundle

```bash
# Build platform installers / app bundles
npm run tauri:build

# macOS .app bundle only
npx tauri build --bundles app
```

> **macOS note**: If your system `xcode-select` points to an older Xcode alongside a newer Command Line Tools SDK and Cargo reports a `tapi` linker mismatch, prefix build commands with `DEVELOPER_DIR=/Library/Developer/CommandLineTools`.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite frontend dev server (`http://localhost:1420`). |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit`). |
| `npm run build` | Typecheck and build production frontend assets into `dist/`. |
| `npm run tauri:dev` | Launch the desktop app with Vite HMR and Rust backend. |
| `npm run tauri:build` | Compile the optimized desktop binary and platform bundles. |
| `npm run test:rust` | Run offline Rust unit tests for scanning, filtering, caching, cancellation, and preview security. |
| `npm run spec:validate` | Validate OpenSpec specifications and active change proposals. |

## Architecture

```text
tinypng-gui/
├── openspec/                  # OpenSpec proposals, requirements, design docs, and tasks
├── src/                       # React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui workbench
│   ├── components/            # Toolbar, DropStrip, QueueTable, InspectorPanel, ComparePreview, SettingsForm
│   │   └── ui/                # Radix-backed UI primitives (Button, Input, Switch, Tabs, Badge, Tooltip)
│   ├── i18n/                  # Typed EN/ZH localization dictionary
│   ├── lib/                   # Typed Tauri IPC wrappers and formatting utilities
│   └── types/                 # Frontend contracts aligned with Rust serde models
└── src-tauri/                 # Tauri v2 Rust backend
    ├── capabilities/          # Least-privilege Tauri v2 capability declarations
    ├── icons/                 # Cross-platform macOS (.icns), Windows (.ico), and PNG icons
    └── src/
        ├── core/              # Standalone Rust core (size, glob, gitignore, cache, scanner, compressor)
        ├── commands.rs        # Tauri IPC commands and live progress event emitters
        ├── settings.rs        # Persistent app settings store
        ├── models.rs          # Serde camelCase models shared with the frontend
        └── lib.rs             # Plugin wiring and allowlisted tinypng-preview URI protocol
```

### Key Design Choices

- **Pure-Rust domain core**: `src-tauri/src/core/` has zero dependency on Tauri window types, enabling fast offline unit testing via `cargo test` and injectable mock compressors.
- **Least-privilege local preview**: Local images load through a custom `tinypng-preview` URI protocol backed by an in-memory session allowlist of scanned inputs and generated outputs. Requests for any unregistered path return `403 Forbidden`.
- **Cross-platform path handling**: All glob rules, `.gitignore` patterns, and relative output paths normalize `\` to `/` internally so Windows and macOS behave identically.

## Related Projects

- [tinypng-cli](https://github.com/aztack/tinypng-cli) — Zero-dependency Node.js CLI for batch-compressing images via TinyPNG.

## License

[MIT](https://opensource.org/licenses/MIT) © aztack
