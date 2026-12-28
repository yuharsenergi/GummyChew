import {FileCode2, Printer, X} from 'lucide-react';
import {PdfExportOptions} from '../types/workspace';

interface ExportPdfModalProps {
  open: boolean;
  documentTitle: string;
  options: PdfExportOptions;
  onChange: (next: PdfExportOptions) => void;
  onPrintPdf: () => void;
  onDownloadHtml: () => void;
  onClose: () => void;
}

export function ExportPdfModal({
  open,
  documentTitle,
  options,
  onChange,
  onPrintPdf,
  onDownloadHtml,
  onClose,
}: ExportPdfModalProps) {
  if (!open) return null;

  const update = <K extends keyof PdfExportOptions>(key: K, value: PdfExportOptions[K]) => {
    onChange({...options, [key]: value});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Export to PDF"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-theme bg-surface text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-theme px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-primary">Export PDF (Syntax Highlighting)</h2>
            <p className="truncate text-xs text-muted max-w-[300px]">{documentTitle}</p>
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
          <p className="rounded-md border border-theme-subtle bg-canvas p-3 text-xs leading-relaxed text-secondary">
            Uses your browser&apos;s vector print engine (<span className="font-mono">Save as PDF</span>) completely offline — text stays crisp, selectable, and full code syntax highlighting colors are preserved.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1.5 text-xs font-medium text-secondary">PDF Color Theme</div>
              <div className="grid grid-cols-2 gap-1 rounded-md border border-theme bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => update('colorScheme', 'light')}
                  className={`rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    options.colorScheme === 'light'
                      ? 'bg-elevated text-primary'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => update('colorScheme', 'current')}
                  className={`rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    options.colorScheme === 'current'
                      ? 'bg-elevated text-primary'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  Match Theme
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-secondary">Paper Size</div>
              <div className="grid grid-cols-2 gap-1 rounded-md border border-theme bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => update('paperSize', 'a4')}
                  className={`rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    options.paperSize === 'a4'
                      ? 'bg-elevated text-primary'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => update('paperSize', 'letter')}
                  className={`rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    options.paperSize === 'letter'
                      ? 'bg-elevated text-primary'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  Letter
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-secondary">Orientation</div>
              <div className="grid grid-cols-2 gap-1 rounded-md border border-theme bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => update('orientation', 'portrait')}
                  className={`rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    options.orientation === 'portrait'
                      ? 'bg-elevated text-primary'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  onClick={() => update('orientation', 'landscape')}
                  className={`rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    options.orientation === 'landscape'
                      ? 'bg-elevated text-primary'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  Landscape
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-secondary">Page Margins</div>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-theme bg-canvas p-0.5">
                {(['compact', 'normal', 'wide'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => update('margin', m)}
                    className={`rounded py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      options.margin === m
                        ? 'bg-elevated text-primary'
                        : 'text-muted hover:text-primary'
                    }`}
                  >
                    {m === 'compact' ? 'Tight' : m === 'normal' ? 'Normal' : 'Wide'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-secondary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.includeHeader}
              onChange={(e) => update('includeHeader', e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Include document title &amp; print date header
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-theme px-5 py-3">
          <button
            type="button"
            onClick={onDownloadHtml}
            className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-3 py-1.5 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Download HTML
          </button>

          <button
            type="button"
            onClick={onPrintPdf}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Save as PDF
          </button>
        </div>
      </div>
    </div>
  );
}
