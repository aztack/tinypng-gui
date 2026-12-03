import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatSizeInput(bytes: number): string {
  if (!bytes || bytes <= 0) return '0';
  if (bytes % (1024 * 1024) === 0) return `${bytes / (1024 * 1024)}mb`;
  if (bytes % 1024 === 0) return `${bytes / 1024}kb`;
  return `${bytes}b`;
}

export function parseSizeInputLocal(raw: string): number | null {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '') return 0;
  const match = trimmed.match(/^(\d+(?:\.\d+)?)(b|kb|k|mb|m)?$/);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2] ?? 'b';
  const multiplier = unit === 'mb' || unit === 'm' ? 1024 * 1024 : unit === 'kb' || unit === 'k' ? 1024 : 1;
  return Math.floor(amount * multiplier);
}

export function parsePatternList(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map(item => item.trim())
    .filter(Boolean);
}

export function fileNameFromPath(relOrAbs: string): string {
  const normalized = relOrAbs.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}
