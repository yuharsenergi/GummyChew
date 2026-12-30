import {
  ArrowLeft,
  Check,
  Copy,
  FileWarning,
  Moon,
  PencilLine,
  Printer,
  Radio,
  RotateCcw,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {DEFAULT_THEME_CONFIG, applyThemeToDocument} from '../data/themes';
import {MarkdownTab, ThemeConfig} from '../types/workspace';
import {renderMarkdownToSafeHtml} from '../utils/markdown';
import {loadPlantUmlConfig} from '../utils/plantuml';
import {
  LIVE_CHANNEL_NAME,
  LivePreviewMessage,
  decodeSharedDoc,
} from '../utils/shareLink';
import {loadTabs, loadThemeConfig} from '../utils/storage';
import {MarkdownPreview} from './MarkdownPreview';

interface SharedPreviewPageProps {
  mode: 'share' | 'live';
  encoded?: string;
  liveTabId?: string;
  onOpenInEditor: (title: string, content: string) => void;
  onBackToApp: () => void;
}

function findTabFromStorage(tabId: string): MarkdownTab | null {
  try {
    const tabs = loadTabs();
    return tabs.find((t) => t.id === tabId) || null;
  } catch {
    return null;
  }
}

export function SharedPreviewPage({
  mode,
  encoded,
  liveTabId,
  onOpenInEditor,
  onBackToApp,
}: SharedPreviewPageProps) {
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() => {
    const stored = loadThemeConfig();
    if (mode === 'share' && encoded) {
      const decoded = decodeSharedDoc(encoded);
      if (decoded?.mode) {
        return {
          ...DEFAULT_THEME_CONFIG,
          ...stored,
          mode: decoded.mode,
          presetId: decoded.mode === 'light' ? 'crisp-paper' : 'obsidian-ink',
        };
      }
    }
    return stored;
  });

  const plantUmlConfig = useMemo(() => loadPlantUmlConfig(), []);

  const [docState, setDocState] = useState<{
    title: string;
    content: string;
    updatedAt?: number;
    error?: string;
  }>(() => {
    if (mode === 'share') {
      const decoded = decodeSharedDoc(encoded || '');
      if (!decoded) {
        return {
          title: 'Invalid Share Link',
          content: '',
          error:
            'This shared preview link could not be decoded. It may have been truncated or corrupted.',
        };
      }
      return {
        title: decoded.title,
        content: decoded.content,
        updatedAt: decoded.updatedAt,
      };
    }

    const tab = liveTabId ? findTabFromStorage(liveTabId) : null;
    if (!tab) {
      return {
        title: 'Live Preview Not Found',
        content: '',
        error:
          'This live preview tab was not found in this browser. Live preview links sync across tabs on the same browser; use a Static Share Link to share with other devices.',
      };
    }
    return {
      title: tab.title,
      content: tab.content,
      updatedAt: tab.updatedAt,
    };
  });

  const [copied, setCopied] = useState(false);

  // Apply theme CSS variables
  useEffect(() => {
    applyThemeToDocument(themeConfig);
  }, [themeConfig]);

  // Keep document title in sync
  useEffect(() => {
    if (!docState.error && docState.title) {
      document.title = `${docState.title} — MarkDock Preview`;
    }
    return () => {
      document.title = 'MarkDock — Offline Markdown Studio';
    };
  }, [docState.title, docState.error]);

  // Re-decode when hash changes in share mode
  useEffect(() => {
    if (mode !== 'share') return;
    const decoded = decodeSharedDoc(encoded || '');
    if (!decoded) {
      setDocState({
        title: 'Invalid Share Link',
        content: '',
        error:
          'This shared preview link could not be decoded. It may have been truncated or corrupted.',
      });
      return;
    }
    setDocState({
      title: decoded.title,
      content: decoded.content,
      updatedAt: decoded.updatedAt,
    });
  }, [mode, encoded]);

  // Subscribe to live edits (BroadcastChannel + localStorage storage event) in live mode
  useEffect(() => {
    if (mode !== 'live' || !liveTabId) return;

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(LIVE_CHANNEL_NAME);
        channel.onmessage = (event: MessageEvent<LivePreviewMessage>) => {
          const msg = event.data;
          if (!msg || msg.type !== 'tab-update' || msg.tabId !== liveTabId) return;
          setDocState({
            title: msg.title,
            content: msg.content,
            updatedAt: msg.updatedAt,
          });
        };
      } catch {
        // Ignore if BroadcastChannel is unavailable
      }
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'markdock:v3:tabs') return;
      const tab = findTabFromStorage(liveTabId);
      if (tab) {
        setDocState({
          title: tab.title,
          content: tab.content,
          updatedAt: tab.updatedAt,
        });
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      channel?.close();
    };
  }, [mode, liveTabId]);

  const printHtml = useMemo(
    () => (docState.error ? '' : renderMarkdownToSafeHtml(docState.content, plantUmlConfig)),
    [docState.content, docState.error, plantUmlConfig]
  );

  const currentZoom = themeConfig.zoom || 100;

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleToggleTheme = () => {
    setThemeConfig((prev) =>
      prev.mode === 'dark'
        ? {...prev, mode: 'light', presetId: 'crisp-paper'}
        : {...prev, mode: 'dark', presetId: 'obsidian-ink'}
    );
  };

  return (
    <>
      <div className="app-shell flex h-screen w-screen flex-col overflow-hidden bg-canvas text-primary">
        {/* Clean Read-Only Header */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-theme bg-surface px-3 sm:px-5 select-none">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex items-center gap-1 rounded-md border border-theme bg-canvas px-2 py-1 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer shrink-0"
              title="Back to MarkDock editor"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Editor</span>
            </button>
            <img src="/icon.svg" alt="MarkDock" className="h-5 w-5 rounded shrink-0" />
            <span className="truncate text-sm font-semibold text-primary">
              {docState.title}
            </span>
            {!docState.error && mode === 'live' && (
              <span className="hidden md:inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                <Radio className="h-3 w-3" />
                Live
              </span>
            )}
            {!docState.error && mode === 'share' && (
              <span className="hidden md:inline-flex items-center rounded-md border border-theme bg-elevated px-2 py-0.5 text-[11px] font-medium text-muted shrink-0">
                Read-only Preview
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden sm:flex items-center gap-0.5">
              <button
                type="button"
                onClick={() =>
                  setThemeConfig((p) => ({...p, zoom: Math.max(70, (p.zoom || 100) - 10)}))
                }
                disabled={currentZoom <= 70}
                className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 transition-colors cursor-pointer"
                title="Zoom Out"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setThemeConfig((p) => ({...p, zoom: 100}))}
                className="min-w-[38px] rounded px-1 py-0.5 text-center font-mono text-[11px] tabular-nums text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
                title="Reset Zoom"
              >
                {currentZoom}%
              </button>
              <button
                type="button"
                onClick={() =>
                  setThemeConfig((p) => ({...p, zoom: Math.min(200, (p.zoom || 100) + 10)}))
                }
                disabled={currentZoom >= 200}
                className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 transition-colors cursor-pointer"
                title="Zoom In"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              {currentZoom !== 100 && (
                <button
                  type="button"
                  onClick={() => setThemeConfig((p) => ({...p, zoom: 100}))}
                  className="rounded p-1 text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
                  title="Reset Zoom (100%)"
                  aria-label="Reset zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleTheme}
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

            {!docState.error && (
              <>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
                  title="Copy preview link"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-md border border-theme bg-canvas p-1.5 text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
                  title="Print / Save as PDF"
                  aria-label="Print or save as PDF"
                >
                  <Printer className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenInEditor(docState.title, docState.content)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
                  title="Open a copy of this document in MarkDock editor"
                >
                  <PencilLine className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Edit Copy</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Body */}
        <main className="min-h-0 flex-1 overflow-hidden">
          {docState.error ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <div className="max-w-md rounded-lg border border-theme bg-surface p-6">
                <FileWarning className="mx-auto h-8 w-8 text-amber-500" />
                <h1 className="mt-3 text-base font-semibold text-primary">{docState.title}</h1>
                <p className="mt-2 text-xs leading-relaxed text-secondary">{docState.error}</p>
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Go to MarkDock Editor
                </button>
              </div>
            </div>
          ) : (
            <MarkdownPreview
              content={docState.content}
              themeConfig={themeConfig}
              plantUmlConfig={plantUmlConfig}
            />
          )}
        </main>
      </div>

      {/* Print / PDF Sheet */}
      {!docState.error && (
        <div className="print-only-root print-light">
          <div className="print-document-sheet">
            <div className="print-doc-header">
              <span>{docState.title}</span>
              <span>
                {new Date(docState.updatedAt || Date.now()).toLocaleDateString('en-US', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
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
      )}
    </>
  );
}
