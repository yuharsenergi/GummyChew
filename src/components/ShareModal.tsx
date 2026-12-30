import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Radio,
  Share2,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  SAFE_URL_LENGTH_WARN,
  buildLivePreviewUrl,
  buildStaticShareUrl,
} from '../utils/shareLink';

interface ShareModalProps {
  open: boolean;
  tabId: string;
  title: string;
  content: string;
  themeMode: 'dark' | 'light';
  onDownloadHtml: () => void;
  onClose: () => void;
}

export function ShareModal({
  open,
  tabId,
  title,
  content,
  themeMode,
  onDownloadHtml,
  onClose,
}: ShareModalProps) {
  const [copiedTarget, setCopiedTarget] = useState<'static' | 'live' | null>(null);

  const staticUrl = useMemo(() => {
    if (!open) return '';
    try {
      return buildStaticShareUrl({
        title,
        content,
        mode: themeMode,
        updatedAt: Date.now(),
      });
    } catch {
      return '';
    }
  }, [open, title, content, themeMode]);

  const liveUrl = useMemo(() => {
    if (!open || !tabId) return '';
    return buildLivePreviewUrl(tabId);
  }, [open, tabId]);

  if (!open) return null;

  const isUrlTooLong = staticUrl.length > SAFE_URL_LENGTH_WARN;

  const handleCopy = (url: string, target: 'static' | 'live') => {
    if (!url) return;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedTarget(target);
    window.setTimeout(() => setCopiedTarget(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share Preview"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-theme bg-surface text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-theme px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-primary">Share Preview</h2>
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
          <div className="text-xs text-secondary">
            Sharing <span className="font-mono font-medium text-primary">{title}</span> as a clean read-only preview page.
          </div>

          {/* Static Snapshot Link (works for anyone, any device) */}
          <div className="rounded-md border border-theme bg-canvas p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Link2 className="h-3.5 w-3.5 text-accent" />
                Static Share Link
              </div>
              <span className="text-[11px] text-muted tabular-nums">
                {staticUrl.length.toLocaleString()} chars
              </span>
            </div>
            <p className="text-[11.5px] leading-relaxed text-secondary">
              Send to anyone on any device. The document is compressed directly inside the URL—no server or database needed. If you edit the document, copy a fresh link.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={staticUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 rounded-md border border-theme bg-surface px-2.5 py-1.5 font-mono text-[11px] text-secondary outline-none"
                aria-label="Static share URL"
              />
              <button
                type="button"
                onClick={() => handleCopy(staticUrl, 'static')}
                className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedTarget === 'static' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
              <a
                href={staticUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-md border border-theme bg-elevated p-1.5 text-secondary hover:bg-active hover:text-primary transition-colors"
                title="Open static preview in new tab"
                aria-label="Open static preview in new tab"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            {isUrlTooLong && (
              <div className="flex items-start gap-2 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  This link is quite long and may be truncated by some chat apps or browsers. Consider downloading a standalone HTML file instead.
                </span>
              </div>
            )}
          </div>

          {/* Live Auto-Preview Link (same URL, same browser/device) */}
          <div className="rounded-md border border-theme bg-canvas p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Radio className="h-3.5 w-3.5 text-emerald-500" />
                Live Auto-Preview Link
              </div>
              <span className="text-[11px] text-muted">Same browser</span>
            </div>
            <p className="text-[11.5px] leading-relaxed text-secondary">
              Same URL every time you edit—updates automatically as you type in real time across tabs or windows on this browser.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={liveUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 rounded-md border border-theme bg-surface px-2.5 py-1.5 font-mono text-[11px] text-secondary outline-none"
                aria-label="Live preview URL"
              />
              <button
                type="button"
                onClick={() => handleCopy(liveUrl, 'live')}
                className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-elevated px-3 py-1.5 text-xs font-medium text-primary hover:bg-active transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedTarget === 'live' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-md border border-theme bg-elevated p-1.5 text-secondary hover:bg-active hover:text-primary transition-colors"
                title="Open live preview in new tab"
                aria-label="Open live preview in new tab"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-muted">
            Note: Keeping one permanent URL that auto-updates for <em>other people on different devices</em> requires a cloud database or backend API. Since MarkDock is running without a backend, use Static Share Link or download HTML for external sharing.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-theme px-5 py-3">
          <button
            type="button"
            onClick={onDownloadHtml}
            className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-3 py-1.5 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download HTML
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-elevated px-4 py-1.5 text-xs font-medium text-primary hover:bg-active transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
