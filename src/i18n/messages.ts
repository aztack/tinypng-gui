import type { ImageItemStatus, Language, SkipReason } from '@/types/tinypng';

export interface Messages {
  toolbar: {
    addImages: string;
    addFolders: string;
    outputModeAria: string;
    outputDirMode: string;
    overwriteMode: string;
    rescan: string;
    clear: string;
    retryFailed: (count: number) => string;
    cancelBatch: string;
    dryRunPreview: string;
    startCompress: (readyCount: number) => string;
    languageAria: string;
    overwriteWarning: string;
    switchToOutputDir: string;
    safeExportWithDir: (dir: string) => string;
    safeExportUnset: string;
    dryRunBadge: string;
  };
  dropStrip: {
    scanningCompact: string;
    draggingCompact: string;
    idleCompact: string;
    subCompact: string;
    scanningHero: string;
    draggingHero: string;
    idleHero: string;
    subHero: string;
  };
  queue: {
    colFile: string;
    colFormat: string;
    colSize: string;
    colStatus: string;
    colActions: string;
    revealAria: string;
    revealTooltip: string;
    removeAria: string;
    removeTooltip: string;
  };
  inspector: {
    aria: string;
    tabCompare: string;
    tabSettings: string;
  };
  compare: {
    emptyHint: string;
    altCompressed: string;
    altOriginal: string;
    tagOriginal: string;
    tagCompressed: string;
    tagOverwritten: string;
    tagOriginalPreview: string;
    sliderAria: string;
    sliderLeft: string;
    sliderRight: string;
    metaFile: string;
    metaStatus: string;
    metaOriginalSize: string;
    metaCompressedSize: string;
    metaSaved: string;
    metaOutputPath: string;
    revealOutput: string;
    revealOriginal: string;
  };
  settings: {
    language: string;
    languageEn: string;
    languageZh: string;
    outputDir: string;
    outputDirPlaceholder: string;
    browseOutputDirAria: string;
    concurrency: string;
    minCompressRate: string;
    minCompressSize: string;
    minCompressSizePlaceholder: string;
    minCompressSizeError: string;
    retries: string;
    timeout: string;
    cacheFile: string;
    includeGlob: string;
    includePlaceholder: string;
    excludeGlob: string;
    excludePlaceholder: string;
    useGitIgnore: string;
    useCache: string;
    dryRun: string;
    rescanWithRules: string;
  };
  statusBar: {
    empty: string;
    summary: (counts: {
      total: number;
      compressed: number;
      pending: number;
      skipped: number;
      failed: number;
    }) => {
      totalLabel: string;
      compressedLabel: string;
      pendingLabel: string;
      skippedLabel: string;
      failedLabel: string;
    };
    totalSavedPrefix: string;
  };
  notices: {
    scanComplete: (total: number, ready: number, skipped: number) => string;
    dryRunRunning: string;
    compressRunning: string;
    batchCancelled: (compressed: number, cancelled: number) => string;
    batchDone: (compressed: number, skipped: number, failed: number) => string;
    cancelling: string;
    missingOutputDir: string;
  };
  skipReasons: Record<SkipReason, string>;
  statuses: {
    ready: string;
    queued: string;
    uploading: string;
    downloading: string;
    compressed: string;
    skippedPrefix: string;
    skippedFallback: string;
    failed: string;
    cancelled: string;
  };
}

export const MESSAGES: Record<Language, Messages> = {
  en: {
    toolbar: {
      addImages: 'Add Images',
      addFolders: 'Add Folder',
      outputModeAria: 'Output mode',
      outputDirMode: 'Output Folder',
      overwriteMode: 'Overwrite',
      rescan: 'Rescan',
      clear: 'Clear',
      retryFailed: count => `Retry Failed (${count})`,
      cancelBatch: 'Cancel',
      dryRunPreview: 'Dry-run Preview',
      startCompress: readyCount => `Compress${readyCount > 0 ? ` (${readyCount})` : ''}`,
      languageAria: 'Switch language',
      overwriteWarning:
        'Overwrite mode is active: source images will be atomically replaced when savings exceed the minimum rate.',
      switchToOutputDir: 'Switch to Output Folder',
      safeExportWithDir: dir => `Safe export: writing to ${dir}`,
      safeExportUnset: 'Safe export: no output folder selected yet (pick one in Settings or on Compress)',
      dryRunBadge: 'Dry-run enabled (no uploads)',
    },
    dropStrip: {
      scanningCompact: 'Scanning images and filter rules...',
      draggingCompact: 'Release to add images or folders to the queue',
      idleCompact: 'Drop more images or folders anywhere in the window',
      subCompact: 'AVIF / WebP / PNG / JPEG · Auto deduplication, .gitignore & MD5 cache',
      scanningHero: 'Scanning files...',
      draggingHero: 'Drop to scan images',
      idleHero: 'Drop images or project folders here',
      subHero: 'Supports AVIF, WebP, PNG, and JPEG. Scanning runs locally without uploading.',
    },
    queue: {
      colFile: 'File',
      colFormat: 'Format',
      colSize: 'Size',
      colStatus: 'Status',
      colActions: 'Actions',
      revealAria: 'Reveal in file manager',
      revealTooltip: 'Reveal in folder',
      removeAria: 'Remove item',
      removeTooltip: 'Remove',
    },
    inspector: {
      aria: 'Inspector',
      tabCompare: 'Compare',
      tabSettings: 'Settings',
    },
    compare: {
      emptyHint: 'Select any image in the queue to inspect preview and details',
      altCompressed: 'Compressed image',
      altOriginal: 'Original image',
      tagOriginal: 'Original',
      tagCompressed: 'TinyPNG',
      tagOverwritten: 'Overwritten output',
      tagOriginalPreview: 'Original preview',
      sliderAria: 'Before and after comparison slider',
      sliderLeft: 'Original',
      sliderRight: 'Compressed',
      metaFile: 'File',
      metaStatus: 'Status',
      metaOriginalSize: 'Original size',
      metaCompressedSize: 'Compressed size',
      metaSaved: 'Saved',
      metaOutputPath: 'Output path',
      revealOutput: 'Reveal output in folder',
      revealOriginal: 'Reveal original in folder',
    },
    settings: {
      language: 'Language',
      languageEn: 'English',
      languageZh: '简体中文',
      outputDir: 'Output directory',
      outputDirPlaceholder: 'Select destination folder for compressed images',
      browseOutputDirAria: 'Browse output directory',
      concurrency: 'Concurrency (1-32)',
      minCompressRate: 'Min savings (%)',
      minCompressSize: 'Min size (b/kb/mb)',
      minCompressSizePlaceholder: 'e.g. 10kb',
      minCompressSizeError: 'Use values like 0, 10kb, or 1.5mb',
      retries: 'Retries',
      timeout: 'Timeout (ms)',
      cacheFile: 'Cache file',
      includeGlob: 'Include Glob (newline or comma separated)',
      includePlaceholder: 'e.g. icons/**/*.png',
      excludeGlob: 'Exclude Glob (newline or comma separated)',
      excludePlaceholder: 'e.g. **/*.backup.*',
      useGitIgnore: 'Respect .gitignore rules',
      useCache: 'Enable MD5 cache',
      dryRun: 'Dry-run mode (preview only, no upload)',
      rescanWithRules: 'Rescan with current rules',
    },
    statusBar: {
      empty: 'Queue is empty · Drop images or folders to start',
      summary: () => ({
        totalLabel: 'files',
        compressedLabel: 'compressed',
        pendingLabel: 'pending',
        skippedLabel: 'skipped',
        failedLabel: 'failed',
      }),
      totalSavedPrefix: 'Total saved',
    },
    notices: {
      scanComplete: (total, ready, skipped) =>
        `Scan complete: ${total} total (${ready} ready, ${skipped} skipped)`,
      dryRunRunning: 'Running dry-run preview...',
      compressRunning: 'Compressing images...',
      batchCancelled: (compressed, cancelled) =>
        `Batch cancelled (${compressed} compressed, ${cancelled} cancelled)`,
      batchDone: (compressed, skipped, failed) =>
        `Batch complete: ${compressed} compressed, ${skipped} skipped, ${failed} failed`,
      cancelling: 'Cancelling active batch...',
      missingOutputDir: 'Select an output folder first, or switch to Overwrite mode.',
    },
    skipReasons: {
      cached: 'Cached (MD5)',
      'below-min-size': 'Below min size',
      excluded: 'Excluded',
      gitignored: '.gitignore',
      'below-min-rate': 'Below min rate',
      'dry-run': 'Dry-run',
    },
    statuses: {
      ready: 'Ready',
      queued: 'Queued',
      uploading: 'Uploading',
      downloading: 'Downloading',
      compressed: 'Compressed',
      skippedPrefix: 'Skipped · ',
      skippedFallback: 'Skipped',
      failed: 'Failed',
      cancelled: 'Cancelled',
    },
  },
  zh: {
    toolbar: {
      addImages: '选择图片',
      addFolders: '选择文件夹',
      outputModeAria: '输出模式',
      outputDirMode: '导出目录',
      overwriteMode: '覆盖原图',
      rescan: '重新扫描',
      clear: '清空',
      retryFailed: count => `重试失败 (${count})`,
      cancelBatch: '取消任务',
      dryRunPreview: 'Dry-run 预览',
      startCompress: readyCount => `开始压缩${readyCount > 0 ? ` (${readyCount})` : ''}`,
      languageAria: '切换语言',
      overwriteWarning: '当前为「覆盖原图」模式：压缩满足最小压缩率后将直接原子替换原文件。',
      switchToOutputDir: '切回导出目录',
      safeExportWithDir: dir => `安全导出模式：输出至 ${dir}`,
      safeExportUnset: '安全导出模式：未选择导出目录（点击开始压缩或右侧配置选择）',
      dryRunBadge: 'Dry-run 已开启（不上传）',
    },
    dropStrip: {
      scanningCompact: '正在扫描图片与过滤规则...',
      draggingCompact: '松开鼠标立即加入扫描队列',
      idleCompact: '继续拖拽图片或文件夹到窗口任意位置添加',
      subCompact: '支持 AVIF / WebP / PNG / JPEG · 自动去重、遵循 .gitignore 与 MD5 缓存',
      scanningHero: '正在扫描文件...',
      draggingHero: '松开即可扫描图片',
      idleHero: '拖拽图片或项目文件夹到此处',
      subHero: '支持 AVIF、WebP、PNG、JPEG；扫描阶段仅在本地预览匹配和跳过原因，不触发上传。',
    },
    queue: {
      colFile: '文件',
      colFormat: '格式',
      colSize: '体积变化',
      colStatus: '状态',
      colActions: '操作',
      revealAria: '在文件管理器中显示',
      revealTooltip: '定位文件',
      removeAria: '移除该项',
      removeTooltip: '移除',
    },
    inspector: {
      aria: '右侧检查器',
      tabCompare: '前后对比',
      tabSettings: '压缩配置',
    },
    compare: {
      emptyHint: '点击左侧队列中的任意图片查看预览与详情',
      altCompressed: '压缩后图片',
      altOriginal: '原始图片',
      tagOriginal: '原图',
      tagCompressed: 'TinyPNG',
      tagOverwritten: '已覆盖压缩图',
      tagOriginalPreview: '原图预览',
      sliderAria: '前后对比滑块',
      sliderLeft: '原图',
      sliderRight: '压缩后',
      metaFile: '文件名',
      metaStatus: '状态',
      metaOriginalSize: '原图体积',
      metaCompressedSize: '压缩体积',
      metaSaved: '节省空间',
      metaOutputPath: '输出位置',
      revealOutput: '在文件管理器中查看输出文件',
      revealOriginal: '在文件管理器中查看原文件',
    },
    settings: {
      language: '界面语言',
      languageEn: 'English',
      languageZh: '简体中文',
      outputDir: '导出目录',
      outputDirPlaceholder: '选择压缩结果输出目录',
      browseOutputDirAria: '浏览导出目录',
      concurrency: '并发数 (1-32)',
      minCompressRate: '最小压缩率 (%)',
      minCompressSize: '最小体积 (b/kb/mb)',
      minCompressSizePlaceholder: '例如 10kb',
      minCompressSizeError: '支持格式如 0、10kb、1.5mb',
      retries: '失败重试次数',
      timeout: '超时 (ms)',
      cacheFile: '缓存文件名',
      includeGlob: 'Include Glob（换行或逗号分隔）',
      includePlaceholder: '例如 icons/**/*.png',
      excludeGlob: 'Exclude Glob（换行或逗号分隔）',
      excludePlaceholder: '例如 **/*.backup.*',
      useGitIgnore: '遵循 .gitignore 规则',
      useCache: '启用 MD5 缓存跳过重复压缩',
      dryRun: 'Dry-run 模式（仅预览不上传）',
      rescanWithRules: '按当前规则重新扫描',
    },
    statusBar: {
      empty: '队列为空 · 等待拖入图片或文件夹',
      summary: () => ({
        totalLabel: '张',
        compressedLabel: '已压缩',
        pendingLabel: '待处理',
        skippedLabel: '跳过',
        failedLabel: '失败',
      }),
      totalSavedPrefix: '累计节省',
    },
    notices: {
      scanComplete: (total, ready, skipped) =>
        `扫描完成：共 ${total} 张（待压缩 ${ready}，跳过 ${skipped}）`,
      dryRunRunning: '正在执行 Dry-run 预览...',
      compressRunning: '正在并发压缩...',
      batchCancelled: (compressed, cancelled) =>
        `任务已取消（已压缩 ${compressed}，取消 ${cancelled}）`,
      batchDone: (compressed, skipped, failed) =>
        `批次完成：已压缩 ${compressed}，跳过 ${skipped}，失败 ${failed}`,
      cancelling: '正在中止当前批次...',
      missingOutputDir: '请先选择导出目录，或切换为「覆盖原图」模式。',
    },
    skipReasons: {
      cached: '缓存命中 (MD5)',
      'below-min-size': '体积过小',
      excluded: '规则排除',
      gitignored: '.gitignore 忽略',
      'below-min-rate': '低于最小压缩率',
      'dry-run': 'Dry-run 预览',
    },
    statuses: {
      ready: '待压缩',
      queued: '排队中',
      uploading: '上传中',
      downloading: '下载中',
      compressed: '已压缩',
      skippedPrefix: '跳过 · ',
      skippedFallback: '已跳过',
      failed: '失败',
      cancelled: '已取消',
    },
  },
};

export function getMessages(language: Language): Messages {
  return MESSAGES[language] ?? MESSAGES.en;
}

export function formatStatusDisplay(
  messages: Messages,
  status: ImageItemStatus,
  skipReason?: SkipReason,
): string {
  switch (status) {
    case 'ready':
      return messages.statuses.ready;
    case 'queued':
      return messages.statuses.queued;
    case 'uploading':
      return messages.statuses.uploading;
    case 'downloading':
      return messages.statuses.downloading;
    case 'compressed':
      return messages.statuses.compressed;
    case 'skipped':
      return skipReason
        ? `${messages.statuses.skippedPrefix}${messages.skipReasons[skipReason]}`
        : messages.statuses.skippedFallback;
    case 'failed':
      return messages.statuses.failed;
    case 'cancelled':
      return messages.statuses.cancelled;
  }
}
