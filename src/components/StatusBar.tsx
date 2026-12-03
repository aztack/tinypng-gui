import type { Messages } from '@/i18n/messages';
import { formatBytes } from '@/lib/utils';
import type { ImageTaskItem } from '@/types/tinypng';

interface StatusBarProps {
  messages: Messages;
  items: ImageTaskItem[];
  notice: string | null;
  error: string | null;
}

export function StatusBar({ messages, items, notice, error }: StatusBarProps) {
  const compressedItems = items.filter(i => i.status === 'compressed');
  const pendingCount = items.filter(
    i =>
      i.status === 'ready' ||
      i.status === 'queued' ||
      i.status === 'uploading' ||
      i.status === 'downloading',
  ).length;
  const skippedCount = items.filter(i => i.status === 'skipped').length;
  const failedCount = items.filter(i => i.status === 'failed').length;

  const origSum = compressedItems.reduce((sum, i) => sum + i.originalSize, 0);
  const compSum = compressedItems.reduce(
    (sum, i) => sum + (i.compressedSize ?? i.originalSize),
    0,
  );
  const savedBytes = Math.max(0, origSum - compSum);
  const savedPercent = origSum > 0 ? (savedBytes / origSum) * 100 : 0;

  const labels = messages.statusBar.summary({
    total: items.length,
    compressed: compressedItems.length,
    pending: pendingCount,
    skipped: skippedCount,
    failed: failedCount,
  });

  return (
    <footer
      aria-live="polite"
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle px-3.5 py-2 text-[12px] text-fg-secondary"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {items.length === 0 ? (
          <span>{messages.statusBar.empty}</span>
        ) : (
          <span className="tabular-nums">
            <strong className="font-semibold text-fg">{items.length}</strong> {labels.totalLabel} ·{' '}
            <strong className="font-semibold text-fg">{compressedItems.length}</strong>{' '}
            {labels.compressedLabel} ·{' '}
            <strong className="font-semibold text-fg">{pendingCount}</strong> {labels.pendingLabel}{' '}
            · <strong className="font-semibold text-fg">{skippedCount}</strong>{' '}
            {labels.skippedLabel} ·{' '}
            <strong className="font-semibold text-fg">{failedCount}</strong> {labels.failedLabel}
          </span>
        )}
        {error ? (
          <span className="truncate font-medium text-err">· {error}</span>
        ) : notice ? (
          <span className="truncate text-fg-muted">· {notice}</span>
        ) : null}
      </div>

      <div className="tabular-nums">
        {messages.statusBar.totalSavedPrefix}{' '}
        <span className="font-semibold text-ok">
          {formatBytes(savedBytes)} ({savedPercent.toFixed(1)}%)
        </span>
      </div>
    </footer>
  );
}
