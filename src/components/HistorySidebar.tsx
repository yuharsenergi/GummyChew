import {
  ArchiveRestore,
  Clock,
  Download,
  FilePlus2,
  FileText,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import {TEMPLATES} from '../data/starterDocs';
import {HistoryEntry, MarkdownTab} from '../types/workspace';

interface HistorySidebarProps {
  open: boolean;
  tabs: MarkdownTab[];
  activeTabId: string;
  history: HistoryEntry[];
  onClose: () => void;
  onSelectTab: (tabId: string) => void;
  onNewTab: (title?: string, content?: string) => void;
  onRestoreHistory: (entry: HistoryEntry, mode: 'newTab' | 'replaceCurrent') => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

const REASON_LABELS: Record<HistoryEntry['reason'], string> = {
  manual: 'Manual Save',
  auto: 'Auto-Save',
  import: 'File Import',
  snapshot: 'Snapshot',
};

export function HistorySidebar({
  open,
  tabs,
  activeTabId,
  history,
  onClose,
  onSelectTab,
  onNewTab,
  onRestoreHistory,
  onDeleteHistory,
  onClearHistory,
  onExportBackup,
  onImportBackup,
}: HistorySidebarProps) {
  const [section, setSection] = useState<'history' | 'docs' | 'templates'>('history');
  const [query, setQuery] = useState('');
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q)
    );
  }, [history, query]);

  const filteredTabs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tabs;
    return tabs.filter(
      (tab) =>
        tab.title.toLowerCase().includes(q) ||
        tab.content.toLowerCase().includes(q)
    );
  }, [tabs, query]);

  if (!open) return null;

  return (
    <aside
      className="flex h-full w-[268px] shrink-0 flex-col border-r border-theme bg-surface select-none"
      aria-label="Document History Sidebar"
    >
      {/* Sidebar Header */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-theme px-3">
        <span className="text-xs font-semibold tracking-tight text-primary">
          Local Workspace
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-muted hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
          title="Close sidebar"
          aria-label="Close sidebar"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Segmented Navigation (Postman/Insomnia style) */}
      <div className="border-b border-theme-subtle p-2">
        <div className="grid grid-cols-3 gap-1 rounded-md bg-canvas p-0.5 border border-theme-subtle">
          <button
            type="button"
            onClick={() => setSection('history')}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              section === 'history'
                ? 'bg-elevated text-primary'
                : 'text-muted hover:text-primary'
            }`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => setSection('docs')}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              section === 'docs'
                ? 'bg-elevated text-primary'
                : 'text-muted hover:text-primary'
            }`}
          >
            Tabs ({tabs.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('templates')}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              section === 'templates'
                ? 'bg-elevated text-primary'
                : 'text-muted hover:text-primary'
            }`}
          >
            Templates
          </button>
        </div>

        {section !== 'templates' && (
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={section === 'history' ? 'Search history...' : 'Search open tabs...'}
              className="w-full rounded-md border border-theme bg-canvas py-1.5 pl-8 pr-2.5 text-xs text-primary placeholder:text-muted focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Main Scrollable List */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {section === 'history' && (
          <>
            <div className="mb-1.5 flex items-center justify-between px-1.5">
              <span className="text-[11px] font-medium text-muted tabular-nums">
                {filteredHistory.length} cached file{filteredHistory.length === 1 ? '' : 's'}
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-[11px] text-muted hover:text-rose-500 transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {filteredHistory.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <Clock className="mx-auto h-6 w-6 text-muted/60" />
                <p className="mt-2 text-xs font-medium text-secondary">
                  {history.length === 0 ? 'No cached files yet' : 'No matching files'}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Files you open or save with <kbd className="rounded border border-theme bg-canvas px-1 font-mono text-[10px]">Ctrl+S</kbd> appear here once per file.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredHistory.map((entry) => {
                  const time = new Date(entry.savedAt).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const date = new Date(entry.savedAt).toLocaleDateString('en-US', {
                    day: '2-digit',
                    month: 'short',
                  });
                  return (
                    <div
                      key={entry.id}
                      className="group rounded-md border border-transparent p-2 hover:border-theme hover:bg-canvas transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-medium text-primary">
                            {entry.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted tabular-nums">
                            <span>{date} {time}</span>
                            <span aria-hidden="true">·</span>
                            <span>{REASON_LABELS[entry.reason]}</span>
                          </div>
                          <div className="mt-0.5 text-[10.5px] text-muted tabular-nums">
                            {entry.wordCount} words · {entry.charCount} chars
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRestoreHistory(entry, 'newTab')}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-theme bg-elevated px-2 py-1 text-[11px] font-medium text-primary hover:bg-active transition-colors cursor-pointer whitespace-nowrap"
                          title="Open this cached file in a tab"
                        >
                          <ArchiveRestore className="h-3 w-3" />
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onRestoreHistory(entry, 'replaceCurrent')}
                          className="rounded border border-theme bg-canvas px-2 py-1 text-[11px] text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
                          title="Replace the active tab content"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHistory(entry.id)}
                          className="rounded p-1 text-muted hover:bg-elevated hover:text-rose-500 transition-colors cursor-pointer"
                          title="Remove from history"
                          aria-label="Remove from history"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {section === 'docs' && (
          <div className="space-y-1">
            {filteredTabs.map((tab) => {
              const active = tab.id === activeTabId;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-theme bg-canvas text-primary'
                      : 'border-transparent text-secondary hover:bg-elevated hover:text-primary'
                  }`}
                >
                  <FileText className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-accent' : 'text-muted'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-medium">{tab.title}</span>
                      {tab.isDirty && (
                        <span className="text-[11px] font-bold text-amber-500" title="Unsaved changes">•</span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-muted tabular-nums">
                      Updated {new Date(tab.updatedAt).toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit'})}
                    </div>
                  </div>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onNewTab()}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-theme px-2.5 py-2 text-xs font-medium text-secondary hover:bg-canvas hover:text-primary transition-colors cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New Document Tab
            </button>
          </div>
        )}

        {section === 'templates' && (
          <div className="space-y-1.5">
            <p className="px-1.5 pb-1 text-[11px] text-muted">
              Pick a starter template to open instantly in a new tab.
            </p>
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onNewTab(tpl.title, tpl.content)}
                className="flex w-full items-start gap-2.5 rounded-md border border-theme-subtle bg-canvas p-2.5 text-left hover:border-theme hover:bg-elevated transition-colors cursor-pointer"
              >
                <FilePlus2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-primary">{tpl.name}</div>
                  <div className="mt-0.5 truncate font-mono text-[10.5px] text-muted">{tpl.title}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer Backup / Restore Local Session */}
      <div className="shrink-0 border-t border-theme p-2.5">
        <div className="mb-1.5 text-[10.5px] font-medium text-muted">
          Local Session Backup (JSON)
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-theme bg-canvas px-2 py-1.5 text-[11px] font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3 w-3" />
            Export
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-theme bg-canvas px-2 py-1.5 text-[11px] font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
        </div>
        <input
          ref={backupInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportBackup(file);
            e.target.value = '';
          }}
        />
      </div>
    </aside>
  );
}
