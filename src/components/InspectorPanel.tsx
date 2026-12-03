import { Eye, SlidersHorizontal } from 'lucide-react';
import { ComparePreview } from '@/components/ComparePreview';
import { SettingsForm } from '@/components/SettingsForm';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Messages } from '@/i18n/messages';
import type { CompressionSettings, ImageTaskItem } from '@/types/tinypng';

interface InspectorPanelProps {
  messages: Messages;
  activeTab: 'preview' | 'settings';
  onTabChange: (tab: 'preview' | 'settings') => void;
  selectedItem: ImageTaskItem | null;
  settings: CompressionSettings;
  isRunning: boolean;
  hasSources: boolean;
  onSettingsChange: (next: CompressionSettings) => void;
  onPickOutputDir: () => void;
  onRescan: () => void;
  onReveal: (filePath: string) => void;
}

export function InspectorPanel({
  messages,
  activeTab,
  onTabChange,
  selectedItem,
  settings,
  isRunning,
  hasSources,
  onSettingsChange,
  onPickOutputDir,
  onRescan,
  onReveal,
}: InspectorPanelProps) {
  const t = messages.inspector;

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-surface">
      <Tabs
        value={activeTab}
        onValueChange={val => onTabChange(val as 'preview' | 'settings')}
        className="flex h-full flex-col"
      >
        <TabsList aria-label={t.aria}>
          <TabsTrigger value="preview">
            <Eye className="h-3.5 w-3.5" />
            {t.tabCompare}
          </TabsTrigger>
          <TabsTrigger value="settings">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {t.tabSettings}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="preview">
          <ComparePreview messages={messages} item={selectedItem} onReveal={onReveal} />
        </TabsContent>

        <TabsContent value="settings">
          <SettingsForm
            messages={messages}
            settings={settings}
            disabled={isRunning}
            hasSources={hasSources}
            onChange={onSettingsChange}
            onPickOutputDir={onPickOutputDir}
            onRescan={onRescan}
          />
        </TabsContent>
      </Tabs>
    </aside>
  );
}
