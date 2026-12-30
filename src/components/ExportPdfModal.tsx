import {
  FileCode2,
  FileText,
  FileType2,
  Loader2,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import {useState} from 'react';
import {PdfExportOptions} from '../types/workspace';

interface ExportPdfModalProps {
  open: boolean;
  documentTitle: string;
  options: PdfExportOptions;
  onChange: (next: PdfExportOptions) => void;
  onPrintPdf: () => void;
  onDownloadHtml: () => void;
  onDownloadOdt: () => Promise<void> | void;
  onDownloadDocx: () => Promise<void> | void;
  onClose: () => void;
}

const SCALE_PRESETS = [70, 85, 100, 120] as const;

export function ExportPdfModal({
  open,
  documentTitle,
  options,
  onChange,
  onPrintPdf,
  onDownloadHtml,
  onDownloadOdt,
  onDownloadDocx,
  onClose,
}: ExportPdfModalProps) {
  const [busyFormat, setBusyFormat] = useState<'odt' | 'docx' | null>(null);
  if (!open) return null;

  const runAsyncExport = async (format: 'odt' | 'docx', fn: () => Promise<void> | void) => {
    setBusyFormat(format);
    try {
      await fn();
    } finally {
      setBusyFormat(null);
    }
  };

  const update = <K extends keyof PdfExportOptions>(key: K, value: PdfExportOptions[K]) => {
    onChange({...options, [key]: value});
  };

  const currentScale = Math.min(150, Math.max(50, options.scale || 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Export Document"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-theme bg-surface text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-theme px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-primary">Export Document</h2>
            <p className="truncate text-xs text-muted max-w-[360px]">{documentTitle}</p>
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
            Export as crisp vector <strong>PDF</strong>, standalone <strong>HTML</strong>, formatted <strong>ODT</strong> (with embedded PlantUML SVG), or Microsoft Word <strong>DOCX</strong> (with embedded PlantUML PNG).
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

          {/* Export Render Zoom / Scale Control */}
          <div className="rounded-md border border-theme bg-canvas p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-secondary">
                Render Zoom / Scale (PDF, HTML, ODT, DOCX)
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-primary">
                {currentScale}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => update('scale', Math.max(50, currentScale - 5))}
                disabled={currentScale <= 50}
                className="rounded border border-theme bg-surface p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 transition-colors cursor-pointer"
                title="Zoom Out Render (-5%)"
                aria-label="Zoom out export render"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={50}
                max={150}
                step={5}
                value={currentScale}
                onChange={(e) => update('scale', Number(e.target.value))}
                className="flex-1 accent-[var(--accent)] cursor-pointer"
                aria-label="Export render scale percentage"
              />
              <button
                type="button"
                onClick={() => update('scale', Math.min(150, currentScale + 5))}
                disabled={currentScale >= 150}
                className="rounded border border-theme bg-surface p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 transition-colors cursor-pointer"
                title="Zoom In Render (+5%)"
                aria-label="Zoom in export render"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => update('scale', 100)}
                disabled={currentScale === 100}
                className="rounded border border-theme bg-surface p-1 text-secondary hover:bg-elevated hover:text-primary disabled:opacity-35 transition-colors cursor-pointer"
                title="Reset to 100%"
                aria-label="Reset export scale"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {SCALE_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => update('scale', pct)}
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                    currentScale === pct
                      ? 'border-[var(--accent)] bg-accent-soft text-accent font-medium'
                      : 'border-theme bg-surface text-muted hover:text-primary'
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  update('fitToPage', true);
                  onChange({
                    ...options,
                    fitToPage: true,
                    scale: options.orientation === 'landscape' ? 95 : 85,
                  });
                }}
                className="ml-auto rounded border border-theme bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
              >
                Fit to {options.paperSize.toUpperCase()}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2.5 text-xs text-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.fitToPage}
                onChange={(e) => update('fitToPage', e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Fit wide text, code lines, tables &amp; images to page width
            </label>

            <label className="flex items-center gap-2.5 text-xs text-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.includeHeader}
                onChange={(e) => update('includeHeader', e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Include document title &amp; export date header
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-theme px-5 py-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={onDownloadHtml}
              className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1.5 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
              title="Export standalone HTML file"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              HTML
            </button>
            <button
              type="button"
              disabled={busyFormat !== null}
              onClick={() => runAsyncExport('odt', onDownloadOdt)}
              className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1.5 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              title="Export OpenDocument Text (.odt) with embedded PlantUML SVG"
            >
              {busyFormat === 'odt' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              ODT
            </button>
            <button
              type="button"
              disabled={busyFormat !== null}
              onClick={() => runAsyncExport('docx', onDownloadDocx)}
              className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1.5 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              title="Export Microsoft Word (.docx) document"
            >
              {busyFormat === 'docx' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileType2 className="h-3.5 w-3.5" />
              )}
              DOCX
            </button>
          </div>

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
