import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DropStrip } from '@/components/DropStrip';
import { InspectorPanel } from '@/components/InspectorPanel';
import { QueueTable } from '@/components/QueueTable';
import { StatusBar } from '@/components/StatusBar';
import { Toolbar } from '@/components/Toolbar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { getMessages } from '@/i18n/messages';
import {
  cancelCompression,
  getAppInfo,
  loadSettings,
  onCompressProgress,
  onNativeFileDrop,
  pickFolders,
  pickImageFiles,
  pickOutputDir,
  revealInFolder,
  saveSettings,
  scanSources,
  startCompression,
} from '@/lib/tauri';
import {
  DEFAULT_SETTINGS,
  type AppInfo,
  type CompressionSettings,
  type ImageTaskItem,
  type Language,
  type OutputMode,
} from '@/types/tinypng';

export function App() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [settings, setSettings] = useState<CompressionSettings>(DEFAULT_SETTINGS);
  const [sourcePaths, setSourcePaths] = useState<string[]>([]);
  const [items, setItems] = useState<ImageTaskItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'preview' | 'settings'>('preview');
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [runningBatchId, setRunningBatchId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const messages = useMemo(() => getMessages(settings.language), [settings.language]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sourcePathsRef = useRef(sourcePaths);
  sourcePathsRef.current = sourcePaths;
  const runningRef = useRef(runningBatchId);
  runningRef.current = runningBatchId;

  useEffect(() => {
    document.documentElement.lang = settings.language === 'zh' ? 'zh-CN' : 'en';
  }, [settings.language]);

  const runScan = useCallback(async (paths: string[], activeSettings: CompressionSettings) => {
    if (paths.length === 0) {
      setItems([]);
      setSelectedId(null);
      return;
    }

    const activeMessages = getMessages(activeSettings.language);
    setIsScanning(true);
    setError(null);
    try {
      const result = await scanSources(paths, activeSettings);
      setItems(result.items);
      setSelectedId(prev =>
        prev && result.items.some(i => i.id === prev) ? prev : (result.items[0]?.id ?? null),
      );
      setNotice(
        activeMessages.notices.scanComplete(
          result.counts.total,
          result.counts.ready,
          result.counts.skipped,
        ),
      );
    } catch (err) {
      setError(String(err));
    } finally {
      setIsScanning(false);
    }
  }, []);

  const appendAndScan = useCallback(
    async (incoming: string[]) => {
      if (incoming.length === 0 || runningRef.current) return;
      const merged = [...new Set([...sourcePathsRef.current, ...incoming])];
      setSourcePaths(merged);
      await runScan(merged, settingsRef.current);
    },
    [runScan],
  );

  useEffect(() => {
    let disposed = false;

    void Promise.all([getAppInfo(), loadSettings()])
      .then(([info, loaded]) => {
        if (disposed) return;
        setAppInfo(info);
        setSettings(loaded);
      })
      .catch(err => {
        if (!disposed) setError(String(err));
      });

    const unlistenProgress = onCompressProgress(event => {
      setItems(prev => prev.map(item => (item.id === event.item.id ? event.item : item)));
    });

    const unlistenDrop = onNativeFileDrop({
      onOver: () => setIsDragging(true),
      onLeave: () => setIsDragging(false),
      onDrop: paths => {
        void appendAndScan(paths);
      },
    });

    return () => {
      disposed = true;
      void unlistenProgress.then(fn => fn());
      void unlistenDrop.then(fn => fn());
    };
  }, [appendAndScan]);

  const persistSettings = useCallback((next: CompressionSettings) => {
    setSettings(next);
    setError(null);
    void saveSettings(next).catch(err => setError(String(err)));
  }, []);

  const handleLanguageChange = (language: Language) => {
    persistSettings({ ...settings, language });
  };

  const handleOutputModeChange = (mode: OutputMode) => {
    persistSettings({ ...settings, outputMode: mode });
  };

  const handlePickOutputDir = async () => {
    const dir = await pickOutputDir();
    if (dir) {
      persistSettings({ ...settings, outputDir: dir });
    }
  };

  const handleAddFiles = async () => {
    const picked = await pickImageFiles();
    await appendAndScan(picked);
  };

  const handleAddFolders = async () => {
    const picked = await pickFolders();
    await appendAndScan(picked);
  };

  const executeBatch = async (targets: ImageTaskItem[], effectiveSettings: CompressionSettings) => {
    if (targets.length === 0) return;

    const activeMessages = getMessages(effectiveSettings.language);
    const batchId = crypto.randomUUID();
    setRunningBatchId(batchId);
    setError(null);
    setNotice(
      effectiveSettings.dryRun
        ? activeMessages.notices.dryRunRunning
        : activeMessages.notices.compressRunning,
    );

    try {
      const summary = await startCompression({
        batchId,
        items: targets,
        settings: effectiveSettings,
      });

      const byId = new Map(summary.items.map(i => [i.id, i]));
      setItems(prev => prev.map(item => byId.get(item.id) ?? item));
      setNotice(
        summary.cancelled
          ? activeMessages.notices.batchCancelled(summary.compressed, summary.cancelledCount)
          : activeMessages.notices.batchDone(summary.compressed, summary.skipped, summary.failed),
      );
    } catch (err) {
      setError(String(err));
    } finally {
      setRunningBatchId(null);
    }
  };

  const handleStartOrCancel = async () => {
    if (runningBatchId) {
      await cancelCompression(runningBatchId);
      setNotice(messages.notices.cancelling);
      return;
    }

    let effectiveSettings = settings;
    if (
      effectiveSettings.outputMode === 'output-dir' &&
      !effectiveSettings.dryRun &&
      effectiveSettings.outputDir.trim() === ''
    ) {
      const pickedDir = await pickOutputDir();
      if (!pickedDir) {
        setInspectorTab('settings');
        setError(messages.notices.missingOutputDir);
        return;
      }
      effectiveSettings = { ...effectiveSettings, outputDir: pickedDir };
      persistSettings(effectiveSettings);
    }

    const targets = items.filter(i => i.status === 'ready' || i.status === 'cancelled');
    await executeBatch(targets, effectiveSettings);
  };

  const handleRetryFailed = async () => {
    if (runningBatchId) return;
    const failedTargets = items.filter(i => i.status === 'failed');
    await executeBatch(failedTargets, settings);
  };

  const handleRemoveItem = (id: string) => {
    if (runningBatchId) return;
    setItems(prev => {
      const next = prev.filter(item => item.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleClear = () => {
    if (runningBatchId) return;
    setSourcePaths([]);
    setItems([]);
    setSelectedId(null);
    setNotice(null);
    setError(null);
  };

  const handleReveal = (filePath: string) => {
    void revealInFolder(filePath).catch(err => setError(String(err)));
  };

  const selectedItem = useMemo(
    () => items.find(i => i.id === selectedId) ?? null,
    [items, selectedId],
  );
  const readyCount = useMemo(
    () => items.filter(i => i.status === 'ready' || i.status === 'cancelled').length,
    [items],
  );
  const failedCount = useMemo(
    () => items.filter(i => i.status === 'failed').length,
    [items],
  );

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen flex-col overflow-hidden bg-bg text-fg">
        <Toolbar
          appInfo={appInfo}
          language={settings.language}
          messages={messages}
          outputMode={settings.outputMode}
          outputDir={settings.outputDir}
          dryRun={settings.dryRun}
          isRunning={Boolean(runningBatchId)}
          isScanning={isScanning}
          hasSources={sourcePaths.length > 0}
          readyCount={readyCount}
          failedCount={failedCount}
          totalCount={items.length}
          onLanguageChange={handleLanguageChange}
          onAddFiles={() => void handleAddFiles()}
          onAddFolders={() => void handleAddFolders()}
          onOutputModeChange={handleOutputModeChange}
          onRescan={() => void runScan(sourcePaths, settings)}
          onClear={handleClear}
          onRetryFailed={() => void handleRetryFailed()}
          onStartOrCancel={() => void handleStartOrCancel()}
        />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <DropStrip
              messages={messages}
              compact={items.length > 0}
              isDragging={isDragging}
              isScanning={isScanning}
              disabled={Boolean(runningBatchId) || isScanning}
              onAddFiles={() => void handleAddFiles()}
              onAddFolders={() => void handleAddFolders()}
            />
            {items.length > 0 && (
              <QueueTable
                messages={messages}
                items={items}
                selectedId={selectedId}
                isRunning={Boolean(runningBatchId)}
                onSelect={id => {
                  setSelectedId(id);
                  setInspectorTab('preview');
                }}
                onReveal={handleReveal}
                onRemove={handleRemoveItem}
              />
            )}
          </main>

          <InspectorPanel
            messages={messages}
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            selectedItem={selectedItem}
            settings={settings}
            isRunning={Boolean(runningBatchId)}
            hasSources={sourcePaths.length > 0}
            onSettingsChange={persistSettings}
            onPickOutputDir={() => void handlePickOutputDir()}
            onRescan={() => void runScan(sourcePaths, settings)}
            onReveal={handleReveal}
          />
        </div>

        <StatusBar messages={messages} items={items} notice={notice} error={error} />
      </div>
    </TooltipProvider>
  );
}
