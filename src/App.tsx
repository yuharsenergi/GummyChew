import {
  Bold,
  CheckSquare,
  Code,
  Columns2,
  Download,
  Eye,
  FileCode2,
  FilePlus2,
  FileText,
  FolderOpen,
  Heading1,
  Heading2,
  Info,
  Italic,
  Keyboard,
  Link2,
  Moon,
  PanelLeft,
  PencilLine,
  Printer,
  Quote,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Settings,
  Share2,
  Smile,
  Sun,
  Table2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AboutModal} from './components/AboutModal';
import {ConfirmModal} from './components/ConfirmModal';
import {EmojiPicker} from './components/EmojiPicker';
import {ExportPdfModal} from './components/ExportPdfModal';
import {HistorySidebar} from './components/HistorySidebar';
import {MarkdownEditor, MarkdownEditorHandle} from './components/MarkdownEditor';
import {MarkdownPreview, MarkdownPreviewHandle} from './components/MarkdownPreview';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SettingsModal} from './components/SettingsModal';
import {ShareModal} from './components/ShareModal';
import {SharedPreviewPage} from './components/SharedPreviewPage';
import {ShortcutsModal} from './components/ShortcutsModal';
import {StatusBar} from './components/StatusBar';
import {ThemeCustomizer} from './components/ThemeCustomizer';
import {createInitialTabs} from './data/starterDocs';
import {DEFAULT_THEME_CONFIG, applyThemeToDocument} from './data/themes';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {
  AutoSaveConfig,
  CursorStats,
  HistoryEntry,
  MarkdownTab,
  PdfExportOptions,
  SplitDirection,
  ThemeConfig,
  ViewMode,
} from './types/workspace';
import {
  downloadMarkdownFile,
  downloadStandaloneHtml,
  downloadWorkspaceBackup,
  ensureMdExtension,
  readLocalTextFile,
} from './utils/fileOps';
import {downloadDocxFile, downloadOdtFile} from './utils/exporters';
import {renderMarkdownToSafeHtml} from './utils/markdown';
import {
  PlantUmlConfig,
  clearPlantUmlConfig,
  fetchRuntimePlantUmlDefaults,
  getDefaultPlantUmlConfig,
  hasSavedPlantUmlConfig,
  loadPlantUmlConfig,
  savePlantUmlConfig,
} from './utils/plantuml';
import {
  ShareRoute,
  clearShareRouteFromLocation,
  getShareRouteFromLocation,
  getStoredShareRef,
  saveStoredShareRef,
  updateShortShare,
} from './utils/shareLink';
import {
  DEFAULT_AUTO_SAVE_CONFIG,
  WorkspaceBackup,
  clearSessionAndCache,
  clearTabsAndHistoryOnly,
  countDocumentStats,
  createBackupObject,
  getHistoryFileKey,
  hasSavedSession,
  loadActiveTabId,
  loadAutoSaveConfig,
  loadHistory,
  loadSidebarOpen,
  loadSplitDirection,
  loadSplitRatio,
  loadTabs,
  loadThemeConfig,
  loadViewMode,
  saveActiveTabId,
  saveAutoSaveConfig,
  saveHistory,
  saveSidebarOpen,
  saveSplitDirection,
  saveSplitRatio,
  saveTabs,
  saveThemeConfig,
  saveViewMode,
} from './utils/storage';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_PDF_OPTIONS: PdfExportOptions = {
  paperSize: 'a4',
  orientation: 'portrait',
  colorScheme: 'light',
  includeHeader: true,
  margin: 'normal',
  scale: 100,
  fitToPage: true,
};

const PRINT_MARGIN_MM: Record<PdfExportOptions['margin'], string> = {
  compact: '8mm',
  normal: '14mm',
  wide: '22mm',
};

export default function App() {
  const isOnline = useOnlineStatus();

  const initialTabsRef = useRef<MarkdownTab[] | null>(null);
  if (initialTabsRef.current === null) {
    initialTabsRef.current = loadTabs();
  }
  const [tabs, setTabs] = useState<MarkdownTab[]>(() => initialTabsRef.current!);
  const [activeTabId, setActiveTabId] = useState<string>(() =>
    loadActiveTabId(initialTabsRef.current!)
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() => loadThemeConfig());
  const [autoSaveConfig, setAutoSaveConfig] = useState<AutoSaveConfig>(() => loadAutoSaveConfig());
  const [plantUmlConfig, setPlantUmlConfig] = useState<PlantUmlConfig>(() => loadPlantUmlConfig());
  const [viewMode, setViewMode] = useState<ViewMode>(() => loadViewMode());
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => loadSidebarOpen());
  const [splitRatio, setSplitRatio] = useState<number>(() => loadSplitRatio());
  const [splitDirection, setSplitDirection] = useState<SplitDirection>(() => loadSplitDirection());

  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingTabTitle, setEditingTabTitle] = useState<string>('');

  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showClearHistoryConfirm, setShowClearHistoryConfirm] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showClearTabsConfirm, setShowClearTabsConfirm] = useState(false);
  const [showClearCacheConfirm, setShowClearCacheConfirm] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareRoute, setShareRoute] = useState<ShareRoute>(() => getShareRouteFromLocation());
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [emojiAnchorRect, setEmojiAnchorRect] = useState<DOMRect | null>(null);
  const [pdfOptions, setPdfOptions] = useState<PdfExportOptions>(DEFAULT_PDF_OPTIONS);

  const [isDragOver, setIsDragOver] = useState(false);
  const [toast, setToast] = useState<{message: string; tone: 'ok' | 'warn'} | null>(null);
  const [cursor, setCursor] = useState<CursorStats>({
    line: 1,
    col: 1,
    selectionLength: 0,
    lineCount: 1,
    canUndo: false,
    canRedo: false,
  });

  const editorRef = useRef<MarkdownEditorHandle | null>(null);
  const previewRef = useRef<MarkdownPreviewHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const emojiButtonRef = useRef<HTMLButtonElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const isResizingRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const lastAutoSnapshotRef = useRef<string>('');
  const hadSessionRef = useRef<boolean>(hasSavedSession());

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  const activeStats = useMemo(
    () => countDocumentStats(activeTab?.content || ''),
    [activeTab?.content]
  );

  const printHtml = useMemo(
    () => renderMarkdownToSafeHtml(activeTab?.content || '', plantUmlConfig),
    [activeTab?.content, plantUmlConfig]
  );

  const showToast = useCallback((message: string, tone: 'ok' | 'warn' = 'ok') => {
    setToast({message, tone});
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const isShareMode = shareRoute !== null;

  // Welcome back toast when last local session is restored (only in editor mode)
  useEffect(() => {
    if (hadSessionRef.current && !isShareMode) {
      showToast('Last session restored from local browser cache.');
    }
  }, [showToast, isShareMode]);

  // Listen for hash/history navigation between share preview and editor
  useEffect(() => {
    const onRouteChange = () => setShareRoute(getShareRouteFromLocation());
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  // Apply theme CSS variables and .dark class (persist only in editor mode)
  useEffect(() => {
    applyThemeToDocument(themeConfig);
    if (!isShareMode) {
      saveThemeConfig(themeConfig);
    }
  }, [themeConfig, isShareMode]);

  // Persist PlantUML configuration (editor mode only)
  const plantUmlUserEditedRef = useRef<boolean>(hasSavedPlantUmlConfig());
  useEffect(() => {
    if (!isShareMode && plantUmlUserEditedRef.current) {
      savePlantUmlConfig(plantUmlConfig);
    }
  }, [plantUmlConfig, isShareMode]);

  // Pull runtime defaults from host markdock.config.ts / .env via /api/config when no local override exists
  useEffect(() => {
    if (isShareMode || plantUmlUserEditedRef.current) return;
    let cancelled = false;
    fetchRuntimePlantUmlDefaults().then((runtimeDefaults) => {
      if (!cancelled && runtimeDefaults && !plantUmlUserEditedRef.current) {
        setPlantUmlConfig(runtimeDefaults);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isShareMode]);

  // Persist auto-save preference
  useEffect(() => {
    if (!isShareMode) saveAutoSaveConfig(autoSaveConfig);
  }, [autoSaveConfig, isShareMode]);

  // Persist layout state (editor mode only)
  useEffect(() => {
    if (!isShareMode) saveViewMode(viewMode);
  }, [viewMode, isShareMode]);
  useEffect(() => {
    if (!isShareMode) saveSidebarOpen(sidebarOpen);
  }, [sidebarOpen, isShareMode]);
  useEffect(() => {
    if (!isShareMode) saveActiveTabId(activeTabId);
  }, [activeTabId, isShareMode]);
  useEffect(() => {
    if (!isShareMode) saveHistory(history);
  }, [history, isShareMode]);
  useEffect(() => {
    if (!isShareMode) saveSplitRatio(splitRatio);
  }, [splitRatio, isShareMode]);
  useEffect(() => {
    if (!isShareMode) saveSplitDirection(splitDirection);
  }, [splitDirection, isShareMode]);

  // Gentle debounced draft persistence to localStorage (editor mode only)
  useEffect(() => {
    if (isShareMode) return;
    const timer = window.setTimeout(() => {
      saveTabs(tabs);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [tabs, isShareMode]);

  // Save immediately before closing/refreshing tab (editor mode only)
  useEffect(() => {
    if (isShareMode) return;
    const onBeforeUnload = () => {
      saveTabs(tabs);
      saveActiveTabId(activeTabId);
      saveHistory(history);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [tabs, activeTabId, history, isShareMode]);

  // Record or update a single deduplicated history entry per file
  const pushHistoryEntry = useCallback(
    (tab: MarkdownTab, reason: HistoryEntry['reason']) => {
      const stats = countDocumentStats(tab.content);
      const fileKey = getHistoryFileKey(tab);
      setHistory((prev) => {
        const existing = prev.find((item) => getHistoryFileKey(item) === fileKey);
        const entry: HistoryEntry = {
          id: existing?.id || makeId('hist'),
          tabId: tab.id,
          title: tab.title,
          content: tab.content,
          savedAt: Date.now(),
          reason,
          wordCount: stats.words,
          charCount: stats.chars,
          sourceFileName: tab.sourceFileName || existing?.sourceFileName,
        };
        const rest = prev.filter((item) => getHistoryFileKey(item) !== fileKey);
        return [entry, ...rest].slice(0, 80);
      });
    },
    []
  );

  // Configurable periodic auto-save (OFF by default; 1–5 minutes when enabled)
  useEffect(() => {
    if (isShareMode || !autoSaveConfig.enabled) return;
    const intervalMs = autoSaveConfig.intervalMinutes * 60_000;
    const interval = window.setInterval(() => {
      const current = tabs.find((t) => t.id === activeTabId);
      if (!current || !current.isDirty) return;
      const sig = `${current.id}:${current.content.length}:${current.content.slice(-32)}`;
      if (sig === lastAutoSnapshotRef.current) return;
      lastAutoSnapshotRef.current = sig;
      const now = Date.now();
      const updatedTabs = tabs.map((t) =>
        t.id === current.id ? {...t, isDirty: false, lastSavedAt: now} : t
      );
      setTabs(updatedTabs);
      pushHistoryEntry({...current, lastSavedAt: now}, 'auto');
      saveTabs(updatedTabs);
    }, intervalMs);
    return () => window.clearInterval(interval);
  }, [tabs, activeTabId, pushHistoryEntry, isShareMode, autoSaveConfig.enabled, autoSaveConfig.intervalMinutes]);

  const handleContentChange = useCallback(
    (value: string) => {
      const now = Date.now();
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTabId
            ? {...tab, content: value, isDirty: true, updatedAt: now}
            : tab
        )
      );
    },
    [activeTabId]
  );

  const handleSaveActive = useCallback(() => {
    if (!activeTab) return;
    const now = Date.now();
    const updatedTab: MarkdownTab = {
      ...activeTab,
      isDirty: false,
      lastSavedAt: now,
      updatedAt: now,
    };
    const nextTabs = tabs.map((t) => (t.id === activeTab.id ? updatedTab : t));
    setTabs(nextTabs);
    saveTabs(nextTabs);
    pushHistoryEntry(updatedTab, 'manual');
    lastAutoSnapshotRef.current = `${updatedTab.id}:${updatedTab.content.length}:${updatedTab.content.slice(-32)}`;

    const shareRef = getStoredShareRef(updatedTab.id);
    if (shareRef) {
      updateShortShare(shareRef.id, shareRef.editToken, {
        title: updatedTab.title,
        content: updatedTab.content,
        mode: themeConfig.mode,
      })
        .then(({updatedAt}) => {
          saveStoredShareRef(updatedTab.id, {...shareRef, updatedAt});
          showToast(`Saved "${updatedTab.title}" & updated share link.`);
        })
        .catch(() => {
          showToast(`Saved locally, but failed to update share link.`, 'warn');
        });
    } else {
      showToast(`Saved "${updatedTab.title}" to local history.`);
    }
  }, [activeTab, tabs, pushHistoryEntry, showToast, themeConfig.mode]);

  const handleNewTab = useCallback((title?: string, content?: string) => {
    const now = Date.now();
    const nextIndex = tabs.length + 1;
    const newTab: MarkdownTab = {
      id: makeId('tab'),
      title: title ? ensureMdExtension(title) : `Note ${nextIndex}.md`,
      content: content ?? `# Note ${nextIndex}\n\nStart writing your Markdown document here...\n`,
      isDirty: false,
      createdAt: now,
      updatedAt: now,
      lastSavedAt: now,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    if (viewMode === 'preview') setViewMode('split');
    window.setTimeout(() => editorRef.current?.focus(), 60);
  }, [tabs.length, viewMode]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length === 1) {
          const now = Date.now();
          const blank: MarkdownTab = {
            id: makeId('tab'),
            title: 'Untitled.md',
            content: '# New Document\n\n',
            isDirty: false,
            createdAt: now,
            updatedAt: now,
            lastSavedAt: now,
          };
          setActiveTabId(blank.id);
          return [blank];
        }
        const idx = prev.findIndex((t) => t.id === tabId);
        const filtered = prev.filter((t) => t.id !== tabId);
        if (tabId === activeTabId) {
          const fallback = filtered[Math.max(0, idx - 1)] || filtered[0];
          if (fallback) setActiveTabId(fallback.id);
        }
        return filtered;
      });
    },
    [activeTabId]
  );

  const commitTabRename = (tabId: string) => {
    const cleaned = editingTabTitle.trim();
    if (cleaned) {
      const nextTitle = ensureMdExtension(cleaned);
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? {...t, title: nextTitle, updatedAt: Date.now()} : t))
      );
    }
    setEditingTabId(null);
    setEditingTabTitle('');
  };

  const handleLoadLocalFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      for (const file of list) {
        try {
          const {name, content} = await readLocalTextFile(file);
          const now = Date.now();
          const newTab: MarkdownTab = {
            id: makeId('tab'),
            title: ensureMdExtension(name),
            content,
            isDirty: false,
            createdAt: now,
            updatedAt: now,
            lastSavedAt: now,
            sourceFileName: name,
          };
          setTabs((prev) => [...prev, newTab]);
          setActiveTabId(newTab.id);
          pushHistoryEntry(newTab, 'import');
          showToast(`Loaded "${name}".`);
        } catch {
          showToast(`Failed to read "${file.name}".`, 'warn');
        }
      }
    },
    [pushHistoryEntry, showToast]
  );

  const handleRestoreHistory = useCallback(
    (entry: HistoryEntry, mode: 'newTab' | 'replaceCurrent') => {
      const now = Date.now();
      if (mode === 'newTab') {
        const key = getHistoryFileKey(entry);
        const alreadyOpen = tabs.find((t) => getHistoryFileKey(t) === key);
        if (alreadyOpen) {
          setActiveTabId(alreadyOpen.id);
          showToast(`Switched to "${alreadyOpen.title}".`);
          return;
        }
        const newTab: MarkdownTab = {
          id: makeId('tab'),
          title: entry.title,
          content: entry.content,
          isDirty: false,
          createdAt: now,
          updatedAt: now,
          lastSavedAt: now,
          sourceFileName: entry.sourceFileName,
        };
        setTabs((prev) => [...prev, newTab]);
        setActiveTabId(newTab.id);
        showToast(`Opened "${entry.title}".`);
      } else {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === activeTabId
              ? {...t, title: entry.title, content: entry.content, isDirty: true, updatedAt: now}
              : t
          )
        );
        showToast('Active tab content restored from history.');
      }
    },
    [activeTabId, tabs, showToast]
  );

  const handleExportBackup = useCallback(() => {
    const backup = createBackupObject(tabs, activeTabId, history, themeConfig);
    downloadWorkspaceBackup(backup);
    showToast('JSON session backup downloaded.');
  }, [tabs, activeTabId, history, themeConfig, showToast]);

  const handleImportBackup = useCallback(
    async (file: File) => {
      try {
        const {content} = await readLocalTextFile(file);
        const parsed = JSON.parse(content) as WorkspaceBackup;
        if (parsed.app !== 'MarkDock' || !Array.isArray(parsed.tabs) || parsed.tabs.length === 0) {
          showToast('Invalid MarkDock backup file format.', 'warn');
          return;
        }
        setTabs(parsed.tabs);
        setActiveTabId(
          parsed.tabs.some((t) => t.id === parsed.activeTabId)
            ? parsed.activeTabId
            : parsed.tabs[0].id
        );
        if (Array.isArray(parsed.history)) setHistory(parsed.history);
        if (parsed.theme) setThemeConfig((prev) => ({...prev, ...parsed.theme}));
        showToast('Local session restored from backup.');
      } catch {
        showToast('Failed to import JSON backup file.', 'warn');
      }
    },
    [showToast]
  );

  const handlePrintPdf = useCallback(() => {
    setShowPdfModal(false);
    // Inject dynamic @page rules cleanly before printing
    const styleId = 'markdock-dynamic-page-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const marginVal = PRINT_MARGIN_MM[pdfOptions.margin];
    styleEl.textContent = `@media print { @page { size: ${pdfOptions.paperSize} ${pdfOptions.orientation}; margin: ${marginVal}; } }`;

    window.setTimeout(() => {
      window.print();
    }, 120);
  }, [pdfOptions]);

  const handleToggleQuickTheme = () => {
    setThemeConfig((prev) =>
      prev.mode === 'dark'
        ? {...prev, mode: 'light', presetId: 'crisp-paper'}
        : {...prev, mode: 'dark', presetId: 'obsidian-ink'}
    );
  };

  const currentEditorZoom = themeConfig.editorZoom || 100;
  const currentPreviewZoom = themeConfig.previewZoom || 100;

  const handleEditorZoomIn = useCallback(() => {
    setThemeConfig((prev) => ({
      ...prev,
      editorZoom: Math.min(200, (prev.editorZoom || 100) + 10),
    }));
  }, []);

  const handleEditorZoomOut = useCallback(() => {
    setThemeConfig((prev) => ({
      ...prev,
      editorZoom: Math.max(70, (prev.editorZoom || 100) - 10),
    }));
  }, []);

  const handleEditorZoomReset = useCallback(() => {
    setThemeConfig((prev) => ({
      ...prev,
      editorZoom: 100,
    }));
  }, []);

  const handlePreviewZoomIn = useCallback(() => {
    setThemeConfig((prev) => ({
      ...prev,
      previewZoom: Math.min(200, (prev.previewZoom || 100) + 10),
    }));
  }, []);

  const handlePreviewZoomOut = useCallback(() => {
    setThemeConfig((prev) => ({
      ...prev,
      previewZoom: Math.max(70, (prev.previewZoom || 100) - 10),
    }));
  }, []);

  const handlePreviewZoomReset = useCallback(() => {
    setThemeConfig((prev) => ({
      ...prev,
      previewZoom: 100,
    }));
  }, []);

  const handleZoomIn = useCallback(() => {
    if (viewMode === 'preview') handlePreviewZoomIn();
    else handleEditorZoomIn();
  }, [viewMode, handlePreviewZoomIn, handleEditorZoomIn]);

  const handleZoomOut = useCallback(() => {
    if (viewMode === 'preview') handlePreviewZoomOut();
    else handleEditorZoomOut();
  }, [viewMode, handlePreviewZoomOut, handleEditorZoomOut]);

  const handleZoomReset = useCallback(() => {
    if (viewMode === 'preview') handlePreviewZoomReset();
    else handleEditorZoomReset();
  }, [viewMode, handlePreviewZoomReset, handleEditorZoomReset]);

  // Global keyboard shortcuts (workspace-level, capture phase so editor doesn't swallow them)
  // Note: Ctrl+N, Ctrl+T, and Ctrl+W are reserved by browsers at OS/chrome level and cannot be overridden.
  useEffect(() => {
    const switchTabByOffset = (offset: number) => {
      if (tabs.length <= 1) return;
      const idx = tabs.findIndex((t) => t.id === activeTabId);
      const nextIdx = (idx + offset + tabs.length) % tabs.length;
      if (tabs[nextIdx]) setActiveTabId(tabs[nextIdx].id);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const code = e.code;

      if (e.key === 'Escape') {
        setShowThemeModal(false);
        setShowAboutModal(false);
        setShowShortcutsModal(false);
        setShowPdfModal(false);
        setShowClearHistoryConfirm(false);
        setShowSettingsModal(false);
        setShowClearTabsConfirm(false);
        setShowClearCacheConfirm(false);
        setShowShareModal(false);
        setShowEmojiPicker(false);
        setEditingTabId(null);
        return;
      }

      // Browser-safe tab shortcuts: Alt+N / Ctrl+Alt+N (new tab), Alt+W / Ctrl+Alt+W (close tab)
      if (e.altKey && !e.shiftKey && (code === 'KeyN' || key === 'n')) {
        e.preventDefault();
        e.stopPropagation();
        handleNewTab();
        return;
      }
      if (e.altKey && !e.shiftKey && (code === 'KeyW' || key === 'w')) {
        e.preventDefault();
        e.stopPropagation();
        if (activeTab) handleCloseTab(activeTab.id);
        return;
      }
      if (e.altKey && !e.shiftKey && (code === 'BracketLeft' || key === '[')) {
        e.preventDefault();
        e.stopPropagation();
        switchTabByOffset(-1);
        return;
      }
      if (e.altKey && !e.shiftKey && (code === 'BracketRight' || key === ']')) {
        e.preventDefault();
        e.stopPropagation();
        switchTabByOffset(1);
        return;
      }
      if (e.altKey && !e.shiftKey && (code === 'KeyP' || key === 'p')) {
        e.preventDefault();
        e.stopPropagation();
        setShowPdfModal(true);
        return;
      }

      if (mod && !e.altKey && (code === 'KeyS' || key === 's')) {
        e.preventDefault();
        e.stopPropagation();
        handleSaveActive();
        return;
      }
      if (mod && e.shiftKey && (code === 'KeyP' || key === 'p')) {
        e.preventDefault();
        e.stopPropagation();
        setShowPdfModal(true);
        return;
      }
      if (mod && !e.altKey && (e.key === '=' || e.key === '+' || code === 'Equal' || code === 'NumpadAdd')) {
        e.preventDefault();
        handleZoomIn();
        return;
      }
      if (mod && !e.altKey && (e.key === '-' || code === 'Minus' || code === 'NumpadSubtract')) {
        e.preventDefault();
        handleZoomOut();
        return;
      }
      if (mod && !e.altKey && (e.key === '0' || code === 'Digit0' || code === 'Numpad0')) {
        e.preventDefault();
        handleZoomReset();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [tabs, activeTabId, activeTab, handleCloseTab, handleNewTab, handleSaveActive, handleZoomIn, handleZoomOut, handleZoomReset]);

  // Split pane pointer drag resize (horizontal or vertical)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!isResizingRef.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      if (splitDirection === 'vertical') {
        if (rect.height <= 0) return;
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        setSplitRatio(Math.min(76, Math.max(24, pct)));
      } else {
        if (rect.width <= 0) return;
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setSplitRatio(Math.min(76, Math.max(24, pct)));
      }
    };
    const onPointerUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [splitDirection]);

  const handleStartResize = () => {
    isResizingRef.current = true;
    document.body.style.cursor = splitDirection === 'vertical' ? 'row-resize' : 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files?.length) {
      handleLoadLocalFiles(e.dataTransfer.files);
    }
  };

  if (shareRoute !== null) {
    return (
      <SharedPreviewPage
        route={shareRoute}
        onOpenInEditor={(title, content) => {
          clearShareRouteFromLocation();
          setShareRoute(null);
          const now = Date.now();
          const newTab: MarkdownTab = {
            id: makeId('tab'),
            title: ensureMdExtension(title),
            content,
            isDirty: false,
            createdAt: now,
            updatedAt: now,
            lastSavedAt: now,
          };
          setTabs((prev) => [...prev, newTab]);
          setActiveTabId(newTab.id);
          showToast(`Opened copy of "${newTab.title}" in editor.`);
        }}
        onBackToApp={() => {
          clearShareRouteFromLocation();
          setShareRoute(null);
        }}
      />
    );
  }

  return (
    <>
      <div
        className="app-shell flex h-screen w-screen flex-col overflow-hidden bg-canvas text-primary"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Top Bar (Sleek Postman / Insomnia Header) */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-theme bg-surface px-3 select-none">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                sidebarOpen
                  ? 'bg-elevated text-primary'
                  : 'text-secondary hover:bg-elevated hover:text-primary'
              }`}
              title={sidebarOpen ? 'Hide history sidebar' : 'Show history sidebar'}
              aria-label="Toggle history sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
              <img src="/icon.svg" alt="MarkDock" className="h-5 w-5 rounded" />
              <span className="text-sm font-bold tracking-tight text-primary">MarkDock</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={handleToggleQuickTheme}
              className="rounded-md p-1.5 text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
              title={themeConfig.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle light or dark mode"
            >
              {themeConfig.mode === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              className="rounded-md p-1.5 text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowAboutModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="About MarkDock"
            >
              <Info className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">About</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Settings & Clear Cache"
              aria-label="Settings"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </header>

        {/* Body: Sidebar + Multi-Tab Workbench */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <HistorySidebar
            open={sidebarOpen}
            tabs={tabs}
            activeTabId={activeTab?.id || ''}
            history={history}
            onClose={() => setSidebarOpen(false)}
            onSelectTab={setActiveTabId}
            onNewTab={handleNewTab}
            onRestoreHistory={handleRestoreHistory}
            onDeleteHistory={(id) => setHistory((prev) => prev.filter((e) => e.id !== id))}
            onClearHistory={() => setShowClearHistoryConfirm(true)}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />

          <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
            {/* Multi-Tab Strip (Postman / Insomnia style) */}
            <div className="flex h-9 shrink-0 items-center border-b border-theme bg-surface select-none">
              <div className="flex h-full min-w-0 flex-1 items-center overflow-x-auto">
                {tabs.map((tab) => {
                  const isActive = tab.id === activeTab?.id;
                  const isEditing = editingTabId === tab.id;
                  return (
                    <div
                      key={tab.id}
                      onClick={() => setActiveTabId(tab.id)}
                      onDoubleClick={() => {
                        setEditingTabId(tab.id);
                        setEditingTabTitle(tab.title);
                      }}
                      className={`group relative flex h-full max-w-[210px] min-w-[116px] shrink-0 items-center gap-1.5 border-r border-theme px-2.5 text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-canvas text-primary'
                          : 'bg-surface text-secondary hover:bg-elevated hover:text-primary'
                      }`}
                      title={`${tab.title} — double-click to rename`}
                    >
                      {isActive && (
                        <span
                          className="absolute inset-x-0 top-0 h-[2px]"
                          style={{backgroundColor: 'var(--accent)'}}
                        />
                      )}

                      <span className="font-mono text-[10px] font-semibold text-accent shrink-0">
                        MD
                      </span>

                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingTabTitle}
                          onChange={(e) => setEditingTabTitle(e.target.value)}
                          onBlur={() => commitTabRename(tab.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitTabRename(tab.id);
                            if (e.key === 'Escape') setEditingTabId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full rounded border border-[var(--accent)] bg-canvas px-1 py-0.5 text-xs text-primary outline-none"
                        />
                      ) : (
                        <span className="truncate flex-1">{tab.title}</span>
                      )}

                      {tab.isDirty && !isEditing && (
                        <span
                          className="text-amber-500 font-bold leading-none shrink-0"
                          title="Unsaved changes"
                        >
                          •
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCloseTab(tab.id);
                        }}
                        className="rounded p-0.5 text-muted opacity-70 hover:bg-active hover:text-primary hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                        title="Close tab (Alt+W)"
                        aria-label={`Close ${tab.title}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => handleNewTab()}
                  className="flex h-full w-9 shrink-0 items-center justify-center border-r border-theme text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
                  title="New tab (Alt+N)"
                  aria-label="New tab"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Active Document Action Bar (Postman request bar equivalent) */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-theme bg-surface/60 px-3 py-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                {/* Local File Load */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-elevated transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Load local Markdown file (.md, .markdown, .txt)"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-accent" />
                  Open File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.markdown,.txt,.mdx"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleLoadLocalFiles(e.target.files);
                    e.target.value = '';
                  }}
                />

                {/* Save Snapshot */}
                <button
                  type="button"
                  onClick={handleSaveActive}
                  className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-elevated transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Save to local storage & history (Ctrl+S)"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save
                </button>

                {/* Download .md */}
                <button
                  type="button"
                  onClick={() => {
                    if (activeTab) {
                      downloadMarkdownFile(activeTab.title, activeTab.content);
                      showToast(`Downloaded "${activeTab.title}".`);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1.5 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Download as .md file to your computer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Save .md</span>
                </button>

                <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[var(--border-color)]" />

                {/* Undo / Redo */}
                <button
                  type="button"
                  disabled={!cursor.canUndo}
                  onClick={() => editorRef.current?.undo()}
                  className="inline-flex items-center gap-1 rounded-md border border-theme bg-canvas px-2 py-1.5 text-xs text-primary hover:bg-elevated disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Undo</span>
                </button>

                <button
                  type="button"
                  disabled={!cursor.canRedo}
                  onClick={() => editorRef.current?.redo()}
                  className="inline-flex items-center gap-1 rounded-md border border-theme bg-canvas px-2 py-1.5 text-xs text-primary hover:bg-elevated disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Redo (Ctrl+Y)"
                  aria-label="Redo"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Redo</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (viewMode === 'preview') setViewMode('split');
                    window.setTimeout(() => editorRef.current?.openReplace(), 40);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-theme bg-canvas px-2 py-1.5 text-xs text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Find & Replace (Ctrl+H)"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Find &amp; Replace</span>
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* View Mode Segmented Switch */}
                <div className="flex items-center gap-0.5 rounded-md border border-theme bg-canvas p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('editor')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'editor'
                        ? 'bg-elevated text-primary'
                        : 'text-muted hover:text-primary'
                    }`}
                    title="Editor only"
                  >
                    <PencilLine className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Editor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('split')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'split'
                        ? 'bg-elevated text-primary'
                        : 'text-muted hover:text-primary'
                    }`}
                    title="Split view"
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === 'preview'
                        ? 'bg-elevated text-primary'
                        : 'text-muted hover:text-primary'
                    }`}
                    title="Preview only"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Preview</span>
                  </button>
                </div>

                {/* Primary CTA: Export */}
                <button
                  type="button"
                  onClick={() => setShowPdfModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Export document as PDF, HTML, ODT, or DOCX (Ctrl+Shift+P)"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Export
                </button>
              </div>
            </div>

            {/* Editor + Preview Resizable Workbench */}
            <div
              ref={splitContainerRef}
              className={`relative flex min-h-0 flex-1 overflow-hidden ${
                viewMode === 'split' && splitDirection === 'vertical' ? 'flex-col' : 'flex-row'
              }`}
            >
              {/* Editor Pane */}
              {viewMode !== 'preview' && (
                <section
                  className="flex min-h-0 min-w-0 flex-col overflow-hidden"
                  style={
                    viewMode === 'split'
                      ? splitDirection === 'vertical'
                        ? {height: `${splitRatio}%`, width: '100%'}
                        : {width: `${splitRatio}%`, height: '100%'}
                      : {width: '100%', height: '100%'}
                  }
                >
                  {/* Compact Markdown Formatting Bar */}
                  <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-theme-subtle bg-surface/40 px-2.5 overflow-x-auto select-none">
                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className="mr-1.5 text-[11px] font-medium text-muted">Editor</span>
                      <button
                        type="button"
                        onClick={() => editorRef.current?.wrapSelection('# ', '', 'Main Heading')}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Heading 1"
                      >
                        <Heading1 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => editorRef.current?.wrapSelection('## ', '', 'Subheading')}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Heading 2"
                      >
                        <Heading2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => editorRef.current?.wrapSelection('**', '**', 'bold text')}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Bold (Ctrl+B)"
                      >
                        <Bold className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => editorRef.current?.wrapSelection('*', '*', 'italic text')}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Italic (Ctrl+I)"
                      >
                        <Italic className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => editorRef.current?.wrapSelection('`', '`', 'code')}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Inline Code"
                      >
                        <Code className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          editorRef.current?.insertText(
                            '\n```typescript\nconsole.log("Hello MarkDock");\n```\n'
                          )
                        }
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Code Block"
                      >
                        <FileCode2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => editorRef.current?.wrapSelection('> ', '', 'Quote')}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Blockquote"
                      >
                        <Quote className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          editorRef.current?.insertText(
                            '\n| Column 1 | Column 2 |\n| :--- | :--- |\n| Value A | Value B |\n'
                          )
                        }
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Insert Table"
                      >
                        <Table2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          editorRef.current?.insertText('\n- [ ] New task\n')
                        }
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Checklist"
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          editorRef.current?.wrapSelection('[', '](https://)', 'link text')
                        }
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary cursor-pointer"
                        title="Insert Link"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </button>

                      <span aria-hidden="true" className="mx-1 h-4 w-px bg-[var(--border-color)]" />

                      <button
                        ref={emojiButtonRef}
                        type="button"
                        onClick={() => {
                          if (showEmojiPicker) {
                            setShowEmojiPicker(false);
                          } else {
                            setEmojiAnchorRect(
                              emojiButtonRef.current?.getBoundingClientRect() || null
                            );
                            setShowEmojiPicker(true);
                          }
                        }}
                        className={`rounded p-1 transition-colors cursor-pointer ${
                          showEmojiPicker
                            ? 'bg-accent-soft text-accent'
                            : 'text-secondary hover:bg-elevated hover:text-primary'
                        }`}
                        title="Emoji & Symbols (©, ®, ™, arrows, entities)"
                        aria-label="Insert emoji or symbol"
                        aria-expanded={showEmojiPicker}
                      >
                        <Smile className="h-3.5 w-3.5" />
                      </button>

                      <span aria-hidden="true" className="mx-1 h-4 w-px bg-[var(--border-color)]" />

                      {/* Editor Zoom Controls */}
                      <button
                        type="button"
                        onClick={handleEditorZoomOut}
                        disabled={currentEditorZoom <= 70}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="Editor Zoom Out (Ctrl+-)"
                        aria-label="Editor zoom out"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleEditorZoomReset}
                        className="min-w-[38px] rounded px-1 py-0.5 text-center font-mono text-[11px] tabular-nums text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
                        title="Reset Editor Zoom to 100% (Ctrl+0)"
                        aria-label={`Current editor zoom ${currentEditorZoom}%, click to reset`}
                      >
                        {currentEditorZoom}%
                      </button>
                      <button
                        type="button"
                        onClick={handleEditorZoomIn}
                        disabled={currentEditorZoom >= 200}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="Editor Zoom In (Ctrl++)"
                        aria-label="Editor zoom in"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleEditorZoomReset}
                        disabled={currentEditorZoom === 100}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="Reset Editor Zoom (100%)"
                        aria-label="Reset editor zoom"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setThemeConfig((p) => ({...p, wordWrap: !p.wordWrap}))}
                      className="text-[11px] text-muted hover:text-primary whitespace-nowrap shrink-0 cursor-pointer"
                      title="Toggle Word Wrap"
                    >
                      Wrap: {themeConfig.wordWrap ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="min-h-0 flex-1 overflow-hidden">
                    {activeTab && (
                      <MarkdownEditor
                        ref={editorRef}
                        tabId={activeTab.id}
                        value={activeTab.content}
                        themeConfig={themeConfig}
                        onChange={handleContentChange}
                        onSave={handleSaveActive}
                        onStatsChange={setCursor}
                        onScrollRatio={(ratio) => {
                          if (themeConfig.syncScroll && viewMode === 'split') {
                            previewRef.current?.scrollToRatio(ratio);
                          }
                        }}
                      />
                    )}
                  </div>
                </section>
              )}

              {/* Resizable Divider */}
              {viewMode === 'split' && (
                <div
                  role="separator"
                  aria-orientation={splitDirection === 'vertical' ? 'horizontal' : 'vertical'}
                  aria-label="Resize pane"
                  onPointerDown={handleStartResize}
                  className={
                    splitDirection === 'vertical'
                      ? 'h-[5px] w-full shrink-0 cursor-row-resize border-y border-theme bg-surface hover:bg-[var(--accent)]/40 transition-colors'
                      : 'w-[5px] shrink-0 cursor-col-resize border-x border-theme bg-surface hover:bg-[var(--accent)]/40 transition-colors'
                  }
                />
              )}

              {/* Preview Pane */}
              {viewMode !== 'editor' && (
                <section
                  className="flex min-h-0 min-w-0 flex-col overflow-hidden"
                  style={
                    viewMode === 'split'
                      ? splitDirection === 'vertical'
                        ? {height: `${100 - splitRatio}%`, width: '100%'}
                        : {width: `${100 - splitRatio}%`, height: '100%'}
                      : {width: '100%', height: '100%'}
                  }
                >
                  <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-theme-subtle bg-surface/40 px-3 select-none">
                    <span className="text-[11px] font-medium text-muted whitespace-nowrap">
                      Live Preview
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {/* Preview Zoom Controls (independent from editor zoom) */}
                      <button
                        type="button"
                        onClick={handlePreviewZoomOut}
                        disabled={currentPreviewZoom <= 70}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="Preview Zoom Out"
                        aria-label="Preview zoom out"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handlePreviewZoomReset}
                        className="min-w-[38px] rounded px-1 py-0.5 text-center font-mono text-[11px] tabular-nums text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
                        title="Reset Preview Zoom to 100%"
                        aria-label={`Current preview zoom ${currentPreviewZoom}%, click to reset`}
                      >
                        {currentPreviewZoom}%
                      </button>
                      <button
                        type="button"
                        onClick={handlePreviewZoomIn}
                        disabled={currentPreviewZoom >= 200}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="Preview Zoom In"
                        aria-label="Preview zoom in"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handlePreviewZoomReset}
                        disabled={currentPreviewZoom === 100}
                        className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="Reset Preview Zoom (100%)"
                        aria-label="Reset preview zoom"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <span aria-hidden="true" className="mx-1 h-4 w-px bg-[var(--border-color)]" />
                      <button
                        type="button"
                        onClick={() => setThemeConfig((p) => ({...p, syncScroll: !p.syncScroll}))}
                        className="text-[11px] text-muted hover:text-primary whitespace-nowrap cursor-pointer"
                        title="Synchronize editor and preview scrolling"
                      >
                        Sync Scroll: {themeConfig.syncScroll ? 'On' : 'Off'}
                      </button>
                      <span aria-hidden="true" className="mx-1 h-4 w-px bg-[var(--border-color)]" />
                      <button
                        type="button"
                        onClick={() => setShowShareModal(true)}
                        className="inline-flex items-center gap-1 rounded-md border border-theme bg-canvas px-2 py-0.5 text-[11px] font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
                        title="Share preview page"
                        aria-label="Share preview"
                      >
                        <Share2 className="h-3 w-3 text-accent" />
                        <span>Share</span>
                      </button>
                    </div>
                  </div>

                  <div className="min-h-0 flex-1 overflow-hidden">
                    <MarkdownPreview
                      ref={previewRef}
                      content={activeTab?.content || ''}
                      themeConfig={themeConfig}
                      plantUmlConfig={plantUmlConfig}
                      onScrollRatio={(ratio) => {
                        if (themeConfig.syncScroll && viewMode === 'split') {
                          editorRef.current?.scrollToRatio(ratio);
                        }
                      }}
                    />
                  </div>
                </section>
              )}

              {/* Drag & Drop File Overlay */}
              {isDragOver && (
                <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[var(--accent-soft)] backdrop-blur-[1px] border-2 border-dashed border-[var(--accent)]">
                  <div className="rounded-lg border border-theme bg-surface px-6 py-4 text-center">
                    <FileText className="mx-auto h-7 w-7 text-accent" />
                    <p className="mt-2 text-sm font-semibold text-primary">
                      Drop Markdown files here
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Supports .md, .markdown, .txt, and .mdx
                    </p>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>

        {/* Bottom Document Status Bar */}
        <StatusBar
          cursor={cursor}
          wordCount={activeStats.words}
          charCount={activeStats.chars}
          isDirty={Boolean(activeTab?.isDirty)}
          lastSavedAt={activeTab?.lastSavedAt || Date.now()}
          isOnline={isOnline}
          themeConfig={themeConfig}
          onOpenTheme={() => setShowThemeModal(true)}
          onOpenShortcuts={() => setShowShortcutsModal(true)}
        />

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className={`fixed bottom-10 right-4 z-50 rounded-md border px-3.5 py-2 text-xs font-medium ${
              toast.tone === 'warn'
                ? 'border-amber-500/40 bg-amber-950/90 text-amber-100'
                : 'border-theme bg-elevated text-primary'
            }`}
          >
            {toast.message}
          </div>
        )}
      </div>

      {/* Dedicated Print / PDF Export Sheet (Vector Text + Syntax Highlighting) */}
      <div
        className={`print-only-root ${
          pdfOptions.colorScheme === 'light' ? 'print-light' : 'print-current'
        } ${pdfOptions.fitToPage ? 'print-fit-page' : ''}`}
      >
        <div
          className="print-document-sheet"
          style={{
            zoom: Math.min(1.5, Math.max(0.5, (pdfOptions.scale || 100) / 100)),
          }}
        >
          {pdfOptions.includeHeader && (
            <div className="print-doc-header">
              <span>{activeTab?.title || 'Document'}</span>
              <span>
                {new Date().toLocaleDateString('en-US', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
          )}
          <article
            className="md-prose"
            style={{
              fontSize: `${themeConfig.previewFontSize}px`,
              lineHeight: themeConfig.lineHeight,
            }}
            dangerouslySetInnerHTML={{__html: printHtml}}
          />
        </div>
      </div>

      {/* Modals */}
      <ThemeCustomizer
        open={showThemeModal}
        config={themeConfig}
        onChange={setThemeConfig}
        onClose={() => setShowThemeModal(false)}
      />

      <ExportPdfModal
        open={showPdfModal}
        documentTitle={activeTab?.title || 'Document'}
        options={pdfOptions}
        onChange={setPdfOptions}
        onPrintPdf={handlePrintPdf}
        onDownloadHtml={() => {
          if (activeTab) {
            downloadStandaloneHtml(
              activeTab.title,
              activeTab.content,
              themeConfig,
              plantUmlConfig,
              pdfOptions
            );
            showToast('Standalone HTML file downloaded.');
          }
          setShowPdfModal(false);
        }}
        onDownloadOdt={async () => {
          if (activeTab) {
            try {
              const res = await downloadOdtFile(
                activeTab.title,
                activeTab.content,
                pdfOptions,
                plantUmlConfig
              );
              if (res.failedDiagrams > 0) {
                showToast(
                  `ODT downloaded (${res.embeddedDiagrams} SVG embedded, ${res.failedDiagrams} diagram could not be fetched—check CORS or server URL).`,
                  'warn'
                );
              } else if (res.embeddedDiagrams > 0) {
                showToast(`ODT downloaded with ${res.embeddedDiagrams} PlantUML SVG diagram(s).`);
              } else {
                showToast('Formatted ODT document downloaded.');
              }
            } catch (err) {
              console.error('ODT export error:', err);
              const msg = err instanceof Error ? err.message : 'Unknown error';
              showToast(`Failed to export ODT: ${msg}`, 'warn');
              return;
            }
          }
          setShowPdfModal(false);
        }}
        onDownloadDocx={async () => {
          if (activeTab) {
            try {
              const res = await downloadDocxFile(
                activeTab.title,
                activeTab.content,
                pdfOptions,
                plantUmlConfig
              );
              if (res.failedDiagrams > 0) {
                showToast(
                  `DOCX downloaded (${res.embeddedDiagrams} diagram embedded, ${res.failedDiagrams} could not be fetched—check CORS or server URL).`,
                  'warn'
                );
              } else if (res.embeddedDiagrams > 0) {
                showToast(`DOCX downloaded with ${res.embeddedDiagrams} PlantUML diagram(s).`);
              } else {
                showToast('Formatted Word (.docx) document downloaded.');
              }
            } catch (err) {
              console.error('DOCX export error:', err);
              const msg = err instanceof Error ? err.message : 'Unknown error';
              showToast(`Failed to export DOCX: ${msg}`, 'warn');
              return;
            }
          }
          setShowPdfModal(false);
        }}
        onClose={() => setShowPdfModal(false)}
      />

      <AboutModal open={showAboutModal} onClose={() => setShowAboutModal(false)} />

      <ShareModal
        open={showShareModal}
        tabId={activeTab?.id || ''}
        title={activeTab?.title || 'Document.md'}
        content={activeTab?.content || ''}
        themeMode={themeConfig.mode}
        onDownloadHtml={() => {
          if (activeTab) {
            downloadStandaloneHtml(
              activeTab.title,
              activeTab.content,
              themeConfig,
              plantUmlConfig,
              pdfOptions
            );
            showToast('Standalone HTML file downloaded.');
          }
          setShowShareModal(false);
        }}
        onClose={() => setShowShareModal(false)}
      />

      <ShortcutsModal open={showShortcutsModal} onClose={() => setShowShortcutsModal(false)} />

      <EmojiPicker
        open={showEmojiPicker}
        anchorRect={emojiAnchorRect}
        onInsert={(text) => editorRef.current?.insertText(text)}
        onClose={() => setShowEmojiPicker(false)}
      />

      <ConfirmModal
        open={showClearHistoryConfirm}
        title="Clear All History?"
        message="All document history snapshots saved in your local browser will be permanently deleted. Your currently open tabs will not be affected."
        confirmLabel="Clear All"
        danger
        onConfirm={() => {
          setHistory([]);
          setShowClearHistoryConfirm(false);
          showToast('All document history has been cleared.');
        }}
        onCancel={() => setShowClearHistoryConfirm(false)}
      />

      <SettingsModal
        open={showSettingsModal}
        tabCount={tabs.length}
        historyCount={history.length}
        splitDirection={splitDirection}
        onChangeSplitDirection={setSplitDirection}
        autoSaveConfig={autoSaveConfig}
        onChangeAutoSave={setAutoSaveConfig}
        plantUmlConfig={plantUmlConfig}
        onChangePlantUml={(next) => {
          plantUmlUserEditedRef.current = true;
          setPlantUmlConfig(next);
        }}
        onExportBackup={handleExportBackup}
        onOpenTheme={() => setShowThemeModal(true)}
        onOpenShortcuts={() => setShowShortcutsModal(true)}
        onRequestClearTabsOnly={() => setShowClearTabsConfirm(true)}
        onRequestResetAll={() => setShowClearCacheConfirm(true)}
        onClose={() => setShowSettingsModal(false)}
      />

      <ConfirmModal
        open={showClearTabsConfirm}
        title="Clear Saved Tabs Only?"
        message="All saved tabs and cached file history will be cleared and replaced with the default starter workspace. Your theme, custom colors, font, zoom, and editor preferences will stay untouched."
        confirmLabel="Clear Tabs"
        danger
        onConfirm={() => {
          setShowClearTabsConfirm(false);
          clearTabsAndHistoryOnly();
          const freshTabs = createInitialTabs();
          setTabs(freshTabs);
          setActiveTabId(freshTabs[0].id);
          setHistory([]);
          lastAutoSnapshotRef.current = '';
          showToast('Saved tabs and history cleared. Theme preserved.');
        }}
        onCancel={() => setShowClearTabsConfirm(false)}
      />

      <ConfirmModal
        open={showClearCacheConfirm}
        title="Reset All & Clear Cache?"
        message="This will clear everything—saved tabs, history, theme & custom colors, auto-save settings, zoom preferences, layout state, and offline browser cache—and reset MarkDock to factory defaults."
        confirmLabel="Reset All"
        danger
        onConfirm={async () => {
          setShowClearCacheConfirm(false);
          await clearSessionAndCache();
          clearPlantUmlConfig();
          plantUmlUserEditedRef.current = false;
          const freshTabs = createInitialTabs();
          setTabs(freshTabs);
          setActiveTabId(freshTabs[0].id);
          setHistory([]);
          setThemeConfig(DEFAULT_THEME_CONFIG);
          setAutoSaveConfig(DEFAULT_AUTO_SAVE_CONFIG);
          setPlantUmlConfig(getDefaultPlantUmlConfig());
          fetchRuntimePlantUmlDefaults().then((runtimeDefaults) => {
            if (runtimeDefaults && !plantUmlUserEditedRef.current) {
              setPlantUmlConfig(runtimeDefaults);
            }
          });
          setViewMode('split');
          setSidebarOpen(false);
          setSplitRatio(50);
          setSplitDirection('horizontal');
          lastAutoSnapshotRef.current = '';
          showToast('All data and browser cache reset to defaults.');
        }}
        onCancel={() => setShowClearCacheConfirm(false)}
      />
    </>
  );
}
