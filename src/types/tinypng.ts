export type Language = 'en' | 'zh';

export type OutputMode = 'output-dir' | 'overwrite';

export interface CompressionSettings {
  language: Language;
  outputMode: OutputMode;
  outputDir: string;
  includePatterns: string[];
  excludePatterns: string[];
  useGitIgnore: boolean;
  minCompressSize: number;
  minCompressRate: number;
  concurrents: number;
  useCache: boolean;
  cacheFile: string;
  dryRun: boolean;
  retries: number;
  timeout: number;
}

export const DEFAULT_SETTINGS: CompressionSettings = {
  language: 'en',
  outputMode: 'output-dir',
  outputDir: '',
  includePatterns: [],
  excludePatterns: [],
  useGitIgnore: true,
  minCompressSize: 0,
  minCompressRate: 0,
  concurrents: 6,
  useCache: true,
  cacheFile: '.tinypng-cache.json',
  dryRun: false,
  retries: 3,
  timeout: 30000,
};

export type SkipReason =
  | 'cached'
  | 'below-min-size'
  | 'excluded'
  | 'gitignored'
  | 'below-min-rate'
  | 'dry-run';

export type ImageItemStatus =
  | 'ready'
  | 'queued'
  | 'uploading'
  | 'downloading'
  | 'compressed'
  | 'skipped'
  | 'failed'
  | 'cancelled';

export interface ImageTaskItem {
  id: string;
  path: string;
  baseDir: string;
  relativePath: string;
  extension: string;
  originalSize: number;
  md5?: string;
  status: ImageItemStatus;
  skipReason?: SkipReason;
  outputPath?: string;
  compressedSize?: number;
  savedBytes?: number;
  savedPercent?: number;
  error?: string;
  updatedAtMs?: number;
}

export interface ScanCounts {
  total: number;
  ready: number;
  skipped: number;
}

export interface ScanResult {
  items: ImageTaskItem[];
  counts: ScanCounts;
}

export interface CompressRequest {
  batchId?: string;
  items: ImageTaskItem[];
  settings: CompressionSettings;
}

export interface BatchProgressEvent {
  batchId: string;
  completed: number;
  total: number;
  item: ImageTaskItem;
}

export interface BatchSummary {
  batchId: string;
  cancelled: boolean;
  compressed: number;
  skipped: number;
  failed: number;
  cancelledCount: number;
  totalOriginalBytes: number;
  totalCompressedBytes: number;
  totalSavedBytes: number;
  totalSavedPercent: number;
  items: ImageTaskItem[];
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}
