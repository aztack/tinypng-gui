## ADDED Requirements

### Requirement: TinyPNG upload and response handling
The engine SHALL upload each eligible image stream via HTTPS POST to `https://tinypng.com/backend/opt/shrink` using a randomized `X-Forwarded-For` header, Chrome `User-Agent`, and configured `timeout` (default `30000` ms), and SHALL parse `output.url`, `output.ratio`, and `output.size` from the JSON response.

#### Scenario: Successful TinyPNG shrink response
- **WHEN** TinyPNG returns HTTP 201 with `{ output: { url, ratio: 0.6, size: 60000 } }` for a `100000`-byte input
- **THEN** the engine computes `savedPercent = 40`, `compressedSize = 60000`, and `savedBytes = 40000`

#### Scenario: Invalid or error HTTP response
- **WHEN** TinyPNG returns a non-2xx HTTP status or malformed JSON payload
- **THEN** the request fails with a clear error message describing the HTTP status or invalid payload

### Requirement: Minimum compression rate enforcement
The engine SHALL only download and write the compressed image when `savedPercent > minCompressRate`; otherwise it SHALL leave the target file untouched and mark the item `skipped` with `skipReason: "below-min-rate"`.

#### Scenario: Skipping output when savings do not exceed minCompressRate
- **WHEN** `minCompressRate` is `15` and TinyPNG reports `savedPercent` of `12.5`
- **THEN** no file is written to disk and the item finishes with status `skipped` and `skipReason: "below-min-rate"`

### Requirement: Output mode and atomic file writes
The engine SHALL default to `outputMode: "output-dir"` (writing outputs under `outputDir` while preserving each image's `relativePath` under its `baseDir`), SHALL support explicit `outputMode: "overwrite"` to replace source files in place, and SHALL download to a sibling temporary file (`<target>.tinypng-<pid>-<timestamp>.tmp`) before renaming atomically and deleting the temporary file on any error.

#### Scenario: Exporting compressed files to outputDir without modifying originals
- **WHEN** `outputMode` is `"output-dir"` with `outputDir: "/out"` and input `/assets/icons/logo.png` (`baseDir: "/assets"`)
- **THEN** the compressed file is written atomically to `/out/icons/logo.png` and `/assets/icons/logo.png` remains unchanged

#### Scenario: Rejecting output-dir mode when outputDir is empty
- **WHEN** `outputMode` is `"output-dir"` and `outputDir` is blank and `dryRun` is `false`
- **THEN** the engine rejects the batch immediately before making any network requests

### Requirement: Concurrency pool, retries, and fault isolation
The engine SHALL process eligible items with a fixed worker concurrency limit (`concurrents`, default `6`), retry transient per-image failures up to `retries` times (default `3`) with incremental backoff (`500 * (attempt + 1)` ms), and isolate single-image failures so remaining items continue.

#### Scenario: Single failed image does not abort batch
- **WHEN** one image fails after exhausting all retries while two other images succeed
- **THEN** the two successful images are written and cached, the failed image records `status: "failed"` with its error message, and the batch returns a complete summary

### Requirement: Dry-run mode
When `dryRun` is `true`, the engine SHALL perform zero network requests and zero file writes, returning every ready item as `skipped` with `skipReason: "dry-run"`.

#### Scenario: Running batch in dry-run mode
- **WHEN** the user enables `dryRun` and starts compression on 3 ready images
- **THEN** all 3 items transition to `skipped` with `skipReason: "dry-run"` and no files or cache files are modified

### Requirement: MD5 cache persistence after compression
When `useCache` is `true` and `dryRun` is `false`, the engine SHALL persist newly compressed image MD5 hashes into the v1 cache schema (`{ version: 1, md5: string[], updatedAt: ISOString }`), hashing the output file on overwrite mode and preserving the input MD5 on `output-dir` mode.

#### Scenario: Cache records post-compression MD5 in overwrite mode
- **WHEN** an image is compressed in `overwrite` mode with `useCache: true`
- **THEN** the cache file is updated with the MD5 of the newly overwritten file so a subsequent scan skips it

### Requirement: Batch cancellation and failed-item retry
The engine SHALL support cancelling an active batch via `batchId` using `AbortController`, aborting in-flight uploads/downloads, cleaning up partial `.tmp` files, marking unfinished items `cancelled`, persisting cache entries for already-completed items, and allowing a new run targeting only failed items.

#### Scenario: Cancelling a running batch mid-flight
- **WHEN** the user triggers cancellation while 2 images are uploading and 4 are queued
- **THEN** in-flight HTTP requests abort, no `.tmp` files remain on disk, already-compressed items stay `compressed` and cached, and remaining items become `cancelled`

#### Scenario: Retrying failed items only
- **WHEN** a finished batch contains 8 `compressed` items and 2 `failed` items and the user invokes retry-failed
- **THEN** only the 2 `failed` items are submitted for compression while the 8 `compressed` items remain untouched
