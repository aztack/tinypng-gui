## ADDED Requirements

### Requirement: Tauri v2 minimal-capability IPC boundary
The desktop application SHALL communicate between the React frontend and Rust backend exclusively through typed Tauri commands (`invoke`), Tauri events (`compress:progress`), and minimal Tauri v2 capabilities (`core:default`, `dialog:default`, `opener:default`).

#### Scenario: Renderer invokes typed backend commands on macOS and Windows
- **WHEN** the user opens file/folder pickers, drops local paths via Tauri drag-and-drop events, scans sources, starts/cancels compression, or reveals a file
- **THEN** every operation executes through typed wrappers in `src/lib/tauri.ts` backed by Rust commands and Tauri plugins

### Requirement: Classic Workbench layout and live batch queue
The UI SHALL implement the Classic Workbench layout built with Tailwind CSS v4, shadcn/ui Radix primitives, and Lucide Icons: top toolbar (add files/folders, output mode segmented toggle, retry failed, start/cancel), overwrite warning strip, drag-and-drop strip, batch queue table with format, size delta, status pill, progress bar, and row actions, right docked inspector panel, and bottom aggregate savings status bar.

#### Scenario: Real-time progress updates during batch run
- **WHEN** the Rust backend emits `compress:progress` events as items move through `queued`, `uploading`, `downloading`, and `compressed`
- **THEN** the matching queue rows and bottom aggregate summary bar update live without reloading the list

#### Scenario: Removing items or clearing queue while idle
- **WHEN** no compression batch is running and the user removes an item or clears the queue
- **THEN** the item is removed from the active table and the status bar counts recalculate immediately

### Requirement: Docked inspector with validated persistent settings
The right inspector SHALL provide a **压缩配置** tab exposing all CLI-equivalent options (`outputMode`, `outputDir`, `includePatterns`, `excludePatterns`, `useGitIgnore`, `minCompressSize`, `minCompressRate`, `concurrents`, `useCache`, `cacheFile`, `dryRun`, `retries`, `timeout`), validate inputs before running, display a clear warning banner when `overwrite` mode is active, and persist settings to `app_config_dir/settings.json`.

#### Scenario: Restoring saved settings on next launch
- **WHEN** the user changes `concurrents` to `4` and `minCompressRate` to `10` and relaunches the app
- **THEN** the settings panel loads with `concurrents: 4` and `minCompressRate: 10`

#### Scenario: Preventing compression without output directory in output-dir mode
- **WHEN** `outputMode` is `"output-dir"`, `dryRun` is `false`, and `outputDir` is empty
- **THEN** clicking Start alerts the user and opens or highlights output directory selection instead of launching a failing batch

### Requirement: Interactive Before/After local preview and reveal in folder
The backend SHALL register an allowlisted `tinypng-preview` custom URI scheme protocol serving only paths registered in the active session's scanned inputs or generated outputs, and the inspector's **前后对比** tab SHALL display a split-slider image comparison alongside metadata and a Reveal in Finder / Explorer action.

#### Scenario: Previewing compressed result in output-dir mode
- **WHEN** the user selects a `compressed` item whose `outputPath` differs from `path`
- **THEN** the inspector renders both the original and compressed images via `convertFileSrc(..., "tinypng-preview")` with an interactive comparison divider and exact byte/percent savings

#### Scenario: Blocking unauthorized arbitrary path reads on preview protocol
- **WHEN** a request to `tinypng-preview` references a local path not present in the active session allowlist
- **THEN** the Rust protocol handler rejects the request with HTTP 403

### Requirement: Multi-language interface with English default
The application SHALL support English (`en`) and Simplified Chinese (`zh`) interface localization, SHALL default to English (`en`) on first launch or when loading legacy settings without a `language` field, SHALL allow switching languages from both the top toolbar and the settings form, and SHALL persist the selected language in `app_config_dir/settings.json`.

#### Scenario: Defaulting to English and switching to Chinese
- **WHEN** the app launches without an existing `language` setting and the user switches the language control to Chinese (`zh`)
- **THEN** the initial UI renders in English, immediately switches all labels, statuses, and notices to Simplified Chinese upon selection, and restores Simplified Chinese on the next launch
