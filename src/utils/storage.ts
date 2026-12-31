import {DEFAULT_THEME_CONFIG} from '../data/themes';
import {createInitialTabs} from '../data/starterDocs';
import {AutoSaveConfig, HistoryEntry, MarkdownTab, SplitDirection, ThemeConfig, ViewMode} from '../types/workspace';

const STORAGE_KEYS = {
  TABS: 'markdock:v3:tabs',
  ACTIVE_TAB: 'markdock:v3:activeTab',
  HISTORY: 'markdock:v2:history',
  THEME: 'markdock:v2:theme',
  VIEW_MODE: 'markdock:v2:viewMode',
  SIDEBAR_OPEN: 'markdock:v3:sidebarOpen',
  SPLIT_RATIO: 'markdock:v2:splitRatio',
  SPLIT_DIRECTION: 'markdock:v3:splitDirection',
  LAST_SYNC: 'markdock:v2:lastSync',
  AUTOSAVE: 'markdock:v3:autosave',
} as const;

export const DEFAULT_AUTO_SAVE_CONFIG: AutoSaveConfig = {
  enabled: false,
  intervalMinutes: 1,
};

export function getHistoryFileKey(entry: {
  sourceFileName?: string;
  title: string;
}): string {
  const key = (entry.sourceFileName || entry.title || '').trim().toLowerCase();
  return key || entry.title.toLowerCase();
}

export function deduplicateHistoryEntries(entries: HistoryEntry[]): HistoryEntry[] {
  const sorted = [...entries].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  const seen = new Set<string>();
  const result: HistoryEntry[] = [];
  for (const item of sorted) {
    const key = getHistoryFileKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result.slice(0, 80);
}

export interface WorkspaceBackup {
  app: 'MarkDock';
  version: 1;
  exportedAt: number;
  tabs: MarkdownTab[];
  activeTabId: string;
  history: HistoryEntry[];
  theme: ThemeConfig;
}

export function countDocumentStats(content: string): {words: number; chars: number; lines: number} {
  const trimmed = content.trim();
  const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
  const chars = content.length;
  const lines = content.length === 0 ? 1 : content.split('\n').length;
  return {words, chars, lines};
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadTabs(): MarkdownTab[] {
  const stored = safeParse<MarkdownTab[] | null>(localStorage.getItem(STORAGE_KEYS.TABS), null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return createInitialTabs();
}

export function saveTabs(tabs: MarkdownTab[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TABS, JSON.stringify(tabs));
    localStorage.setItem(STORAGE_KEYS.LAST_SYNC, String(Date.now()));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadActiveTabId(tabs: MarkdownTab[]): string {
  const stored = localStorage.getItem(STORAGE_KEYS.ACTIVE_TAB);
  if (stored && tabs.some((t) => t.id === stored)) {
    return stored;
  }
  return tabs[0]?.id || '';
}

export function saveActiveTabId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TAB, id);
  } catch {
    // ignore
  }
}

export function loadHistory(): HistoryEntry[] {
  const stored = safeParse<HistoryEntry[]>(localStorage.getItem(STORAGE_KEYS.HISTORY), []);
  return Array.isArray(stored) ? deduplicateHistoryEntries(stored) : [];
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    // Keep one latest snapshot per unique file (capped at 80 files)
    const capped = deduplicateHistoryEntries(entries);
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(capped));
  } catch {
    // Fallback: shrink history if storage is tight
    try {
      localStorage.setItem(
        STORAGE_KEYS.HISTORY,
        JSON.stringify(deduplicateHistoryEntries(entries).slice(0, 25))
      );
    } catch {
      // ignore
    }
  }
}

export function loadThemeConfig(): ThemeConfig {
  const stored = safeParse<Partial<ThemeConfig>>(localStorage.getItem(STORAGE_KEYS.THEME), {});
  const legacyZoom =
    typeof stored.zoom === 'number' && Number.isFinite(stored.zoom) ? stored.zoom : 100;
  return {
    ...DEFAULT_THEME_CONFIG,
    ...stored,
    editorZoom:
      typeof stored.editorZoom === 'number' && Number.isFinite(stored.editorZoom)
        ? Math.min(200, Math.max(70, stored.editorZoom))
        : Math.min(200, Math.max(70, legacyZoom)),
    previewZoom:
      typeof stored.previewZoom === 'number' && Number.isFinite(stored.previewZoom)
        ? Math.min(200, Math.max(70, stored.previewZoom))
        : Math.min(200, Math.max(70, legacyZoom)),
  };
}

export function loadAutoSaveConfig(): AutoSaveConfig {
  const stored = safeParse<Partial<AutoSaveConfig>>(localStorage.getItem(STORAGE_KEYS.AUTOSAVE), {});
  const interval = Number(stored.intervalMinutes);
  const validInterval =
    interval >= 1 && interval <= 5
      ? (Math.round(interval) as 1 | 2 | 3 | 4 | 5)
      : DEFAULT_AUTO_SAVE_CONFIG.intervalMinutes;
  return {
    enabled:
      typeof stored.enabled === 'boolean' ? stored.enabled : DEFAULT_AUTO_SAVE_CONFIG.enabled,
    intervalMinutes: validInterval,
  };
}

export function saveAutoSaveConfig(config: AutoSaveConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.AUTOSAVE, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function saveThemeConfig(config: ThemeConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function loadViewMode(): ViewMode {
  const stored = localStorage.getItem(STORAGE_KEYS.VIEW_MODE);
  if (stored === 'split' || stored === 'editor' || stored === 'preview') {
    return stored;
  }
  return 'split';
}

export function saveViewMode(mode: ViewMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.VIEW_MODE, mode);
  } catch {
    // ignore
  }
}

export function loadSidebarOpen(): boolean {
  const stored = localStorage.getItem(STORAGE_KEYS.SIDEBAR_OPEN);
  if (stored === null) return false;
  return stored === 'true';
}

export function saveSidebarOpen(open: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SIDEBAR_OPEN, String(open));
  } catch {
    // ignore
  }
}

export function loadSplitRatio(): number {
  const stored = Number(localStorage.getItem(STORAGE_KEYS.SPLIT_RATIO));
  if (Number.isFinite(stored) && stored >= 22 && stored <= 78) {
    return stored;
  }
  return 50;
}

export function saveSplitRatio(ratio: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SPLIT_RATIO, String(Math.round(ratio * 10) / 10));
  } catch {
    // ignore
  }
}

export function loadSplitDirection(): SplitDirection {
  const stored = localStorage.getItem(STORAGE_KEYS.SPLIT_DIRECTION);
  if (stored === 'vertical' || stored === 'horizontal') {
    return stored;
  }
  return 'horizontal';
}

export function saveSplitDirection(direction: SplitDirection): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SPLIT_DIRECTION, direction);
  } catch {
    // ignore
  }
}

export function getLastSyncTime(): number | null {
  const raw = localStorage.getItem(STORAGE_KEYS.LAST_SYNC);
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function hasSavedSession(): boolean {
  return Boolean(localStorage.getItem(STORAGE_KEYS.TABS));
}

export function createBackupObject(
  tabs: MarkdownTab[],
  activeTabId: string,
  history: HistoryEntry[],
  theme: ThemeConfig
): WorkspaceBackup {
  return {
    app: 'MarkDock',
    version: 1,
    exportedAt: Date.now(),
    tabs,
    activeTabId,
    history,
    theme,
  };
}

export function getLocalStorageUsageBytes(): number {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('markdock:')) continue;
      const val = localStorage.getItem(key) || '';
      total += (key.length + val.length) * 2;
    }
  } catch {
    // ignore
  }
  return total;
}

export async function clearSessionAndCache(): Promise<void> {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('markdock:')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }

  try {
    if ('caches' in window) {
      const cacheNames = await window.caches.keys();
      await Promise.all(cacheNames.map((name) => window.caches.delete(name)));
    }
  } catch {
    // ignore
  }
}

export function clearTabsAndHistoryOnly(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.TABS);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_TAB);
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
    localStorage.removeItem(STORAGE_KEYS.LAST_SYNC);
  } catch {
    // ignore
  }
}
