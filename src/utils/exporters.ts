import JSZip from 'jszip';
import {Token, Tokens, marked} from 'marked';
import * as XLSX from 'xlsx';
import {PdfExportOptions} from '../types/workspace';

function baseFileName(title: string): string {
  return title.replace(/\.(md|markdown|txt|mdx)$/i, '').trim() || 'document';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeXmlPreservingWhitespace(text: string): string {
  // Convert runs of multiple spaces and tabs into ODF-compliant tags
  return text
    .split('\t')
    .map((segment) =>
      escapeXml(segment).replace(/ {2,}/g, (spaces) => {
        return ` <text:s text:c="${spaces.length - 1}"/>`;
      })
    )
    .join('<text:tab/>');
}

function inlineTokensToPlainText(tokens?: Token[]): string {
  if (!tokens || tokens.length === 0) return '';
  return tokens
    .map((token) => {
      switch (token.type) {
        case 'text': {
          const t = token as Tokens.Text;
          return t.tokens ? inlineTokensToPlainText(t.tokens) : t.text;
        }
        case 'strong':
        case 'em':
        case 'del':
        case 'link':
          return inlineTokensToPlainText((token as Tokens.Strong).tokens);
        case 'codespan':
          return (token as Tokens.Codespan).text;
        case 'image':
          return (token as Tokens.Image).text || '';
        case 'br':
          return ' ';
        case 'escape':
          return (token as Tokens.Escape).text;
        default:
          return (token as {text?: string; raw?: string}).text || token.raw || '';
      }
    })
    .join('');
}

function inlineTokensToOdtXml(tokens?: Token[]): string {
  if (!tokens || tokens.length === 0) return '';
  return tokens
    .map((token) => {
      switch (token.type) {
        case 'text': {
          const t = token as Tokens.Text;
          if (t.tokens && t.tokens.length > 0) {
            return inlineTokensToOdtXml(t.tokens);
          }
          return escapeXml(t.text).replace(/\n/g, '<text:line-break/>');
        }
        case 'strong':
          return `<text:span text:style-name="Bold">${inlineTokensToOdtXml(
            (token as Tokens.Strong).tokens
          )}</text:span>`;
        case 'em':
          return `<text:span text:style-name="Italic">${inlineTokensToOdtXml(
            (token as Tokens.Em).tokens
          )}</text:span>`;
        case 'del':
          return `<text:span text:style-name="Strike">${inlineTokensToOdtXml(
            (token as Tokens.Del).tokens
          )}</text:span>`;
        case 'codespan':
          return `<text:span text:style-name="InlineCode">${escapeXml(
            (token as Tokens.Codespan).text
          )}</text:span>`;
        case 'link': {
          const link = token as Tokens.Link;
          const safeHref = /^(https?:|mailto:|#)/i.test(link.href || '') ? link.href : '';
          const inner = inlineTokensToOdtXml(link.tokens) || escapeXml(link.href || '');
          if (!safeHref) return inner;
          return `<text:a xlink:type="simple" xlink:href="${escapeXml(safeHref)}" text:style-name="LinkStyle">${inner}</text:a>`;
        }
        case 'image': {
          const img = token as Tokens.Image;
          const label = img.text || img.href || 'image';
          return `<text:span text:style-name="Italic">[Image: ${escapeXml(label)}]</text:span>`;
        }
        case 'br':
          return '<text:line-break/>';
        case 'escape':
          return escapeXml((token as Tokens.Escape).text);
        default: {
          const raw = (token as {text?: string; raw?: string}).text ?? token.raw ?? '';
          return escapeXml(raw);
        }
      }
    })
    .join('');
}

function renderOdtCodeBlock(code: string, lang?: string): string {
  const headerXml = lang
    ? `<text:p text:style-name="CodeHeader">${escapeXml(lang.toUpperCase())}</text:p>`
    : '';
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const bodyLines = lines
    .map((line) => (line.length === 0 ? '' : escapeXmlPreservingWhitespace(line)))
    .join('<text:line-break/>');
  return `${headerXml}<text:p text:style-name="CodeBlock">${bodyLines}</text:p>`;
}

function renderOdtTable(table: Tokens.Table, tableIndex: number, tableWidthCm: number): {
  xml: string;
  autoStyle: string;
} {
  const colCount = Math.max(1, table.header.length);
  const colWidth = (tableWidthCm / colCount).toFixed(2);
  const tableName = `MdTable${tableIndex}`;

  const autoStyle = [
    `<style:style style:name="${tableName}" style:family="table">`,
    `<style:table-properties style:width="${tableWidthCm.toFixed(2)}cm" table:align="margins" fo:margin-top="0.25cm" fo:margin-bottom="0.3cm"/>`,
    `</style:style>`,
    `<style:style style:name="${tableName}.Col" style:family="table-column">`,
    `<style:table-column-properties style:column-width="${colWidth}cm"/>`,
    `</style:style>`,
  ].join('');

  const headerCells = table.header
    .map(
      (cell) =>
        `<table:table-cell table:style-name="TblHeaderCell" office:value-type="string"><text:p text:style-name="TblHeaderText">${inlineTokensToOdtXml(cell.tokens)}</text:p></table:table-cell>`
    )
    .join('');

  const bodyRows = table.rows
    .map((row) => {
      const cells = row
        .map(
          (cell) =>
            `<table:table-cell table:style-name="TblBodyCell" office:value-type="string"><text:p text:style-name="TblBodyText">${inlineTokensToOdtXml(cell.tokens)}</text:p></table:table-cell>`
        )
        .join('');
      return `<table:table-row>${cells}</table:table-row>`;
    })
    .join('');

  const xml = [
    `<table:table table:name="${tableName}" table:style-name="${tableName}">`,
    `<table:table-column table:style-name="${tableName}.Col" table:number-columns-repeated="${colCount}"/>`,
    `<table:table-header-rows><table:table-row>${headerCells}</table:table-row></table:table-header-rows>`,
    bodyRows,
    `</table:table>`,
  ].join('');

  return {xml, autoStyle};
}

function renderOdtList(list: Tokens.List, level = 0): string {
  const styleName = list.ordered ? 'OrderedList' : 'BulletList';
  const items = list.items
    .map((item) => {
      const prefix = item.task ? (item.checked ? '☑ ' : '☐ ') : '';
      const nestedParts: string[] = [];
      let mainText = '';

      for (const tok of item.tokens) {
        if (tok.type === 'list') {
          nestedParts.push(renderOdtList(tok as Tokens.List, level + 1));
        } else if (tok.type === 'paragraph') {
          mainText += inlineTokensToOdtXml((tok as Tokens.Paragraph).tokens);
        } else if (tok.type === 'text') {
          const t = tok as Tokens.Text;
          mainText += t.tokens ? inlineTokensToOdtXml(t.tokens) : escapeXml(t.text);
        } else if (tok.type === 'code') {
          nestedParts.push(
            renderOdtCodeBlock((tok as Tokens.Code).text, (tok as Tokens.Code).lang)
          );
        }
      }

      const itemStyle = level > 0 ? 'ListParagraphNested' : 'ListParagraph';
      return `<text:list-item><text:p text:style-name="${itemStyle}">${prefix}${mainText}</text:p>${nestedParts.join('')}</text:list-item>`;
    })
    .join('');

  return `<text:list text:style-name="${styleName}">${items}</text:list>`;
}

/**
 * Exports Markdown as a neatly formatted OpenDocument Text (.odt) file.
 * Runs 100% locally in the browser using JSZip.
 */
export async function downloadOdtFile(
  title: string,
  content: string,
  options: PdfExportOptions
): Promise<void> {
  const scaleFactor = Math.min(1.5, Math.max(0.5, (options.scale || 100) / 100));
  const pt = (size: number) => `${(size * scaleFactor).toFixed(1)}pt`;

  const isLandscape = options.orientation === 'landscape';
  const pageW = options.paperSize === 'letter' ? (isLandscape ? 27.94 : 21.59) : isLandscape ? 29.7 : 21.0;
  const pageH = options.paperSize === 'letter' ? (isLandscape ? 21.59 : 27.94) : isLandscape ? 21.0 : 29.7;
  const marginCm = options.margin === 'compact' ? 1.0 : options.margin === 'wide' ? 2.4 : 1.6;
  const contentWidthCm = Math.max(8, pageW - marginCm * 2);

  const tokens = marked.lexer(content || '');
  const tableStyles: string[] = [];
  let tableCounter = 0;

  const renderBlockTokens = (blockTokens: Token[]): string => {
    return blockTokens
      .map((token) => {
        switch (token.type) {
          case 'heading': {
            const h = token as Tokens.Heading;
            const depth = Math.min(4, Math.max(1, h.depth));
            return `<text:h text:style-name="H${depth}" text:outline-level="${depth}">${inlineTokensToOdtXml(h.tokens)}</text:h>`;
          }
          case 'paragraph': {
            const p = token as Tokens.Paragraph;
            return `<text:p text:style-name="BodyText">${inlineTokensToOdtXml(p.tokens)}</text:p>`;
          }
          case 'code': {
            const c = token as Tokens.Code;
            return renderOdtCodeBlock(c.text, c.lang);
          }
          case 'blockquote': {
            const b = token as Tokens.Blockquote;
            const innerText = b.tokens
              .map((bt) => {
                if (bt.type === 'paragraph') {
                  return inlineTokensToOdtXml((bt as Tokens.Paragraph).tokens);
                }
                return escapeXml(bt.raw.trim());
              })
              .filter(Boolean)
              .join('<text:line-break/>');
            return `<text:p text:style-name="BlockQuote">${innerText}</text:p>`;
          }
          case 'table': {
            tableCounter += 1;
            const {xml, autoStyle} = renderOdtTable(
              token as Tokens.Table,
              tableCounter,
              contentWidthCm
            );
            tableStyles.push(autoStyle);
            return xml;
          }
          case 'list':
            return renderOdtList(token as Tokens.List, 0);
          case 'hr':
            return `<text:p text:style-name="HorizontalRule"/>`;
          case 'space':
            return '';
          default: {
            const raw = (token as {raw?: string}).raw?.trim();
            if (!raw) return '';
            return `<text:p text:style-name="BodyText">${escapeXml(raw)}</text:p>`;
          }
        }
      })
      .join('');
  };

  const docHeaderXml = options.includeHeader
    ? `<text:p text:style-name="DocMeta">${escapeXml(title)} — ${escapeXml(
        new Date().toLocaleDateString('en-US', {day: '2-digit', month: 'long', year: 'numeric'})
      )}</text:p>`
    : '';

  const bodyXml = docHeaderXml + renderBlockTokens(tokens);

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  office:version="1.2">
  <office:styles>
    <style:default-style style:family="paragraph">
      <style:text-properties style:font-name="Liberation Sans" fo:font-size="${pt(10.5)}" fo:color="#1f2937"/>
    </style:default-style>
    <text:list-style style:name="BulletList">
      <text:list-level-style-bullet text:level="1" text:bullet-char="•">
        <style:list-level-properties text:space-before="0.3cm" text:min-label-width="0.45cm"/>
      </text:list-level-style-bullet>
      <text:list-level-style-bullet text:level="2" text:bullet-char="◦">
        <style:list-level-properties text:space-before="0.8cm" text:min-label-width="0.45cm"/>
      </text:list-level-style-bullet>
    </text:list-style>
    <text:list-style style:name="OrderedList">
      <text:list-level-style-number text:level="1" style:num-suffix="." style:num-format="1">
        <style:list-level-properties text:space-before="0.3cm" text:min-label-width="0.5cm"/>
      </text:list-level-style-number>
      <text:list-level-style-number text:level="2" style:num-suffix="." style:num-format="a">
        <style:list-level-properties text:space-before="0.8cm" text:min-label-width="0.5cm"/>
      </text:list-level-style-number>
    </text:list-style>
  </office:styles>
  <office:automatic-styles>
    <style:page-layout style:name="Mpm1">
      <style:page-layout-properties
        fo:page-width="${pageW}cm"
        fo:page-height="${pageH}cm"
        style:print-orientation="${options.orientation}"
        fo:margin-top="${marginCm}cm"
        fo:margin-bottom="${marginCm}cm"
        fo:margin-left="${marginCm}cm"
        fo:margin-right="${marginCm}cm"/>
    </style:page-layout>
  </office:automatic-styles>
  <office:master-styles>
    <style:master-page style:name="Standard" style:page-layout-name="Mpm1"/>
  </office:master-styles>
</office:document-styles>`;

  const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  office:version="1.2">
  <office:font-face-decls>
    <style:font-face style:name="Liberation Sans" style:font-family-generic="swiss"/>
    <style:font-face style:name="Liberation Mono" style:font-family-generic="modern" style:font-pitch="fixed"/>
  </office:font-face-decls>
  <office:automatic-styles>
    <style:style style:name="DocMeta" style:family="paragraph">
      <style:paragraph-properties fo:margin-bottom="0.45cm" fo:padding-bottom="0.15cm" fo:border-bottom="0.75pt solid #cbd5e1"/>
      <style:text-properties fo:font-size="${pt(8.5)}" fo:color="#64748b"/>
    </style:style>
    <style:style style:name="BodyText" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.24cm" fo:line-height="140%"/>
      <style:text-properties style:font-name="Liberation Sans" fo:font-size="${pt(10.5)}" fo:color="#1f2937"/>
    </style:style>
    <style:style style:name="H1" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.4cm" fo:margin-bottom="0.22cm" fo:padding-bottom="0.1cm" fo:border-bottom="1pt solid #cbd5e1" fo:keep-with-next="always"/>
      <style:text-properties fo:font-size="${pt(19)}" fo:font-weight="bold" fo:color="#0f172a"/>
    </style:style>
    <style:style style:name="H2" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.38cm" fo:margin-bottom="0.18cm" fo:padding-bottom="0.06cm" fo:border-bottom="0.5pt solid #e2e8f0" fo:keep-with-next="always"/>
      <style:text-properties fo:font-size="${pt(14.5)}" fo:font-weight="bold" fo:color="#1e293b"/>
    </style:style>
    <style:style style:name="H3" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.3cm" fo:margin-bottom="0.14cm" fo:keep-with-next="always"/>
      <style:text-properties fo:font-size="${pt(12.2)}" fo:font-weight="bold" fo:color="#1e293b"/>
    </style:style>
    <style:style style:name="H4" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.22cm" fo:margin-bottom="0.1cm" fo:keep-with-next="always"/>
      <style:text-properties fo:font-size="${pt(10.8)}" fo:font-weight="bold" fo:color="#334155"/>
    </style:style>
    <style:style style:name="BlockQuote" style:family="paragraph">
      <style:paragraph-properties fo:margin-left="0.4cm" fo:margin-top="0.15cm" fo:margin-bottom="0.25cm" fo:padding="0.18cm" fo:background-color="#f8fafc" fo:border-left="2.5pt solid #6366f1"/>
      <style:text-properties fo:font-size="${pt(10)}" fo:color="#475569"/>
    </style:style>
    <style:style style:name="CodeHeader" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.2cm" fo:margin-bottom="0cm" fo:padding="0.08cm" fo:background-color="#e2e8f0" fo:border-top="0.5pt solid #cbd5e1" fo:border-left="0.5pt solid #cbd5e1" fo:border-right="0.5pt solid #cbd5e1"/>
      <style:text-properties style:font-name="Liberation Mono" fo:font-size="${pt(7.8)}" fo:font-weight="bold" fo:color="#475569"/>
    </style:style>
    <style:style style:name="CodeBlock" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.28cm" fo:padding="0.22cm" fo:background-color="#f4f6f9" fo:border="0.5pt solid #cbd5e1" fo:line-height="130%"/>
      <style:text-properties style:font-name="Liberation Mono" fo:font-size="${pt(8.8)}" fo:color="#1e293b"/>
    </style:style>
    <style:style style:name="ListParagraph" style:family="paragraph">
      <style:paragraph-properties fo:margin-bottom="0.12cm" fo:line-height="135%"/>
      <style:text-properties fo:font-size="${pt(10.5)}" fo:color="#1f2937"/>
    </style:style>
    <style:style style:name="ListParagraphNested" style:family="paragraph">
      <style:paragraph-properties fo:margin-bottom="0.1cm" fo:line-height="135%"/>
      <style:text-properties fo:font-size="${pt(10)}" fo:color="#334155"/>
    </style:style>
    <style:style style:name="HorizontalRule" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.2cm" fo:margin-bottom="0.3cm" fo:border-bottom="0.75pt solid #cbd5e1"/>
    </style:style>
    <style:style style:name="TblHeaderCell" style:family="table-cell">
      <style:table-cell-properties fo:background-color="#eef2f6" fo:padding="0.14cm" fo:border="0.5pt solid #cbd5e1"/>
    </style:style>
    <style:style style:name="TblBodyCell" style:family="table-cell">
      <style:table-cell-properties fo:padding="0.12cm" fo:border="0.5pt solid #e2e8f0"/>
    </style:style>
    <style:style style:name="TblHeaderText" style:family="paragraph">
      <style:text-properties fo:font-size="${pt(9.5)}" fo:font-weight="bold" fo:color="#0f172a"/>
    </style:style>
    <style:style style:name="TblBodyText" style:family="paragraph">
      <style:text-properties fo:font-size="${pt(9.5)}" fo:color="#1f2937"/>
    </style:style>
    <style:style style:name="Bold" style:family="text">
      <style:text-properties fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Italic" style:family="text">
      <style:text-properties fo:font-style="italic"/>
    </style:style>
    <style:style style:name="Strike" style:family="text">
      <style:text-properties style:text-line-through-style="solid"/>
    </style:style>
    <style:style style:name="InlineCode" style:family="text">
      <style:text-properties style:font-name="Liberation Mono" fo:font-size="${pt(9.2)}" fo:background-color="#f1f5f9" fo:color="#0f172a"/>
    </style:style>
    <style:style style:name="LinkStyle" style:family="text">
      <style:text-properties fo:color="#4f46e5" style:text-underline-style="solid"/>
    </style:style>
    ${tableStyles.join('')}
  </office:automatic-styles>
  <office:body>
    <office:text>
      ${bodyXml}
    </office:text>
  </office:body>
</office:document-content>`;

  const zip = new JSZip();
  // ODF spec requires mimetype to be the first entry and stored uncompressed
  zip.file('mimetype', 'application/vnd.oasis.opendocument.text', {compression: 'STORE'});
  zip.file('META-INF/manifest.xml', manifestXml);
  zip.file('styles.xml', stylesXml);
  zip.file('content.xml', contentXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.oasis.opendocument.text',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${baseFileName(title)}.odt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 28) || 'Sheet';
  let name = cleaned;
  let suffix = 2;
  while (usedNames.has(name.toLowerCase())) {
    name = `${cleaned.slice(0, 25)} ${suffix}`;
    suffix += 1;
  }
  usedNames.add(name.toLowerCase());
  return name;
}

function autoFitColumns(rows: string[][], maxWidth = 72): XLSX.ColInfo[] {
  const widths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, colIdx) => {
      const lines = String(cell ?? '').split('\n');
      const longest = lines.reduce((m, line) => Math.max(m, line.length), 0);
      widths[colIdx] = Math.max(widths[colIdx] || 10, Math.min(maxWidth, longest + 3));
    });
  }
  return widths.map((wch) => ({wch}));
}

/**
 * Exports Markdown as a neatly structured Excel (.xlsx) workbook.
 * Each GFM table gets its own auto-sized worksheet, plus a structured Document summary sheet.
 */
export function downloadXlsxFile(title: string, content: string): void {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  const tokens = marked.lexer(content || '');

  const summaryRows: string[][] = [['Section', 'Type', 'Content']];
  let currentSection = baseFileName(title);
  let tableCount = 0;

  const tablesToAppend: Array<{name: string; rows: string[][]}> = [];

  for (const token of tokens) {
    switch (token.type) {
      case 'heading': {
        const h = token as Tokens.Heading;
        const text = inlineTokensToPlainText(h.tokens);
        currentSection = text || currentSection;
        summaryRows.push([currentSection, `Heading ${h.depth}`, text]);
        break;
      }
      case 'paragraph': {
        const p = token as Tokens.Paragraph;
        const text = inlineTokensToPlainText(p.tokens);
        if (text.trim()) summaryRows.push([currentSection, 'Paragraph', text]);
        break;
      }
      case 'list': {
        const list = token as Tokens.List;
        list.items.forEach((item, idx) => {
          const marker = item.task ? (item.checked ? '[x]' : '[ ]') : list.ordered ? `${idx + 1}.` : '•';
          const text = `${marker} ${item.text.replace(/\s+/g, ' ').trim()}`;
          summaryRows.push([currentSection, 'List Item', text]);
        });
        break;
      }
      case 'code': {
        const c = token as Tokens.Code;
        summaryRows.push([currentSection, `Code (${c.lang || 'text'})`, c.text]);
        break;
      }
      case 'blockquote': {
        const b = token as Tokens.Blockquote;
        summaryRows.push([currentSection, 'Quote', b.text.trim()]);
        break;
      }
      case 'table': {
        const tbl = token as Tokens.Table;
        tableCount += 1;
        const header = tbl.header.map((c) => inlineTokensToPlainText(c.tokens));
        const body = tbl.rows.map((r) => r.map((c) => inlineTokensToPlainText(c.tokens)));
        const rows = [header, ...body];
        const sheetLabel = sanitizeSheetName(
          currentSection && currentSection !== baseFileName(title)
            ? currentSection
            : `Table ${tableCount}`,
          usedNames
        );
        tablesToAppend.push({name: sheetLabel, rows});
        summaryRows.push([
          currentSection,
          `Table (${body.length} rows)`,
          `See sheet "${sheetLabel}"`,
        ]);
        break;
      }
      default:
        break;
    }
  }

  // Append table sheets first so Excel opens directly on the structured table data if present
  for (const tbl of tablesToAppend) {
    const ws = XLSX.utils.aoa_to_sheet(tbl.rows);
    ws['!cols'] = autoFitColumns(tbl.rows);
    if (tbl.rows.length > 0 && tbl.rows[0].length > 0) {
      ws['!autofilter'] = {
        ref: XLSX.utils.encode_range({
          s: {r: 0, c: 0},
          e: {r: tbl.rows.length - 1, c: tbl.rows[0].length - 1},
        }),
      };
    }
    XLSX.utils.book_append_sheet(wb, ws, tbl.name);
  }

  const docSheetName = sanitizeSheetName('Document', usedNames);
  const docWs = XLSX.utils.aoa_to_sheet(summaryRows);
  docWs['!cols'] = autoFitColumns(summaryRows, 80);
  XLSX.utils.book_append_sheet(wb, docWs, docSheetName);

  XLSX.writeFile(wb, `${baseFileName(title)}.xlsx`);
}
