import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { open } from '@tauri-apps/plugin-dialog';
import { revealItemInDir } from '@tauri-apps/plugin-opener';
import type {
  AppInfo,
  BatchProgressEvent,
  BatchSummary,
  CompressRequest,
  CompressionSettings,
  ScanResult,
} from '@/types/tinypng';

const IMAGE_EXTENSIONS = ['avif', 'webp', 'png', 'jpg', 'jpeg'];

export function getAppInfo(): Promise<AppInfo> {
  return invoke<AppInfo>('get_app_info');
}

export function loadSettings(): Promise<CompressionSettings> {
  return invoke<CompressionSettings>('load_settings');
}

export function saveSettings(settings: CompressionSettings): Promise<CompressionSettings> {
  return invoke<CompressionSettings>('save_settings', { settingsPayload: settings });
}

export function scanSources(
  sourcePaths: string[],
  settings: CompressionSettings,
): Promise<ScanResult> {
  return invoke<ScanResult>('scan_sources', { sourcePaths, settingsPayload: settings });
}

export function startCompression(request: CompressRequest): Promise<BatchSummary> {
  return invoke<BatchSummary>('start_compression', { request });
}

export function cancelCompression(batchId: string): Promise<boolean> {
  return invoke<boolean>('cancel_compression', { batchId });
}

export function onCompressProgress(
  listener: (event: BatchProgressEvent) => void,
): Promise<UnlistenFn> {
  return listen<BatchProgressEvent>('compress:progress', event => {
    listener(event.payload);
  });
}

export function onNativeFileDrop(handlers: {
  onOver: () => void;
  onLeave: () => void;
  onDrop: (paths: string[]) => void;
}): Promise<UnlistenFn> {
  return getCurrentWebview().onDragDropEvent(event => {
    if (event.payload.type === 'enter' || event.payload.type === 'over') {
      handlers.onOver();
    } else if (event.payload.type === 'drop') {
      handlers.onLeave();
      handlers.onDrop(event.payload.paths);
    } else {
      handlers.onLeave();
    }
  });
}

export async function pickImageFiles(): Promise<string[]> {
  const result = await open({
    multiple: true,
    directory: false,
    filters: [{ name: 'Images', extensions: IMAGE_EXTENSIONS }],
  });
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

export async function pickFolders(): Promise<string[]> {
  const result = await open({
    multiple: true,
    directory: true,
  });
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

export async function pickOutputDir(): Promise<string | null> {
  const result = await open({
    multiple: false,
    directory: true,
  });
  if (!result) return null;
  return Array.isArray(result) ? (result[0] ?? null) : result;
}

export async function revealInFolder(filePath: string): Promise<void> {
  await revealItemInDir(filePath);
}

export function previewImageUrl(filePath: string, cacheBust?: number): string {
  const base = convertFileSrc(filePath, 'tinypng-preview');
  return cacheBust ? `${base}?t=${cacheBust}` : base;
}
