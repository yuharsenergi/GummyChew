export type ThemeMode = 'dark' | 'light';

export type ThemePresetId =
  | 'obsidian-ink'
  | 'midnight-code'
  | 'forest-night'
  | 'colorblind-dark'
  | 'crisp-paper'
  | 'warm-sepia'
  | 'soft-slate'
  | 'colorblind-light';

export type AccentId =
  | 'indigo'
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet';

export type PreviewFontFamily = 'sans' | 'serif' | 'mono';

export type ViewMode = 'split' | 'editor' | 'preview';

export type SplitDirection = 'horizontal' | 'vertical';

export interface CustomThemeColors {
  enabled: boolean;
  bgCanvas?: string;
  bgSurface?: string;
  editorBg?: string;
  textPrimary?: string;
  textSecondary?: string;
  accent?: string;
}

export interface AutoSaveConfig {
  enabled: boolean;
  intervalMinutes: 1 | 2 | 3 | 4 | 5;
}

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  mode: ThemeMode;
  description: string;
  vars: Record<string, string>;
  previewSwatches: [string, string, string];
}

export interface AccentPreset {
  id: AccentId;
  name: string;
  hex: string;
  hover: string;
  soft: string;
}

export interface ThemeConfig {
  mode: ThemeMode;
  presetId: ThemePresetId;
  accentId: AccentId;
  editorFontSize: number;
  previewFontSize: number;
  previewFontFamily: PreviewFontFamily;
  lineHeight: number;
  tabSize: 2 | 4;
  wordWrap: boolean;
  showLineNumbers: boolean;
  syncScroll: boolean;
  /** @deprecated kept optional to migrate legacy zoom preference */
  zoom?: number;
  editorZoom: number;
  previewZoom: number;
  customColors?: CustomThemeColors;
}

export interface MarkdownTab {
  id: string;
  title: string;
  content: string;
  isDirty: boolean;
  createdAt: number;
  updatedAt: number;
  lastSavedAt: number;
  sourceFileName?: string;
}

export interface HistoryEntry {
  id: string;
  tabId: string;
  title: string;
  content: string;
  savedAt: number;
  reason: 'manual' | 'auto' | 'import' | 'snapshot';
  wordCount: number;
  charCount: number;
  sourceFileName?: string;
}

export interface CursorStats {
  line: number;
  col: number;
  selectionLength: number;
  lineCount: number;
  canUndo: boolean;
  canRedo: boolean;
}

export interface PdfExportOptions {
  paperSize: 'a4' | 'letter';
  orientation: 'portrait' | 'landscape';
  colorScheme: 'light' | 'current';
  includeHeader: boolean;
  margin: 'compact' | 'normal' | 'wide';
  scale: number;
  fitToPage: boolean;
}
