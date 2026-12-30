import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import {Marked, Renderer} from 'marked';
import {PlantUmlConfig, buildPlantUmlUrl} from './plantuml';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createRenderer(plantUmlConfig?: PlantUmlConfig): Renderer {
  const renderer = new Renderer();

  renderer.code = ({text, lang}) => {
    const language = (lang || '').trim().split(/\s+/)[0].toLowerCase();
    const encoded = encodeURIComponent(text);

    // Handle ```plantuml / ```puml fenced diagrams
    if (language === 'plantuml' || language === 'puml') {
      const diagramUrl = plantUmlConfig ? buildPlantUmlUrl(text, plantUmlConfig) : null;
      if (diagramUrl) {
        return `
          <div class="code-block-wrapper plantuml-wrapper" data-plantuml-url="${escapeHtml(diagramUrl)}">
            <div class="code-block-header">
              <span>plantuml · ${escapeHtml(plantUmlConfig?.format || 'svg')}</span>
              <div class="plantuml-actions">
                <button type="button" class="code-copy-btn plantuml-toggle-btn" aria-label="Toggle PlantUML source">Source</button>
                <button type="button" class="code-copy-btn" data-code="${encoded}" aria-label="Copy PlantUML source">Copy</button>
              </div>
            </div>
            <div class="plantuml-stage">
              <img class="plantuml-img" src="${escapeHtml(diagramUrl)}" alt="PlantUML diagram" loading="lazy" referrerpolicy="no-referrer" />
              <div class="plantuml-error hidden">
                Could not reach PlantUML server (<code>${escapeHtml(plantUmlConfig?.serverUrl || '')}</code>). Showing source instead.
              </div>
            </div>
            <pre class="plantuml-source hidden"><code class="hljs">${escapeHtml(text)}</code></pre>
          </div>
        `;
      }

      return `
        <div class="code-block-wrapper plantuml-wrapper">
          <div class="code-block-header">
            <span>plantuml (disabled)</span>
            <button type="button" class="code-copy-btn" data-code="${encoded}" aria-label="Copy PlantUML source">Copy</button>
          </div>
          <div class="plantuml-disabled-note">
            PlantUML rendering is off. Enable it in <strong>Settings &rarr; PlantUML Server</strong> or <code>markdock.config.ts</code>.
          </div>
          <pre><code class="hljs">${escapeHtml(text)}</code></pre>
        </div>
      `;
    }

    const validLang = language && hljs.getLanguage(language) ? language : '';
    const highlighted = validLang
      ? hljs.highlight(text, {language: validLang, ignoreIllegals: true}).value
      : escapeHtml(text);
    const label = validLang || language || 'plain';

    return `
      <div class="code-block-wrapper">
        <div class="code-block-header">
          <span>${escapeHtml(label)}</span>
          <button type="button" class="code-copy-btn" data-code="${encoded}" aria-label="Copy code">Copy</button>
        </div>
        <pre><code class="hljs${validLang ? ` language-${escapeHtml(validLang)}` : ''}">${highlighted}</code></pre>
      </div>
    `;
  };

  renderer.table = function (token) {
    const headerCells = token.header
      .map((cell) => {
        const align = cell.align ? ` style="text-align:${cell.align}"` : '';
        return `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
      })
      .join('');

    const bodyRows = token.rows
      .map((row) => {
        const cells = row
          .map((cell) => {
            const align = cell.align ? ` style="text-align:${cell.align}"` : '';
            return `<td${align}>${this.parser.parseInline(cell.tokens)}</td>`;
          })
          .join('');
        return `<tr>${cells}</tr>`;
      })
      .join('');

    return `<div class="table-wrapper"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
  };

  renderer.listitem = function (token) {
    let content = this.parser.parse(token.tokens);
    if (token.task) {
      const checked = token.checked ? ' checked' : '';
      const checkbox = `<input type="checkbox" disabled${checked} />`;
      content = content.replace(/^<p>/, `<p>${checkbox}`);
      if (!content.startsWith('<p>')) {
        content = `${checkbox}${content}`;
      }
      return `<li class="task-item">${content}</li>\n`;
    }
    return `<li>${content}</li>\n`;
  };

  renderer.link = function ({href, title, tokens}) {
    const text = this.parser.parseInline(tokens);
    const safeHref = href ? escapeHtml(href) : '#';
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    const isExternal = /^https?:\/\//i.test(safeHref);
    const extra = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${safeHref}"${titleAttr}${extra}>${text}</a>`;
  };

  return renderer;
}

export function renderMarkdownToSafeHtml(
  markdown: string,
  plantUmlConfig?: PlantUmlConfig
): string {
  const markedInstance = new Marked({
    gfm: true,
    breaks: true,
    renderer: createRenderer(plantUmlConfig),
  });
  const rawHtml = markedInstance.parse(markdown || '') as string;
  return DOMPurify.sanitize(rawHtml, {
    ADD_TAGS: ['input', 'kbd'],
    ADD_ATTR: [
      'type',
      'checked',
      'disabled',
      'data-code',
      'data-plantuml-url',
      'target',
      'rel',
      'style',
      'loading',
      'referrerpolicy',
    ],
  });
}
