import {Download, FileX2, Keyboard, Palette, Trash2, X} from 'lucide-react';
import {useMemo} from 'react';
import {getLocalStorageUsageBytes} from '../utils/storage';

interface SettingsModalProps {
  open: boolean;
  tabCount: number;
  historyCount: number;
  onExportBackup: () => void;
  onOpenTheme: () => void;
  onOpenShortcuts: () => void;
  onRequestClearTabsOnly: () => void;
  onRequestResetAll: () => void;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function SettingsModal({
  open,
  tabCount,
  historyCount,
  onExportBackup,
  onOpenTheme,
  onOpenShortcuts,
  onRequestClearTabsOnly,
  onRequestResetAll,
  onClose,
}: SettingsModalProps) {
  const storageBytes = useMemo(() => {
    if (!open) return 0;
    return getLocalStorageUsageBytes();
  }, [open, tabCount, historyCount]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-theme bg-surface text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-theme px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-primary">Settings</h2>
            <p className="text-xs text-muted">Manage your local browser session and preferences.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-muted hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Quick Links */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTheme();
              }}
              className="flex items-center justify-center gap-2 rounded-md border border-theme bg-canvas px-3 py-2 text-xs font-medium text-primary hover:bg-elevated transition-colors cursor-pointer"
            >
              <Palette className="h-3.5 w-3.5 text-accent" />
              Theme &amp; Font
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShortcuts();
              }}
              className="flex items-center justify-center gap-2 rounded-md border border-theme bg-canvas px-3 py-2 text-xs font-medium text-primary hover:bg-elevated transition-colors cursor-pointer"
            >
              <Keyboard className="h-3.5 w-3.5 text-secondary" />
              Shortcuts
            </button>
          </div>

          {/* Local Session Summary */}
          <div className="rounded-md border border-theme bg-canvas p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary">Browser Session Data</span>
              <span className="font-mono text-[11px] tabular-nums text-muted">
                {formatBytes(storageBytes)}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-secondary tabular-nums">
              <span>{tabCount} open tabs</span>
              <span aria-hidden="true" className="text-muted">·</span>
              <span>{historyCount} history snapshots</span>
              <span aria-hidden="true" className="text-muted">·</span>
              <span>Auto-save 1m</span>
            </div>
            <button
              type="button"
              onClick={onExportBackup}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-theme bg-elevated px-3 py-1.5 text-xs font-medium text-primary hover:bg-active transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Session Backup (JSON)
            </button>
          </div>

          {/* Clear Browser Cache (2 Options) */}
          <div className="rounded-md border border-rose-500/35 bg-rose-500/5 p-3.5">
            <div className="text-xs font-semibold text-rose-500">Clear Session Cache</div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-secondary">
              Remove only saved tabs &amp; history while keeping your theme, or reset everything back to defaults.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestClearTabsOnly();
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-amber-500/45 bg-canvas px-3 py-1.5 text-xs font-medium text-amber-500 hover:bg-amber-500/10 transition-colors cursor-pointer"
              >
                <FileX2 className="h-3.5 w-3.5" />
                Clear Data Only
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestResetAll();
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Reset All &amp; Clear Cache
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-theme px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-theme bg-canvas px-4 py-1.5 text-xs font-medium text-primary hover:bg-elevated transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
