import {Check, Copy, Github, HardDrive, X} from 'lucide-react';
import {useState} from 'react';
import {copyTextToClipboard} from '../utils/shareLink';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({open, onClose}: AboutModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyHandle = async () => {
    const ok = await copyTextToClipboard('https://github.com/yuharsenergi/GummyChew');
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="About MarkDock"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-theme bg-surface text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-theme px-5 py-3.5">
          <h2 className="text-sm font-semibold text-primary">About MarkDock</h2>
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
          <div className="flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="MarkDock logo"
              className="h-12 w-12 rounded-lg border border-theme shrink-0"
            />
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-primary">MarkDock</div>
              <div className="text-xs text-muted">
                Offline Markdown Studio · Multi-Tab Workbench
              </div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-secondary">
            A browser-based Markdown editor and live preview built to run <strong>100% offline</strong> with zero external internet requests. All documents, version history, and theme preferences stay stored locally inside <span className="font-mono">localStorage</span> and your browser&apos;s Service Worker cache.
          </p>

          <div className="rounded-md border border-theme bg-canvas p-3.5 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-medium text-muted">
                <Github className="h-3.5 w-3.5 shrink-0" />
                Author Credit
              </div>
              <button
                type="button"
                onClick={handleCopyHandle}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-theme bg-elevated px-2.5 py-1 text-xs font-medium text-primary hover:bg-active transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="mt-1.5 min-w-0">
              <div className="text-sm font-semibold text-primary">GummyChew</div>
              <div className="mt-0.5 w-full overflow-x-auto pb-0.5">
                <a
                  href="https://github.com/yuharsenergi/GummyChew"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block whitespace-nowrap font-mono text-xs text-accent hover:underline"
                >
                  github.com/yuharsenergi/GummyChew
                </a>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-[11.5px] text-muted">
            <HardDrive className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
            <span>
              Local stack: React 19, CodeMirror 6, marked, highlight.js, DOMPurify, Tailwind CSS v4, and Vite PWA Service Worker.
            </span>
          </div>
        </div>

        <div className="flex justify-end border-t border-theme px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-accent px-4 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
