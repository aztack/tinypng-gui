import { FolderOpen, Image as ImageIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatStatusDisplay, type Messages } from '@/i18n/messages';
import { previewImageUrl } from '@/lib/tauri';
import { fileNameFromPath, formatBytes } from '@/lib/utils';
import type { ImageTaskItem } from '@/types/tinypng';

interface ComparePreviewProps {
  messages: Messages;
  item: ImageTaskItem | null;
  onReveal: (filePath: string) => void;
}

export function ComparePreview({ messages, item, onReveal }: ComparePreviewProps) {
  const [split, setSplit] = useState(50);
  const t = messages.compare;

  if (!item) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-center text-fg-muted">
        <ImageIcon className="h-8 w-8 opacity-40" />
        <p className="text-[12.5px]">{t.emptyHint}</p>
      </div>
    );
  }

  const hasSeparateOutput = Boolean(
    item.status === 'compressed' && item.outputPath && item.outputPath !== item.path,
  );
  const originalSrc = previewImageUrl(item.path, item.updatedAtMs);
  const compressedSrc = item.outputPath
    ? previewImageUrl(item.outputPath, item.updatedAtMs)
    : originalSrc;

  return (
    <div className="flex flex-col gap-3">
      <div className="checkerboard-bg relative h-44 w-full overflow-hidden rounded-lg border border-border select-none">
        {hasSeparateOutput ? (
          <>
            <img
              src={compressedSrc}
              alt={t.altCompressed}
              className="absolute inset-0 h-full w-full object-contain"
              draggable={false}
            />
            <img
              src={originalSrc}
              alt={t.altOriginal}
              className="absolute inset-0 h-full w-full object-contain"
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              draggable={false}
            />
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow"
              style={{ left: `${split}%` }}
            >
              <span className="absolute top-1/2 left-1/2 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-slate-900 shadow">
                ↔
              </span>
            </div>
            <span className="pointer-events-none absolute top-2 left-2 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10.5px] font-medium text-white">
              {t.tagOriginal}
            </span>
            <span className="pointer-events-none absolute top-2 right-2 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10.5px] font-medium text-white">
              {t.tagCompressed}
            </span>
          </>
        ) : (
          <>
            <img
              src={compressedSrc}
              alt={fileNameFromPath(item.relativePath)}
              className="h-full w-full object-contain"
              draggable={false}
            />
            <span className="pointer-events-none absolute top-2 left-2 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10.5px] font-medium text-white">
              {item.status === 'compressed' ? t.tagOverwritten : t.tagOriginalPreview}
            </span>
          </>
        )}
      </div>

      {hasSeparateOutput && (
        <div className="flex items-center gap-2 text-[11.5px] text-fg-secondary">
          <span>{t.sliderLeft}</span>
          <input
            type="range"
            min={5}
            max={95}
            value={split}
            onChange={e => setSplit(Number(e.target.value))}
            aria-label={t.sliderAria}
            className="flex-1 accent-brand"
          />
          <span>{t.sliderRight}</span>
        </div>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12px]">
        <dt className="text-fg-muted">{t.metaFile}</dt>
        <dd className="truncate text-right font-medium text-fg" title={item.relativePath}>
          {fileNameFromPath(item.relativePath)}
        </dd>

        <dt className="text-fg-muted">{t.metaStatus}</dt>
        <dd className="text-right text-fg">
          {formatStatusDisplay(messages, item.status, item.skipReason)}
        </dd>

        <dt className="text-fg-muted">{t.metaOriginalSize}</dt>
        <dd className="text-right tabular-nums text-fg">{formatBytes(item.originalSize)}</dd>

        <dt className="text-fg-muted">{t.metaCompressedSize}</dt>
        <dd className="text-right tabular-nums text-fg">
          {item.status === 'compressed' ? formatBytes(item.compressedSize) : '—'}
        </dd>

        <dt className="text-fg-muted">{t.metaSaved}</dt>
        <dd className="text-right tabular-nums font-medium text-ok">
          {item.status === 'compressed'
            ? `${formatBytes(item.savedBytes)} (-${item.savedPercent?.toFixed(1) ?? '0.0'}%)`
            : '—'}
        </dd>

        <dt className="text-fg-muted">{t.metaOutputPath}</dt>
        <dd className="break-all text-right text-[11.5px] text-fg-secondary">
          {item.outputPath ?? item.path}
        </dd>
      </dl>

      {item.error && (
        <div className="rounded-md bg-err-soft p-2 text-[11.5px] text-err">{item.error}</div>
      )}

      <div className="flex flex-col gap-1.5 pt-1">
        <Button onClick={() => onReveal(item.outputPath ?? item.path)} className="justify-center">
          <FolderOpen className="h-3.5 w-3.5" />
          {item.outputPath ? t.revealOutput : t.revealOriginal}
        </Button>
      </div>
    </div>
  );
}
