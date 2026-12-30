import {getThemePreset} from '../data/themes';
import {ThemeConfig} from '../types/workspace';
import {renderMarkdownToSafeHtml} from './markdown';
import {PlantUmlConfig} from './plantuml';
import {WorkspaceBackup} from './storage';

export function ensureMdExtension(name: string): string {
  const trimmed = name.trim() || 'Untitled.md';
  if (/\.(md|markdown|txt|mdx)$/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}.md`;
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadMarkdownFile(title: string, content: string): void {
  triggerDownload(content, ensureMdExtension(title), 'text/markdown;charset=utf-8');
}

export function downloadStandaloneHtml(
  title: string,
  content: string,
  theme: ThemeConfig,
  plantUmlConfig?: PlantUmlConfig
): void {
  const preset = getThemePreset(theme.presetId);
  const htmlBody = renderMarkdownToSafeHtml(content, plantUmlConfig);
  const cssVars = Object.entries(preset.vars)
    .map(([k, v]) => `${k}: ${v};`)
    .join('\n      ');

  const doc = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, '&lt;')}</title>
  <style>
    :root {
      ${cssVars}
      --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    body {
      margin: 0;
      padding: 40px 24px;
      background: var(--bg-canvas);
      color: var(--text-primary);
      font-family: var(--font-sans);
      line-height: ${theme.lineHeight};
      font-size: ${theme.previewFontSize}px;
    }
    .container { max-width: 820px; margin: 0 auto; }
    h1, h2, h3, h4 { line-height: 1.3; margin-top: 1.5em; margin-bottom: 0.6em; }
    h1 { font-size: 1.9em; border-bottom: 1px solid var(--border-color); padding-bottom: 0.35em; }
    h2 { font-size: 1.45em; border-bottom: 1px solid var(--border-subtle); padding-bottom: 0.25em; }
    pre { margin: 0; padding: 14px 16px; overflow-x: auto; font-family: var(--font-mono); font-size: 0.88em; }
    code { font-family: var(--font-mono); background: var(--bg-elevated); padding: 0.12em 0.35em; border-radius: 4px; font-size: 0.88em; }
    pre code { background: transparent; padding: 0; }
    .code-block-wrapper { margin: 1.1em 0; border: 1px solid var(--border-color); border-radius: 8px; overflow: hidden; background: var(--hl-bg); }
    .code-block-header { padding: 6px 12px; background: var(--bg-elevated); border-bottom: 1px solid var(--border-subtle); font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); display: flex; justify-content: space-between; }
    .code-copy-btn { display: none; }
    .table-wrapper { overflow-x: auto; border: 1px solid var(--border-color); border-radius: 8px; margin: 1.1em 0; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px 12px; border-bottom: 1px solid var(--border-subtle); text-align: left; }
    th { background: var(--bg-elevated); }
    blockquote { margin: 1em 0; padding: 0.75em 1em; background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: 6px; color: var(--text-secondary); }
    .hljs { color: var(--hl-text); }
    .hljs-comment, .hljs-quote { color: var(--hl-comment); font-style: italic; }
    .hljs-keyword, .hljs-selector-tag, .hljs-literal, .hljs-section { color: var(--hl-keyword); }
    .hljs-string, .hljs-regexp { color: var(--hl-string); }
    .hljs-number, .hljs-symbol, .hljs-meta { color: var(--hl-number); }
    .hljs-title, .hljs-name { color: var(--hl-title); }
    .hljs-attr, .hljs-attribute, .hljs-property, .hljs-variable { color: var(--hl-attr); }
    .hljs-type, .hljs-built_in, .hljs-tag { color: var(--hl-type); }
    .task-item { list-style: none; margin-left: -1.25em; }
  </style>
</head>
<body>
  <article class="container">${htmlBody}</article>
</body>
</html>`;

  const base = title.replace(/\.(md|markdown|txt|mdx)$/i, '').trim() || 'document';
  triggerDownload(doc, `${base}.html`, 'text/html;charset=utf-8');
}

export function downloadWorkspaceBackup(backup: WorkspaceBackup): void {
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(
    JSON.stringify(backup, null, 2),
    `markdock-backup-${stamp}.json`,
    'application/json;charset=utf-8'
  );
}

export function readLocalTextFile(file: File): Promise<{name: string; content: string}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({name: file.name, content: typeof reader.result === 'string' ? reader.result : ''});
    };
    reader.onerror = () => reject(new Error('Failed to read local file.'));
    reader.readAsText(file, 'utf-8');
  });
}
