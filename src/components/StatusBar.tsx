import {CheckCircle2, Clock3, HardDriveDownload, WifiOff} from 'lucide-react';
import {getThemePreset} from '../data/themes';
import {CursorStats, ThemeConfig} from '../types/workspace';

interface StatusBarProps {
  cursor: CursorStats;
  wordCount: number;
  charCount: number;
  isDirty: boolean;
  lastSavedAt: number;
  isOnline: boolean;
  themeConfig: ThemeConfig;
  onOpenTheme: () => void;
  onOpenShortcuts: () => void;
}

export function StatusBar({
  cursor,
  wordCount,
  charCount,
  isDirty,
  lastSavedAt,
  isOnline,
  themeConfig,
  onOpenTheme,
  onOpenShortcuts,
}: StatusBarProps) {
  const preset = getThemePreset(themeConfig.presetId);
  const timeText = new Date(lastSavedAt).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <footer className="flex h-7 shrink-0 items-center justify-between gap-4 border-t border-theme bg-surface px-3 text-[11px] text-secondary select-none overflow-x-auto">
      <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
        <span className="inline-flex items-center gap-1.5 font-medium">
          {isDirty ? (
            <>
              <Clock3 className="h-3 w-3 text-amber-500" />
              <span className="text-amber-500">Unsaved changes</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              <span>Saved {timeText}</span>
            </>
          )}
        </span>

        <span aria-hidden="true" className="text-muted">·</span>

        <span className="inline-flex items-center gap-1 text-muted">
          {isOnline ? (
            <>
              <HardDriveDownload className="h-3 w-3" />
              <span>Local Cache Ready</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3 w-3 text-amber-500" />
              <span>Offline Mode</span>
            </>
          )}
        </span>
      </div>

      <div className="flex items-center gap-3 font-mono tabular-nums whitespace-nowrap shrink-0">
        <span>
          Ln {cursor.line}, Col {cursor.col}
          {cursor.selectionLength > 0 ? ` (${cursor.selectionLength} selected)` : ''}
        </span>
        <span aria-hidden="true" className="text-muted">·</span>
        <span>{wordCount} words</span>
        <span aria-hidden="true" className="text-muted">·</span>
        <span>{charCount} chars</span>
        <span aria-hidden="true" className="text-muted">·</span>
        <span>{cursor.lineCount} lines</span>
        <span aria-hidden="true" className="text-muted hidden sm:inline">·</span>
        <span className="hidden sm:inline text-muted">UTF-8</span>
        <span aria-hidden="true" className="text-muted hidden md:inline">·</span>
        <button
          type="button"
          onClick={onOpenTheme}
          className="hidden md:inline font-sans text-secondary hover:text-primary transition-colors cursor-pointer"
          title="Change theme"
        >
          {preset.name}
        </button>
        <span aria-hidden="true" className="text-muted hidden lg:inline">·</span>
        <button
          type="button"
          onClick={onOpenShortcuts}
          className="hidden lg:inline font-sans text-secondary hover:text-primary transition-colors cursor-pointer"
          title="View keyboard shortcuts"
        >
          Shortcuts
        </button>
      </div>
    </footer>
  );
}
