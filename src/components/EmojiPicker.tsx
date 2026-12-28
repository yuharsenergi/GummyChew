import {Search, X} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {
  EMOJI_CATALOG,
  EmojiSymbolItem,
  SYMBOL_CATEGORIES,
  SymbolCategory,
} from '../data/emojiCatalog';

interface EmojiPickerProps {
  open: boolean;
  anchorRect: DOMRect | null;
  onInsert: (text: string) => void;
  onClose: () => void;
}

export function EmojiPicker({open, anchorRect, onInsert, onClose}: EmojiPickerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | SymbolCategory>('all');
  const [insertMode, setInsertMode] = useState<'char' | 'entity'>('char');
  const [hovered, setHovered] = useState<EmojiSymbolItem | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => searchRef.current?.focus(), 20);
    } else {
      setQuery('');
      setHovered(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    // Use setTimeout so the opening click itself doesn't immediately close the popover
    const id = window.setTimeout(() => {
      document.addEventListener('mousedown', handlePointerDown);
    }, 0);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EMOJI_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.char.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        (item.entity?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [query, category]);

  if (!open) return null;

  const panelWidth = 340;
  const maxTop = Math.max(12, window.innerHeight - 380);
  const top = anchorRect ? Math.min(anchorRect.bottom + 6, maxTop) : 96;
  const left = anchorRect
    ? Math.max(12, Math.min(anchorRect.left, window.innerWidth - panelWidth - 12))
    : 120;

  const handleSelect = (item: EmojiSymbolItem) => {
    if (insertMode === 'entity' && item.entity) {
      onInsert(item.entity);
    } else {
      onInsert(item.char);
    }
    onClose();
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Emoji and Symbols Picker"
      style={{top, left, width: panelWidth}}
      className="fixed z-50 flex max-h-[368px] flex-col overflow-hidden rounded-lg border border-theme bg-surface text-primary shadow-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-theme px-3 py-2">
        <span className="text-xs font-semibold text-primary">Emoji &amp; Symbols</span>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded border border-theme bg-canvas p-0.5 text-[10.5px]">
            <button
              type="button"
              onClick={() => setInsertMode('char')}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
                insertMode === 'char'
                  ? 'bg-elevated text-primary'
                  : 'text-muted hover:text-primary'
              }`}
              title="Insert raw character (e.g. ©)"
            >
              Char
            </button>
            <button
              type="button"
              onClick={() => setInsertMode('entity')}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
                insertMode === 'entity'
                  ? 'bg-elevated text-primary'
                  : 'text-muted hover:text-primary'
              }`}
              title="Insert Markdown/HTML entity code (e.g. &copy;)"
            >
              Code
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-0.5 text-muted hover:bg-elevated hover:text-primary cursor-pointer"
            aria-label="Close picker"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Search + Category Tabs */}
      <div className="border-b border-theme-subtle p-2 space-y-1.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search copyright, &copy;, arrow, check..."
            className="w-full rounded-md border border-theme bg-canvas py-1 pl-8 pr-2.5 text-xs text-primary placeholder:text-muted focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-0.5 overflow-x-auto">
          {SYMBOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                category === cat.id
                  ? 'bg-accent-soft text-accent'
                  : 'text-muted hover:bg-elevated hover:text-primary'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted">
            No matching emoji or symbol found.
          </div>
        ) : (
          <div className="grid grid-cols-8 gap-1">
            {filtered.map((item) => (
              <button
                key={`${item.category}-${item.name}`}
                type="button"
                onClick={() => handleSelect(item)}
                onMouseEnter={() => setHovered(item)}
                onFocus={() => setHovered(item)}
                title={item.entity ? `${item.name} (${item.entity})` : item.name}
                className="flex h-8 w-full items-center justify-center rounded border border-transparent text-base hover:border-theme hover:bg-elevated transition-colors cursor-pointer"
              >
                {item.char}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live Preview Footer */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-theme bg-canvas px-3 text-[11px]">
        {hovered ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base leading-none">{hovered.char}</span>
              <span className="truncate font-medium text-primary">{hovered.name}</span>
            </div>
            {hovered.entity ? (
              <code className="shrink-0 rounded border border-theme bg-elevated px-1.5 py-0.5 font-mono text-[10.5px] text-accent">
                {hovered.entity}
              </code>
            ) : (
              <span className="shrink-0 text-muted">Raw char</span>
            )}
          </>
        ) : (
          <span className="text-muted">
            {insertMode === 'entity'
              ? 'Code mode inserts HTML/Markdown entities (e.g. &copy;).'
              : 'Hover an item to inspect its Markdown/HTML entity code.'}
          </span>
        )}
      </div>
    </div>
  );
}
