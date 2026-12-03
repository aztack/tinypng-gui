## ADDED Requirements

### Requirement: Multi-source image discovery and deduplication
The system SHALL accept one or more local file or directory paths added via drag-and-drop or native open dialogs, recursively traverse directories, include only supported extensions (`.avif`, `.webp`, `.png`, `.jpg`, `.jpeg`, case-insensitive), and deduplicate entries by resolved absolute path.

#### Scenario: Dropping mixed files and folders
- **WHEN** the user drops a folder containing nested `.png`, `.WEBP`, and `.txt` files together with an already-included `.png` file
- **THEN** the scan result includes each supported image exactly once and excludes `.txt` files

#### Scenario: Per-source base directory resolution
- **WHEN** the user adds a directory `/projects/site/assets` and a standalone file `/tmp/banner.jpg`
- **THEN** images under `/projects/site/assets` record `/projects/site/assets` as `baseDir` and compute `relativePath` relative to that folder, while `/tmp/banner.jpg` uses `/tmp` as `baseDir`

### Requirement: Glob include and exclude filtering
The system SHALL support `includePatterns` and `excludePatterns` glob rules supporting `**`, `*`, and `?` without third-party glob dependencies, matching relative patterns against each item's `baseDir` and absolute patterns against the resolved absolute path.

#### Scenario: Narrowing matches with include and exclude patterns
- **WHEN** `includePatterns` is `["icons/**/*.png"]` and `excludePatterns` is `["**/*.backup.png"]`
- **THEN** files under `icons/` matching `*.png` except `*.backup.png` are marked `ready`, and excluded images are marked `skipped` with `skipReason: "excluded"`

### Requirement: Gitignore filtering with hardcoded .git exclusion
The system SHALL respect `.gitignore` rules located at each source `baseDir` when `useGitIgnore` is enabled (default `true`), SHALL always ignore `.git` directories and their contents regardless of `useGitIgnore`, and SHALL allow disabling `.gitignore` rules via settings.

#### Scenario: Gitignored images are skipped by default
- **WHEN** a folder contains `.gitignore` with `dist/` and `useGitIgnore` is `true`
- **THEN** images inside `dist/` are marked `skipped` with `skipReason: "gitignored"` and are not queued for upload

#### Scenario: Disabling gitignore includes ignored directories except .git
- **WHEN** `useGitIgnore` is `false` and the folder contains images under `dist/` and `.git/`
- **THEN** images under `dist/` become `ready` while files under `.git/` remain excluded

### Requirement: Minimum file size filtering
The system SHALL parse size inputs supporting `b`, `kb`/`k`, and `mb`/`m` units (matching `tinypng-cli` `parseSize` semantics) and SHALL mark images whose byte size is less than or equal to `minCompressSize` as `skipped` with `skipReason: "below-min-size"`.

#### Scenario: Skipping images at or below minCompressSize
- **WHEN** `minCompressSize` is set to `10kb` (`10240` bytes) and a scanned image is `8192` bytes
- **THEN** the image is marked `skipped` with `skipReason: "below-min-size"` without computing upload work

### Requirement: MD5 cache inspection with CLI format compatibility
When `useCache` is `true`, the system SHALL read the configured cache file (default `.tinypng-cache.json` relative to each `baseDir`, or an explicit absolute path), support both v1 JSON objects (`{ version: 1, md5: string[], updatedAt }`) and legacy plain JSON arrays (`string[]`), and mark images whose file MD5 is present in cache as `skipped` with `skipReason: "cached"`.

#### Scenario: Previously compressed file is skipped by MD5 cache
- **WHEN** `.tinypng-cache.json` contains the MD5 hash of `hero.png` in either v1 or legacy array format and `useCache` is `true`
- **THEN** `hero.png` is marked `skipped` with `skipReason: "cached"`

#### Scenario: Modified file with same filename bypasses cache
- **WHEN** `hero.png` content changes so its MD5 no longer matches `.tinypng-cache.json`
- **THEN** `hero.png` is marked `ready` for compression

### Requirement: Pre-compression scan preview summary
The system SHALL return a structured scan result containing every discovered supported image with its `originalSize`, `relativePath`, `status` (`ready` or `skipped`), optional `skipReason`, and aggregate counts (`total`, `ready`, `skipped`) without uploading any image.

#### Scenario: Previewing queue before starting compression
- **WHEN** the user drops a folder with 5 images where 1 is cached and 1 is below `minCompressSize`
- **THEN** the scan completes locally with `counts: { total: 5, ready: 3, skipped: 2 }` and zero network requests to TinyPNG
