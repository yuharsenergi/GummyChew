import {Keyboard, X} from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Navigation & Editing (VS Code Style)',
    items: [
      {keys: 'Ctrl + X', desc: 'Cut current line (when nothing is selected) or selection'},
      {keys: '↑ / ↓', desc: 'Move cursor between rows up and down'},
      {keys: 'Alt + ↑ / ↓', desc: 'Move active line up or down'},
      {keys: 'Ctrl + D', desc: 'Select next occurrence (multiple mark)'},
      {keys: 'Alt + Click', desc: 'Add multiple cursors manually'},
      {keys: 'Ctrl + Shift + K', desc: 'Delete current line'},
      {keys: 'Ctrl + /', desc: 'Toggle HTML comment on line'},
      {keys: 'Tab / Shift + Tab', desc: 'Indent / outdent lines'},
    ],
  },
  {
    title: 'Search, Replace & History',
    items: [
      {keys: 'Ctrl + F', desc: 'Open Find panel'},
      {keys: 'Ctrl + H', desc: 'Open Find & Replace panel'},
      {keys: 'Ctrl + Z', desc: 'Undo last change'},
      {keys: 'Ctrl + Y / Ctrl + Shift + Z', desc: 'Redo change'},
    ],
  },
  {
    title: 'Markdown Formatting & Workspace',
    items: [
      {keys: 'Ctrl + B', desc: 'Bold text (**bold**)'},
      {keys: 'Ctrl + I', desc: 'Italic text (*italic*)'},
      {keys: 'Ctrl + S', desc: 'Save snapshot to Local History'},
      {keys: 'Alt + N', desc: 'Open a new document tab'},
      {keys: 'Alt + W', desc: 'Close the active document tab'},
      {keys: 'Alt + [ / Alt + ]', desc: 'Switch previous / next document tab'},
      {keys: 'Alt + P / Ctrl + Shift + P', desc: 'Open Export dialog'},
    ],
  },
];

export function ShortcutsModal({open, onClose}: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg border border-theme bg-surface text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-theme px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-primary">Keyboard Shortcuts</h2>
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

        <div className="space-y-5 p-5">
          <p className="rounded-md border border-theme-subtle bg-canvas p-3 text-[11.5px] leading-relaxed text-secondary">
            Browsers reserve <kbd className="rounded border border-theme bg-elevated px-1 font-mono text-[10px]">Ctrl+N</kbd>, <kbd className="rounded border border-theme bg-elevated px-1 font-mono text-[10px]">Ctrl+T</kbd>, and <kbd className="rounded border border-theme bg-elevated px-1 font-mono text-[10px]">Ctrl+W</kbd> for browser tabs/windows. MarkDock uses <kbd className="rounded border border-theme bg-elevated px-1 font-mono text-[10px]">Alt</kbd> shortcuts so tab actions work directly inside any browser.
          </p>
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-xs font-semibold text-secondary">{group.title}</h3>
              <div className="divide-y divide-[var(--border-subtle)] rounded-md border border-theme bg-canvas">
                {group.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-4 px-3 py-2 text-xs"
                  >
                    <span className="text-secondary">{item.desc}</span>
                    <kbd className="shrink-0 whitespace-nowrap rounded border border-theme bg-elevated px-2 py-0.5 font-mono text-[11px] text-primary">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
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
