import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import {Marked, Renderer} from 'marked';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const renderer = new Renderer();

renderer.code = ({text, lang}) => {
  const language = (lang || '').trim().split(/\s+/)[0].toLowerCase();
  const validLang = language && hljs.getLanguage(language) ? language : '';
  const highlighted = validLang
    ? hljs.highlight(text, {language: validLang, ignoreIllegals: true}).value
    : escapeHtml(text);
  const label = validLang || language || 'plain';
  const encoded = encodeURIComponent(text);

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

const markedInstance = new Marked({
  gfm: true,
  breaks: true,
  renderer,
});

export function renderMarkdownToSafeHtml(markdown: string): string {
  const rawHtml = markedInstance.parse(markdown || '') as string;
  return DOMPurify.sanitize(rawHtml, {
    ADD_TAGS: ['input', 'kbd'],
    ADD_ATTR: ['type', 'checked', 'disabled', 'data-code', 'target', 'rel', 'style'],
  });
}
