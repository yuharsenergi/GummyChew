export type ThemeMode = 'dark' | 'light';

export type ThemePresetId =
  | 'obsidian-ink'
  | 'midnight-code'
  | 'forest-night'
  | 'crisp-paper'
  | 'warm-sepia'
  | 'soft-slate';

export type AccentId =
  | 'indigo'
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet';

export type PreviewFontFamily = 'sans' | 'serif' | 'mono';

export type ViewMode = 'split' | 'editor' | 'preview';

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
  zoom: number;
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
