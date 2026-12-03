import {
  FolderPlus,
  Globe,
  ImagePlus,
  Play,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Square,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Messages } from '@/i18n/messages';
import { cn } from '@/lib/utils';
import type { AppInfo, Language, OutputMode } from '@/types/tinypng';

interface ToolbarProps {
  appInfo: AppInfo | null;
  language: Language;
  messages: Messages;
  outputMode: OutputMode;
  outputDir: string;
  dryRun: boolean;
  isRunning: boolean;
  isScanning: boolean;
  hasSources: boolean;
  readyCount: number;
  failedCount: number;
  totalCount: number;
  onLanguageChange: (language: Language) => void;
  onAddFiles: () => void;
  onAddFolders: () => void;
  onOutputModeChange: (mode: OutputMode) => void;
  onRescan: () => void;
  onClear: () => void;
  onRetryFailed: () => void;
  onStartOrCancel: () => void;
}

export function Toolbar({
  appInfo,
  language,
  messages,
  outputMode,
  outputDir,
  dryRun,
  isRunning,
  isScanning,
  hasSources,
  readyCount,
  failedCount,
  totalCount,
  onLanguageChange,
  onAddFiles,
  onAddFolders,
  onOutputModeChange,
  onRescan,
  onClear,
  onRetryFailed,
  onStartOrCancel,
}: ToolbarProps) {
  const t = messages.toolbar;

  return (
    <header className="shrink-0 border-b border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-1.5 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-[12px] font-semibold text-white">
              T
            </span>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 font-semibold text-fg">
                <span>TinyPNG</span>
                {appInfo && (
                  <span className="text-[11px] font-normal text-fg-muted">v{appInfo.version}</span>
                )}
              </div>
            </div>
          </div>

          <Button onClick={onAddFiles} disabled={isRunning || isScanning}>
            <ImagePlus className="h-3.5 w-3.5" />
            {t.addImages}
          </Button>
          <Button onClick={onAddFolders} disabled={isRunning || isScanning}>
            <FolderPlus className="h-3.5 w-3.5" />
            {t.addFolders}
          </Button>

          <div
            className="inline-flex rounded-lg bg-surface-muted p-0.5"
            role="group"
            aria-label={t.outputModeAria}
          >
            <button
              type="button"
              disabled={isRunning}
              aria-pressed={outputMode === 'output-dir'}
              onClick={() => onOutputModeChange('output-dir')}
              className={cn(
                'h-6.5 rounded-md px-2.5 text-[12px] font-medium transition-all cursor-pointer disabled:opacity-50',
                outputMode === 'output-dir'
                  ? 'bg-surface text-fg shadow-xs'
                  : 'text-fg-secondary hover:text-fg',
              )}
            >
              {t.outputDirMode}
            </button>
            <button
              type="button"
              disabled={isRunning}
              aria-pressed={outputMode === 'overwrite'}
              onClick={() => onOutputModeChange('overwrite')}
              className={cn(
                'h-6.5 rounded-md px-2.5 text-[12px] font-medium transition-all cursor-pointer disabled:opacity-50',
                outputMode === 'overwrite'
                  ? 'bg-surface text-fg shadow-xs'
                  : 'text-fg-secondary hover:text-fg',
              )}
            >
              {t.overwriteMode}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            aria-label={t.languageAria}
            onClick={() => onLanguageChange(language === 'en' ? 'zh' : 'en')}
          >
            <Globe className="h-3.5 w-3.5" />
            {language === 'en' ? 'EN' : '中文'}
          </Button>
          {hasSources && (
            <Button variant="ghost" onClick={onRescan} disabled={isRunning || isScanning}>
              <RefreshCw className={cn('h-3.5 w-3.5', isScanning && 'animate-spin')} />
              {t.rescan}
            </Button>
          )}
          {totalCount > 0 && (
            <Button variant="ghost" onClick={onClear} disabled={isRunning}>
              <Trash2 className="h-3.5 w-3.5" />
              {t.clear}
            </Button>
          )}
          {failedCount > 0 && (
            <Button onClick={onRetryFailed} disabled={isRunning}>
              <RotateCw className="h-3.5 w-3.5" />
              {t.retryFailed(failedCount)}
            </Button>
          )}
          <Button
            variant={isRunning ? 'destructive' : 'primary'}
            onClick={onStartOrCancel}
            disabled={!isRunning && (isScanning || readyCount === 0)}
          >
            {isRunning ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                {t.cancelBatch}
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                {dryRun ? t.dryRunPreview : t.startCompress(readyCount)}
              </>
            )}
          </Button>
        </div>
      </div>

      {outputMode === 'overwrite' ? (
        <div className="flex items-center justify-between gap-2 border-t border-border bg-warn-soft px-3.5 py-1.5 text-[12px] text-warn">
          <span className="flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            {t.overwriteWarning}
          </span>
          <Button size="sm" onClick={() => onOutputModeChange('output-dir')} disabled={isRunning}>
            {t.switchToOutputDir}
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-subtle px-3.5 py-1 text-[11.5px] text-fg-muted">
          <span className="truncate">
            {outputDir ? t.safeExportWithDir(outputDir) : t.safeExportUnset}
          </span>
          {dryRun && <span className="font-medium text-info">{t.dryRunBadge}</span>}
        </div>
      )}
    </header>
  );
}
