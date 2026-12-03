import { FolderPlus, ImagePlus, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Messages } from '@/i18n/messages';
import { cn } from '@/lib/utils';

interface DropStripProps {
  messages: Messages;
  compact: boolean;
  isDragging: boolean;
  isScanning: boolean;
  disabled: boolean;
  onAddFiles: () => void;
  onAddFolders: () => void;
}

export function DropStrip({
  messages,
  compact,
  isDragging,
  isScanning,
  disabled,
  onAddFiles,
  onAddFolders,
}: DropStripProps) {
  const t = messages.dropStrip;

  if (compact) {
    return (
      <div
        className={cn(
          'mx-3.5 mt-3 mb-2 flex items-center justify-between gap-3 rounded-lg border border-dashed px-3.5 py-2 transition-colors',
          isDragging
            ? 'border-brand bg-brand-soft'
            : 'border-border-strong bg-surface hover:border-brand/70',
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
            <UploadCloud className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[12.5px] font-medium text-fg">
              {isScanning ? t.scanningCompact : isDragging ? t.draggingCompact : t.idleCompact}
            </div>
            <div className="truncate text-[11.5px] text-fg-muted">{t.subCompact}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div
        className={cn(
          'flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border-2 border-dashed px-8 py-12 text-center transition-colors',
          isDragging ? 'border-brand bg-brand-soft' : 'border-border-strong bg-surface',
        )}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand">
          <UploadCloud className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-fg">
            {isScanning ? t.scanningHero : isDragging ? t.draggingHero : t.idleHero}
          </h2>
          <p className="mt-1 text-[12.5px] text-fg-muted">{t.subHero}</p>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Button onClick={onAddFiles} disabled={disabled}>
            <ImagePlus className="h-3.5 w-3.5" />
            {messages.toolbar.addImages}
          </Button>
          <Button variant="primary" onClick={onAddFolders} disabled={disabled}>
            <FolderPlus className="h-3.5 w-3.5" />
            {messages.toolbar.addFolders}
          </Button>
        </div>
      </div>
    </div>
  );
}
