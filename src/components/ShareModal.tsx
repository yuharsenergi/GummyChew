import {
  AlertTriangle,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {
  SAFE_URL_LENGTH_WARN,
  StoredShareRef,
  buildShortShareUrl,
  buildStaticShareUrl,
  checkShareApiAvailable,
  copyTextToClipboard,
  createShortShare,
  deleteShortShare,
  getStoredShareRef,
  removeStoredShareRef,
  saveStoredShareRef,
  updateShortShare,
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
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [shareRef, setShareRef] = useState<StoredShareRef | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{text: string; tone: 'ok' | 'err'} | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [showHashFallback, setShowHashFallback] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    setCopyState('idle');
    setShareRef(getStoredShareRef(tabId));
    let cancelled = false;
    setApiStatus('checking');
    checkShareApiAvailable().then((ok) => {
      if (cancelled) return;
      setApiStatus(ok ? 'online' : 'offline');
      setShowHashFallback(!ok);
    });
    return () => {
      cancelled = true;
    };
  }, [open, tabId]);

  const shortUrl = useMemo(() => (shareRef ? buildShortShareUrl(shareRef.id) : ''), [shareRef]);

  const staticHashUrl = useMemo(() => {
    if (!open || (!showHashFallback && apiStatus === 'online')) return '';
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
  }, [open, showHashFallback, apiStatus, title, content, themeMode]);

  if (!open) return null;

  const isHashTooLong = staticHashUrl.length > SAFE_URL_LENGTH_WARN;

  const handleCopy = async (url: string) => {
    if (!url) return;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 1800);
    } else {
      inputRef.current?.focus();
      inputRef.current?.select();
      setCopyState('failed');
      window.setTimeout(() => setCopyState('idle'), 2800);
    }
  };

  const handleCreateOrUpdate = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      if (shareRef) {
        try {
          const {updatedAt} = await updateShortShare(shareRef.id, shareRef.editToken, {
            title,
            content,
            mode: themeMode,
          });
          const next = {...shareRef, updatedAt};
          setShareRef(next);
          saveStoredShareRef(tabId, next);
          setStatusMsg({text: 'Updated! Same short link now shows the latest version.', tone: 'ok'});
        } catch (err) {
          // If the old DB entry no longer exists (e.g. DB reset), create a fresh link
          const msg = err instanceof Error ? err.message : '';
          if (msg.toLowerCase().includes('not found')) {
            const created = await createShortShare({title, content, mode: themeMode});
            setShareRef(created);
            saveStoredShareRef(tabId, created);
            setStatusMsg({text: 'Previous link was missing; created a new short link.', tone: 'ok'});
          } else {
            throw err;
          }
        }
      } else {
        const created = await createShortShare({title, content, mode: themeMode});
        setShareRef(created);
        saveStoredShareRef(tabId, created);
        setStatusMsg({text: 'Short link created and saved to local SQLite.', tone: 'ok'});
      }
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Failed to save to SQLite server.',
        tone: 'err',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteShortLink = async () => {
    if (!shareRef) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await deleteShortShare(shareRef.id, shareRef.editToken);
      removeStoredShareRef(tabId);
      setShareRef(null);
      setStatusMsg({text: 'Short link deleted from SQLite.', tone: 'ok'});
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Failed to delete short link.',
        tone: 'err',
      });
    } finally {
      setBusy(false);
    }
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
            Share <span className="font-mono font-medium text-primary">{title}</span> as a clean read-only preview page.
          </div>

          {/* Primary: SQLite Short Share Link */}
          {apiStatus === 'checking' && (
            <div className="flex items-center gap-2 rounded-md border border-theme bg-canvas p-4 text-xs text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              Checking local SQLite share server...
            </div>
          )}

          {apiStatus === 'online' && (
            <div className="rounded-md border border-theme bg-canvas p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Database className="h-3.5 w-3.5 text-accent" />
                  Short Link (Local SQLite)
                </div>
                {shareRef && (
                  <span className="font-mono text-[11px] text-muted">ID: {shareRef.id}</span>
                )}
              </div>

              <p className="text-[11.5px] leading-relaxed text-secondary">
                Stores the document in your server&apos;s local <span className="font-mono">shares.db</span> SQLite file so the URL stays short. Whenever you edit, click <strong>Update Same Link</strong>—the URL never changes.
              </p>

              {shareRef ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      readOnly
                      value={shortUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="min-w-0 flex-1 rounded-md border border-theme bg-surface px-2.5 py-1.5 font-mono text-xs text-primary outline-none"
                      aria-label="Short share URL"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(shortUrl)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copyState === 'copied' ? (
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
                      href={shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-md border border-theme bg-elevated p-1.5 text-secondary hover:bg-active hover:text-primary transition-colors"
                      title="Open short preview in new tab"
                      aria-label="Open short preview in new tab"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCreateOrUpdate}
                      className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-elevated px-3 py-1.5 text-xs font-medium text-primary hover:bg-active disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5 text-accent" />
                      )}
                      Update Same Link
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDeleteShortLink}
                      className="inline-flex items-center gap-1 rounded-md border border-red-500/30 px-2.5 py-1.5 text-xs font-medium text-red-500 hover:bg-red-500/10 disabled:opacity-50 transition-colors cursor-pointer"
                      title="Delete this short link from SQLite"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateOrUpdate}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Database className="h-3.5 w-3.5" />
                  )}
                  Create Short Link
                </button>
              )}

              {statusMsg && (
                <p
                  className={`text-[11px] ${
                    statusMsg.tone === 'err'
                      ? 'text-red-500'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {statusMsg.text}
                </p>
              )}
            </div>
          )}

          {/* Toggle or automatic fallback for offline URL hash link */}
          {apiStatus === 'online' && !showHashFallback && (
            <button
              type="button"
              onClick={() => setShowHashFallback(true)}
              className="text-[11px] text-muted hover:text-primary underline-offset-2 hover:underline cursor-pointer"
            >
              Need a serverless static URL hash link instead?
            </button>
          )}

          {showHashFallback && (
            <div className="rounded-md border border-theme bg-canvas p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Link2 className="h-3.5 w-3.5 text-secondary" />
                  Offline Static URL Link (No Server)
                </div>
                <span className="text-[11px] text-muted tabular-nums">
                  {staticHashUrl.length.toLocaleString()} chars
                </span>
              </div>
              {apiStatus === 'offline' && (
                <p className="text-[11px] text-amber-600 dark:text-amber-300">
                  Local SQLite API is unreachable right now—showing serverless URL fallback.
                </p>
              )}
              <div className="flex items-center gap-2">
                <input
                  ref={apiStatus !== 'online' ? inputRef : undefined}
                  type="text"
                  readOnly
                  value={staticHashUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-md border border-theme bg-surface px-2.5 py-1.5 font-mono text-[11px] text-secondary outline-none"
                  aria-label="Offline static share URL"
                />
                <button
                  type="button"
                  onClick={() => handleCopy(staticHashUrl)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-elevated px-3 py-1.5 text-xs font-medium text-primary hover:bg-active transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copyState === 'copied' ? (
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
              </div>
              {isHashTooLong && (
                <div className="flex items-start gap-2 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    This URL hash is long and may be truncated by chat apps. Use the SQLite short link or download HTML.
                  </span>
                </div>
              )}
            </div>
          )}

          {copyState === 'failed' && (
            <p className="text-[11px] text-amber-600 dark:text-amber-300">
              Link selected—press <kbd className="font-mono">Ctrl+C</kbd> (or <kbd className="font-mono">⌘+C</kbd>) to copy manually.
            </p>
          )}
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
