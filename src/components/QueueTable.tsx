import { FolderOpen, Loader2, X } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatStatusDisplay, type Messages } from '@/i18n/messages';
import { cn, fileNameFromPath, formatBytes } from '@/lib/utils';
import type { ImageItemStatus, ImageTaskItem } from '@/types/tinypng';

interface QueueTableProps {
  messages: Messages;
  items: ImageTaskItem[];
  selectedId: string | null;
  isRunning: boolean;
  onSelect: (id: string) => void;
  onReveal: (filePath: string) => void;
  onRemove: (id: string) => void;
}

function statusVariant(status: ImageItemStatus): BadgeProps['variant'] {
  switch (status) {
    case 'compressed':
      return 'success';
    case 'queued':
    case 'uploading':
    case 'downloading':
      return 'running';
    case 'ready':
      return 'ready';
    case 'failed':
      return 'failed';
    default:
      return 'skipped';
  }
}

export function QueueTable({
  messages,
  items,
  selectedId,
  isRunning,
  onSelect,
  onReveal,
  onRemove,
}: QueueTableProps) {
  const t = messages.queue;

  return (
    <div className="flex-1 overflow-auto px-3.5 pb-3">
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 border-b border-border bg-surface-subtle text-[11.5px] font-medium text-fg-muted">
            <tr>
              <th className="px-3 py-2">{t.colFile}</th>
              <th className="w-16 px-2.5 py-2">{t.colFormat}</th>
              <th className="w-40 px-2.5 py-2">{t.colSize}</th>
              <th className="w-40 px-2.5 py-2">{t.colStatus}</th>
              <th className="w-20 px-2.5 py-2 text-right">{t.colActions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map(item => {
              const isSelected = item.id === selectedId;
              const isInFlight =
                item.status === 'queued' ||
                item.status === 'uploading' ||
                item.status === 'downloading';
              const targetRevealPath = item.outputPath ?? item.path;
              const extText = item.extension.replace(/^\./, '').toUpperCase();

              return (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  className={cn(
                    'cursor-pointer transition-colors',
                    isSelected ? 'bg-brand-soft' : 'hover:bg-surface-subtle',
                  )}
                >
                  <td className="max-w-[260px] px-3 py-2 align-middle">
                    <div className="truncate font-medium text-fg">
                      {fileNameFromPath(item.relativePath)}
                    </div>
                    <div className="truncate text-[11.5px] text-fg-muted">{item.relativePath}</div>
                    {item.error && (
                      <div className="mt-0.5 truncate text-[11px] text-err" title={item.error}>
                        {item.error}
                      </div>
                    )}
                  </td>

                  <td className="px-2.5 py-2 align-middle">
                    <span className="inline-flex min-w-10 items-center justify-center rounded bg-surface-muted px-1.5 py-0.5 text-[10.5px] font-medium text-fg-secondary">
                      {extText}
                    </span>
                  </td>

                  <td className="px-2.5 py-2 align-middle tabular-nums">
                    {item.status === 'compressed' && item.compressedSize != null ? (
                      <div>
                        <div className="text-[12px] text-fg">
                          {formatBytes(item.originalSize)} →{' '}
                          <span className="font-semibold">{formatBytes(item.compressedSize)}</span>
                        </div>
                        <div className="text-[11px] font-medium text-ok">
                          -{item.savedPercent?.toFixed(1) ?? '0.0'}% ({formatBytes(item.savedBytes)})
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="text-[12px] text-fg-secondary">
                          {formatBytes(item.originalSize)}
                        </div>
                        {isInFlight && (
                          <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className={cn(
                                'h-full rounded-full bg-info transition-all duration-300',
                                item.status === 'queued' && 'w-1/4',
                                item.status === 'uploading' && 'w-2/3 animate-pulse',
                                item.status === 'downloading' && 'w-11/12',
                              )}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="px-2.5 py-2 align-middle">
                    <Badge variant={statusVariant(item.status)}>
                      {isInFlight && <Loader2 className="h-3 w-3 animate-spin" />}
                      {formatStatusDisplay(messages, item.status, item.skipReason)}
                    </Badge>
                  </td>

                  <td
                    className="px-2.5 py-2 text-right align-middle"
                    onClick={e => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-0.5">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t.revealAria}
                            onClick={() => onReveal(targetRevealPath)}
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t.revealTooltip}</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t.removeAria}
                            disabled={isRunning}
                            onClick={() => onRemove(item.id)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t.removeTooltip}</TooltipContent>
                      </Tooltip>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
