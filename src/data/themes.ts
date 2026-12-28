import {AccentPreset, ThemeConfig, ThemePreset} from '../types/workspace';

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'obsidian-ink',
    name: 'Obsidian Ink',
    mode: 'dark',
    description: 'Neutral dark slate inspired by Insomnia',
    previewSwatches: ['#13151a', '#191c23', '#eceff4'],
    vars: {
      '--bg-canvas': '#13151a',
      '--bg-surface': '#191c23',
      '--bg-elevated': '#20242d',
      '--bg-active': '#2a2f3b',
      '--border-color': '#2b303c',
      '--border-subtle': '#222630',
      '--text-primary': '#eceff4',
      '--text-secondary': '#a8b1c2',
      '--text-muted': '#788296',
      '--editor-bg': '#13151a',
      '--editor-gutter': '#171a20',
      '--editor-line-active': 'rgba(255, 255, 255, 0.035)',
      '--editor-selection': 'rgba(99, 102, 241, 0.32)',
      '--hl-bg': '#1b1f27',
      '--hl-text': '#e2e8f0',
      '--hl-comment': '#7f8ca3',
      '--hl-keyword': '#c4b5fd',
      '--hl-string': '#6ee7b7',
      '--hl-number': '#fcd34d',
      '--hl-title': '#7dd3fc',
      '--hl-attr': '#5eead4',
      '--hl-type': '#f9a8d4',
      '--hl-meta': '#94a3b8',
      '--hl-deletion': '#fca5a5',
      '--hl-addition': '#86efac',
    },
  },
  {
    id: 'midnight-code',
    name: 'Midnight Code',
    mode: 'dark',
    description: 'Warm charcoal inspired by Postman Dark',
    previewSwatches: ['#1c1c1c', '#242424', '#e8e8e8'],
    vars: {
      '--bg-canvas': '#1c1c1c',
      '--bg-surface': '#242424',
      '--bg-elevated': '#2d2d2d',
      '--bg-active': '#383838',
      '--border-color': '#363636',
      '--border-subtle': '#2c2c2c',
      '--text-primary': '#ebebeb',
      '--text-secondary': '#b0b0b0',
      '--text-muted': '#808080',
      '--editor-bg': '#1c1c1c',
      '--editor-gutter': '#212121',
      '--editor-line-active': 'rgba(255, 255, 255, 0.04)',
      '--editor-selection': 'rgba(245, 158, 11, 0.28)',
      '--hl-bg': '#252525',
      '--hl-text': '#e5e5e5',
      '--hl-comment': '#8a8a8a',
      '--hl-keyword': '#f9a8d4',
      '--hl-string': '#86efac',
      '--hl-number': '#fdba74',
      '--hl-title': '#93c5fd',
      '--hl-attr': '#67e8f9',
      '--hl-type': '#fde047',
      '--hl-meta': '#a3a3a3',
      '--hl-deletion': '#fca5a5',
      '--hl-addition': '#86efac',
    },
  },
  {
    id: 'forest-night',
    name: 'Forest Night',
    mode: 'dark',
    description: 'Soft charcoal green for low eye strain',
    previewSwatches: ['#111917', '#17221f', '#e5efe9'],
    vars: {
      '--bg-canvas': '#111917',
      '--bg-surface': '#17221f',
      '--bg-elevated': '#1e2c28',
      '--bg-active': '#273934',
      '--border-color': '#283b36',
      '--border-subtle': '#20302b',
      '--text-primary': '#e5efe9',
      '--text-secondary': '#a3b8ae',
      '--text-muted': '#748f82',
      '--editor-bg': '#111917',
      '--editor-gutter': '#151f1c',
      '--editor-line-active': 'rgba(255, 255, 255, 0.035)',
      '--editor-selection': 'rgba(52, 211, 153, 0.25)',
      '--hl-bg': '#182420',
      '--hl-text': '#dce9e2',
      '--hl-comment': '#759184',
      '--hl-keyword': '#a7f3d0',
      '--hl-string': '#fde68a',
      '--hl-number': '#fdba74',
      '--hl-title': '#7dd3fc',
      '--hl-attr': '#6ee7b7',
      '--hl-type': '#f9a8d4',
      '--hl-meta': '#94a3b8',
      '--hl-deletion': '#fca5a5',
      '--hl-addition': '#86efac',
    },
  },
  {
    id: 'crisp-paper',
    name: 'Crisp Paper',
    mode: 'light',
    description: 'Crisp high-contrast white for daylight',
    previewSwatches: ['#ffffff', '#f6f7f9', '#141820'],
    vars: {
      '--bg-canvas': '#ffffff',
      '--bg-surface': '#f6f7f9',
      '--bg-elevated': '#eceef2',
      '--bg-active': '#e2e6ee',
      '--border-color': '#d8dde6',
      '--border-subtle': '#e6eaf0',
      '--text-primary': '#141820',
      '--text-secondary': '#4a5365',
      '--text-muted': '#6c7589',
      '--editor-bg': '#ffffff',
      '--editor-gutter': '#f6f7f9',
      '--editor-line-active': 'rgba(79, 70, 229, 0.055)',
      '--editor-selection': 'rgba(79, 70, 229, 0.2)',
      '--hl-bg': '#f4f6f9',
      '--hl-text': '#1f2937',
      '--hl-comment': '#6b7280',
      '--hl-keyword': '#7c3aed',
      '--hl-string': '#047857',
      '--hl-number': '#b45309',
      '--hl-title': '#1d4ed8',
      '--hl-attr': '#0f766e',
      '--hl-type': '#be185d',
      '--hl-meta': '#4b5563',
      '--hl-deletion': '#dc2626',
      '--hl-addition': '#15803d',
    },
  },
  {
    id: 'warm-sepia',
    name: 'Warm Sepia',
    mode: 'light',
    description: 'Warm paper tone for calm reading',
    previewSwatches: ['#faf6ee', '#f2ece1', '#2d261e'],
    vars: {
      '--bg-canvas': '#faf6ee',
      '--bg-surface': '#f2ece1',
      '--bg-elevated': '#e9e1d2',
      '--bg-active': '#dfd5c3',
      '--border-color': '#d6cbb7',
      '--border-subtle': '#e5dccb',
      '--text-primary': '#2d261e',
      '--text-secondary': '#5e5345',
      '--text-muted': '#817463',
      '--editor-bg': '#faf6ee',
      '--editor-gutter': '#f4eee4',
      '--editor-line-active': 'rgba(130, 95, 45, 0.06)',
      '--editor-selection': 'rgba(180, 120, 40, 0.22)',
      '--hl-bg': '#f0e9dc',
      '--hl-text': '#2f261b',
      '--hl-comment': '#827360',
      '--hl-keyword': '#7c2d12',
      '--hl-string': '#166534',
      '--hl-number': '#b45309',
      '--hl-title': '#1e40af',
      '--hl-attr': '#0f766e',
      '--hl-type': '#9d174d',
      '--hl-meta': '#6b5f50',
      '--hl-deletion': '#b91c1c',
      '--hl-addition': '#15803d',
    },
  },
  {
    id: 'soft-slate',
    name: 'Soft Slate',
    mode: 'light',
    description: 'Cool soft gray for long sessions',
    previewSwatches: ['#f1f4f8', '#e6ebf2', '#172030'],
    vars: {
      '--bg-canvas': '#f1f4f8',
      '--bg-surface': '#e6ebf2',
      '--bg-elevated': '#dce2ec',
      '--bg-active': '#cfd7e4',
      '--border-color': '#c7d0df',
      '--border-subtle': '#d8dfe9',
      '--text-primary': '#172030',
      '--text-secondary': '#425066',
      '--text-muted': '#64738b',
      '--editor-bg': '#f1f4f8',
      '--editor-gutter': '#e9edf4',
      '--editor-line-active': 'rgba(37, 99, 235, 0.06)',
      '--editor-selection': 'rgba(37, 99, 235, 0.2)',
      '--hl-bg': '#e5eaf2',
      '--hl-text': '#1e293b',
      '--hl-comment': '#64748b',
      '--hl-keyword': '#6d28d9',
      '--hl-string': '#047857',
      '--hl-number': '#c2410c',
      '--hl-title': '#1d4ed8',
      '--hl-attr': '#0e7490',
      '--hl-type': '#be185d',
      '--hl-meta': '#475569',
      '--hl-deletion': '#dc2626',
      '--hl-addition': '#15803d',
    },
  },
];

export const ACCENT_PRESETS: AccentPreset[] = [
  {id: 'indigo', name: 'Indigo', hex: '#6366f1', hover: '#818cf8', soft: 'rgba(99, 102, 241, 0.16)'},
  {id: 'cobalt', name: 'Cobalt', hex: '#3b82f6', hover: '#60a5fa', soft: 'rgba(59, 130, 246, 0.16)'},
  {id: 'emerald', name: 'Emerald', hex: '#10b981', hover: '#34d399', soft: 'rgba(16, 185, 129, 0.16)'},
  {id: 'amber', name: 'Amber', hex: '#f59e0b', hover: '#fbbf24', soft: 'rgba(245, 158, 11, 0.16)'},
  {id: 'rose', name: 'Rose', hex: '#f43f5e', hover: '#fb7185', soft: 'rgba(244, 63, 94, 0.16)'},
  {id: 'violet', name: 'Violet', hex: '#8b5cf6', hover: '#a78bfa', soft: 'rgba(139, 92, 246, 0.16)'},
];

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  mode: 'dark',
  presetId: 'obsidian-ink',
  accentId: 'indigo',
  editorFontSize: 13.5,
  previewFontSize: 15,
  previewFontFamily: 'sans',
  lineHeight: 1.65,
  tabSize: 2,
  wordWrap: true,
  showLineNumbers: true,
  syncScroll: true,
  zoom: 100,
};

export function getThemePreset(id: string): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

export function getAccentPreset(id: string): AccentPreset {
  return ACCENT_PRESETS.find((a) => a.id === id) || ACCENT_PRESETS[0];
}

export function applyThemeToDocument(config: ThemeConfig): void {
  const root = document.documentElement;
  const preset = getThemePreset(config.presetId);
  const accent = getAccentPreset(config.accentId);

  if (preset.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  for (const [key, value] of Object.entries(preset.vars)) {
    root.style.setProperty(key, value);
  }

  root.style.setProperty('--accent', accent.hex);
  root.style.setProperty('--accent-hover', accent.hover);
  root.style.setProperty('--accent-soft', accent.soft);

  // Sync browser chrome theme-color meta tag
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', preset.vars['--bg-surface'] || '#14161a');
  }
}
