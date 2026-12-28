import {Check, Moon, RotateCcw, Sun, X} from 'lucide-react';
import {
  ACCENT_PRESETS,
  DEFAULT_THEME_CONFIG,
  THEME_PRESETS,
} from '../data/themes';
import {PreviewFontFamily, ThemeConfig} from '../types/workspace';

interface ThemeCustomizerProps {
  open: boolean;
  config: ThemeConfig;
  onChange: (next: ThemeConfig) => void;
  onClose: () => void;
}

const FONT_OPTIONS: {id: PreviewFontFamily; label: string}[] = [
  {id: 'sans', label: 'Sans'},
  {id: 'serif', label: 'Serif'},
  {id: 'mono', label: 'Mono'},
];

export function ThemeCustomizer({open, config, onChange, onClose}: ThemeCustomizerProps) {
  if (!open) return null;

  const darkPresets = THEME_PRESETS.filter((p) => p.mode === 'dark');
  const lightPresets = THEME_PRESETS.filter((p) => p.mode === 'light');

  const update = <K extends keyof ThemeConfig>(key: K, value: ThemeConfig[K]) => {
    onChange({...config, [key]: value});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Theme Customization"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-lg border border-theme bg-surface text-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-theme px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-primary">Theme & Editor Customization</h2>
            <p className="text-xs text-muted">All preferences are automatically saved in your local browser.</p>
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
          {/* Quick Mode Switch */}
          <div>
            <div className="mb-2 text-xs font-medium text-secondary">Appearance Mode</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    mode: 'dark',
                    presetId: config.mode === 'dark' ? config.presetId : 'obsidian-ink',
                  })
                }
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  config.mode === 'dark'
                    ? 'border-[var(--accent)] bg-accent-soft text-primary'
                    : 'border-theme bg-canvas text-secondary hover:bg-elevated'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark Mode
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    mode: 'light',
                    presetId: config.mode === 'light' ? config.presetId : 'crisp-paper',
                  })
                }
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  config.mode === 'light'
                    ? 'border-[var(--accent)] bg-accent-soft text-primary'
                    : 'border-theme bg-canvas text-secondary hover:bg-elevated'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light Mode
              </button>
            </div>
          </div>

          {/* Preset Themes */}
          <div>
            <div className="mb-2 text-xs font-medium text-secondary">Dark Theme Presets</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {darkPresets.map((preset) => {
                const active = config.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChange({...config, mode: 'dark', presetId: preset.id})}
                    className={`flex flex-col rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-accent-soft'
                        : 'border-theme bg-canvas hover:bg-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {preset.previewSwatches.map((hex) => (
                          <span
                            key={hex}
                            className="h-3.5 w-3.5 rounded-sm border border-black/15"
                            style={{backgroundColor: hex}}
                          />
                        ))}
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-accent" />}
                    </div>
                    <span className="mt-2 text-xs font-medium text-primary">{preset.name}</span>
                    <span className="text-[11px] text-muted">{preset.description}</span>
                  </button>
                );
              })}
            </div>

            <div className="mb-2 mt-4 text-xs font-medium text-secondary">Light Theme Presets</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {lightPresets.map((preset) => {
                const active = config.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChange({...config, mode: 'light', presetId: preset.id})}
                    className={`flex flex-col rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-accent-soft'
                        : 'border-theme bg-canvas hover:bg-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {preset.previewSwatches.map((hex) => (
                          <span
                            key={hex}
                            className="h-3.5 w-3.5 rounded-sm border border-black/15"
                            style={{backgroundColor: hex}}
                          />
                        ))}
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-accent" />}
                    </div>
                    <span className="mt-2 text-xs font-medium text-primary">{preset.name}</span>
                    <span className="text-[11px] text-muted">{preset.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <div className="mb-2 text-xs font-medium text-secondary">Accent Color</div>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((accent) => {
                const active = config.accentId === accent.id;
                return (
                  <button
                    key={accent.id}
                    type="button"
                    onClick={() => update('accentId', accent.id)}
                    className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-accent-soft text-primary'
                        : 'border-theme bg-canvas text-secondary hover:bg-elevated'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{backgroundColor: accent.hex}}
                    />
                    {accent.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Typography Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-theme pt-4">
            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-secondary">Editor Font Size</span>
                <span className="font-mono tabular-nums text-primary">{config.editorFontSize}px</span>
              </div>
              <input
                type="range"
                min={11}
                max={20}
                step={0.5}
                value={config.editorFontSize}
                onChange={(e) => update('editorFontSize', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-secondary">Preview Font Size</span>
                <span className="font-mono tabular-nums text-primary">{config.previewFontSize}px</span>
              </div>
              <input
                type="range"
                min={12}
                max={21}
                step={0.5}
                value={config.previewFontSize}
                onChange={(e) => update('previewFontSize', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-secondary">Line Height</span>
                <span className="font-mono tabular-nums text-primary">{config.lineHeight.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={1.3}
                max={2.0}
                step={0.05}
                value={config.lineHeight}
                onChange={(e) => update('lineHeight', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>

            <div>
              <div className="mb-1.5 text-xs text-secondary">Preview Font Family</div>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-theme bg-canvas p-0.5">
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => update('previewFontFamily', f.id)}
                    className={`rounded py-1 text-xs font-medium transition-colors cursor-pointer ${
                      config.previewFontFamily === f.id
                        ? 'bg-elevated text-primary'
                        : 'text-muted hover:text-primary'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Editor Toggles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-theme pt-4">
            <button
              type="button"
              onClick={() => update('wordWrap', !config.wordWrap)}
              className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                config.wordWrap
                  ? 'border-[var(--accent)] bg-accent-soft text-primary'
                  : 'border-theme bg-canvas text-secondary hover:bg-elevated'
              }`}
            >
              Word Wrap: {config.wordWrap ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => update('showLineNumbers', !config.showLineNumbers)}
              className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                config.showLineNumbers
                  ? 'border-[var(--accent)] bg-accent-soft text-primary'
                  : 'border-theme bg-canvas text-secondary hover:bg-elevated'
              }`}
            >
              Line Nos: {config.showLineNumbers ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => update('syncScroll', !config.syncScroll)}
              className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                config.syncScroll
                  ? 'border-[var(--accent)] bg-accent-soft text-primary'
                  : 'border-theme bg-canvas text-secondary hover:bg-elevated'
              }`}
            >
              Sync Scroll: {config.syncScroll ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => update('tabSize', config.tabSize === 2 ? 4 : 2)}
              className="rounded-md border border-theme bg-canvas px-2.5 py-2 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer tabular-nums"
            >
              Tab: {config.tabSize} spaces
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-theme px-5 py-3">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_THEME_CONFIG)}
            className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-3 py-1.5 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-accent px-4 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
