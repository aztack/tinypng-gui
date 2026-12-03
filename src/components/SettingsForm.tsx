import { FolderOpen, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import type { Messages } from '@/i18n/messages';
import { formatSizeInput, parsePatternList, parseSizeInputLocal } from '@/lib/utils';
import type { CompressionSettings, Language } from '@/types/tinypng';

interface SettingsFormProps {
  messages: Messages;
  settings: CompressionSettings;
  disabled: boolean;
  hasSources: boolean;
  onChange: (next: CompressionSettings) => void;
  onPickOutputDir: () => void;
  onRescan: () => void;
}

export function SettingsForm({
  messages,
  settings,
  disabled,
  hasSources,
  onChange,
  onPickOutputDir,
  onRescan,
}: SettingsFormProps) {
  const t = messages.settings;
  const [minSizeText, setMinSizeText] = useState(() => formatSizeInput(settings.minCompressSize));
  const [minSizeError, setMinSizeError] = useState<string | null>(null);
  const [includeText, setIncludeText] = useState(() => settings.includePatterns.join('\n'));
  const [excludeText, setExcludeText] = useState(() => settings.excludePatterns.join('\n'));

  useEffect(() => {
    setMinSizeText(formatSizeInput(settings.minCompressSize));
    setIncludeText(settings.includePatterns.join('\n'));
    setExcludeText(settings.excludePatterns.join('\n'));
  }, [settings.minCompressSize, settings.includePatterns, settings.excludePatterns]);

  const update = (patch: Partial<CompressionSettings>) => {
    onChange({ ...settings, ...patch });
  };

  const commitMinSize = (raw: string) => {
    const parsed = parseSizeInputLocal(raw);
    if (parsed == null) {
      setMinSizeError(t.minCompressSizeError);
      return;
    }
    setMinSizeError(null);
    update({ minCompressSize: parsed });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-lang">
          {t.language}
        </label>
        <select
          id="setting-lang"
          value={settings.language}
          onChange={e => update({ language: e.target.value as Language })}
          className="h-7 w-full rounded-md border border-border bg-surface-subtle px-2 text-[12px] text-fg transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
        >
          <option value="en">{t.languageEn}</option>
          <option value="zh">{t.languageZh}</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-outdir">
          {t.outputDir}
        </label>
        <div className="flex gap-1.5">
          <Input
            id="setting-outdir"
            value={settings.outputDir}
            disabled={disabled || settings.outputMode === 'overwrite'}
            placeholder={t.outputDirPlaceholder}
            onChange={e => update({ outputDir: e.target.value })}
          />
          <Button
            size="icon"
            disabled={disabled || settings.outputMode === 'overwrite'}
            onClick={onPickOutputDir}
            aria-label={t.browseOutputDirAria}
          >
            <FolderOpen className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-conc">
            {t.concurrency}
          </label>
          <Input
            id="setting-conc"
            type="number"
            min={1}
            max={32}
            disabled={disabled}
            value={settings.concurrents}
            onChange={e => {
              const num = Number(e.target.value);
              if (Number.isInteger(num) && num >= 1 && num <= 32) {
                update({ concurrents: num });
              }
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-minrate">
            {t.minCompressRate}
          </label>
          <Input
            id="setting-minrate"
            type="number"
            min={0}
            max={100}
            step={1}
            disabled={disabled}
            value={settings.minCompressRate}
            onChange={e => {
              const num = Number(e.target.value);
              if (Number.isFinite(num) && num >= 0 && num <= 100) {
                update({ minCompressRate: num });
              }
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-minsize">
            {t.minCompressSize}
          </label>
          <Input
            id="setting-minsize"
            value={minSizeText}
            disabled={disabled}
            placeholder={t.minCompressSizePlaceholder}
            onChange={e => setMinSizeText(e.target.value)}
            onBlur={() => commitMinSize(minSizeText)}
          />
          {minSizeError && <span className="text-[11px] text-err">{minSizeError}</span>}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-retries">
            {t.retries}
          </label>
          <Input
            id="setting-retries"
            type="number"
            min={0}
            max={10}
            disabled={disabled}
            value={settings.retries}
            onChange={e => {
              const num = Number(e.target.value);
              if (Number.isInteger(num) && num >= 0 && num <= 10) {
                update({ retries: num });
              }
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-timeout">
            {t.timeout}
          </label>
          <Input
            id="setting-timeout"
            type="number"
            min={1000}
            step={1000}
            disabled={disabled}
            value={settings.timeout}
            onChange={e => {
              const num = Number(e.target.value);
              if (Number.isInteger(num) && num >= 1000) {
                update({ timeout: num });
              }
            }}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-cachefile">
            {t.cacheFile}
          </label>
          <Input
            id="setting-cachefile"
            disabled={disabled || !settings.useCache}
            value={settings.cacheFile}
            onChange={e => update({ cacheFile: e.target.value })}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-include">
          {t.includeGlob}
        </label>
        <textarea
          id="setting-include"
          rows={2}
          disabled={disabled}
          value={includeText}
          placeholder={t.includePlaceholder}
          onChange={e => setIncludeText(e.target.value)}
          onBlur={() => update({ includePatterns: parsePatternList(includeText) })}
          className="w-full resize-none rounded-md border border-border bg-surface-subtle p-2 text-[12px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-50"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[11.5px] font-medium text-fg-secondary" htmlFor="setting-exclude">
          {t.excludeGlob}
        </label>
        <textarea
          id="setting-exclude"
          rows={2}
          disabled={disabled}
          value={excludeText}
          placeholder={t.excludePlaceholder}
          onChange={e => setExcludeText(e.target.value)}
          onBlur={() => update({ excludePatterns: parsePatternList(excludeText) })}
          className="w-full resize-none rounded-md border border-border bg-surface-subtle p-2 text-[12px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-50"
        />
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-2.5">
        <label className="flex items-center justify-between gap-2 text-[12px] text-fg">
          <span>{t.useGitIgnore}</span>
          <Switch
            checked={settings.useGitIgnore}
            disabled={disabled}
            onCheckedChange={checked => update({ useGitIgnore: checked })}
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-[12px] text-fg">
          <span>{t.useCache}</span>
          <Switch
            checked={settings.useCache}
            disabled={disabled}
            onCheckedChange={checked => update({ useCache: checked })}
          />
        </label>

        <label className="flex items-center justify-between gap-2 text-[12px] text-fg">
          <span>{t.dryRun}</span>
          <Switch
            checked={settings.dryRun}
            disabled={disabled}
            onCheckedChange={checked => update({ dryRun: checked })}
          />
        </label>
      </div>

      {hasSources && (
        <Button onClick={onRescan} disabled={disabled} className="mt-1 justify-center">
          <RefreshCw className="h-3.5 w-3.5" />
          {t.rescanWithRules}
        </Button>
      )}
    </div>
  );
}
