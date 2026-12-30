import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ParagraphChild,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import JSZip from 'jszip';
import {Token, Tokens, marked} from 'marked';
import {PdfExportOptions} from '../types/workspace';
import {PlantUmlConfig, buildPlantUmlUrl} from './plantuml';

export interface ExportResult {
  embeddedDiagrams: number;
  failedDiagrams: number;
}

function baseFileName(title: string): string {
  return title.replace(/\.(md|markdown|txt|mdx)$/i, '').trim() || 'document';
}

function isPlantUmlLang(lang?: string): boolean {
  const normalized = (lang || '').trim().toLowerCase();
  return normalized === 'plantuml' || normalized === 'puml';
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
  return text
    .split('\t')
    .map((segment) =>
      escapeXml(segment).replace(/ {2,}/g, (spaces) => {
        return ` <text:s text:c="${spaces.length - 1}"/>`;
      })
    )
    .join('<text:tab/>');
}

function parseLengthPx(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*(px|pt|mm|cm|in|em)?$/i);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = (match[2] || 'px').toLowerCase();
  switch (unit) {
    case 'pt':
      return value * (96 / 72);
    case 'in':
      return value * 96;
    case 'cm':
      return value * (96 / 2.54);
    case 'mm':
      return value * (96 / 25.4);
    case 'em':
      return value * 16;
    default:
      return value;
  }
}

function parseSvgDimensions(svgText: string): {widthPx: number; heightPx: number} {
  const tagMatch = svgText.match(/<svg\b[^>]*>/i);
  if (tagMatch) {
    const tag = tagMatch[0];
    const wMatch = tag.match(/\bwidth\s*=\s*["']([^"']+)["']/i);
    const hMatch = tag.match(/\bheight\s*=\s*["']([^"']+)["']/i);
    const wPx = parseLengthPx(wMatch?.[1]);
    const hPx = parseLengthPx(hMatch?.[1]);
    if (wPx && hPx) {
      return {widthPx: wPx, heightPx: hPx};
    }
    const vbMatch = tag.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
    if (vbMatch) {
      const parts = vbMatch[1]
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        return {widthPx: parts[2], heightPx: parts[3]};
      }
    }
  }
  return {widthPx: 640, heightPx: 360};
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {signal: controller.signal, credentials: 'omit'});
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchPlantUmlSvg(
  source: string,
  config?: PlantUmlConfig
): Promise<{svgText: string; widthPx: number; heightPx: number} | null> {
  if (!config?.enabled) return null;
  const svgUrl = buildPlantUmlUrl(source, {...config, format: 'svg'});
  if (!svgUrl) return null;
  try {
    const res = await fetchWithTimeout(svgUrl);
    if (!res.ok) return null;
    const svgText = await res.text();
    if (!/<svg\b/i.test(svgText)) return null;
    // Strip any accidental XML scripts before embedding inside ODT
    const cleaned = svgText.replace(/<script\b[\s\S]*?<\/script>/gi, '');
    const {widthPx, heightPx} = parseSvgDimensions(cleaned);
    return {svgText: cleaned, widthPx, heightPx};
  } catch {
    return null;
  }
}

function getPngDimensions(bytes: Uint8Array): {widthPx: number; heightPx: number} | null {
  // PNG IHDR chunk holds big-endian width (bytes 16..19) and height (bytes 20..23)
  if (bytes.length < 24) return null;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!isPng) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const widthPx = view.getUint32(16, false);
  const heightPx = view.getUint32(20, false);
  if (widthPx > 0 && heightPx > 0) {
    return {widthPx, heightPx};
  }
  return null;
}

async function fetchPlantUmlPng(
  source: string,
  config?: PlantUmlConfig
): Promise<{data: Uint8Array; widthPx: number; heightPx: number} | null> {
  if (!config?.enabled) return null;
  const pngUrl = buildPlantUmlUrl(source, {...config, format: 'png'});
  if (!pngUrl) return null;
  try {
    const res = await fetchWithTimeout(pngUrl, 5000);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    const data = new Uint8Array(buffer);
    const dims = getPngDimensions(data);
    if (!dims) return null;
    return {data, ...dims};
  } catch {
    return null;
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Delay revoke so browsers/iframes never abort the async download prematurely
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* =========================================================================
   ODT Exporter (OpenDocument Text with Embedded Vector PlantUML SVGs)
   ========================================================================= */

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

function renderOdtTable(
  table: Tokens.Table,
  tableIndex: number,
  tableWidthCm: number
): {xml: string; autoStyle: string} {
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
 * Exports Markdown as a formatted OpenDocument Text (.odt) file.
 * When PlantUML is enabled, fenced plantuml/puml blocks are fetched as SVG
 * and embedded directly as vector graphics inside Pictures/plantuml-N.svg.
 */
export async function downloadOdtFile(
  title: string,
  content: string,
  options: PdfExportOptions,
  plantUmlConfig?: PlantUmlConfig
): Promise<ExportResult> {
  const scaleFactor = Math.min(1.5, Math.max(0.5, (options.scale || 100) / 100));
  const pt = (size: number) => `${(size * scaleFactor).toFixed(1)}pt`;

  const isLandscape = options.orientation === 'landscape';
  const pageW =
    options.paperSize === 'letter' ? (isLandscape ? 27.94 : 21.59) : isLandscape ? 29.7 : 21.0;
  const pageH =
    options.paperSize === 'letter' ? (isLandscape ? 21.59 : 27.94) : isLandscape ? 21.0 : 29.7;
  const marginCm = options.margin === 'compact' ? 1.0 : options.margin === 'wide' ? 2.4 : 1.6;
  const contentWidthCm = Math.max(8, pageW - marginCm * 2);
  const contentHeightCm = Math.max(10, pageH - marginCm * 2 - 1.2);

  const tokens = marked.lexer(content || '');
  const tableStyles: string[] = [];
  const pictureEntries: Array<{path: string; svgText: string}> = [];
  let tableCounter = 0;
  let embeddedDiagrams = 0;
  let failedDiagrams = 0;

  const parts: string[] = [];
  for (const token of tokens) {
    switch (token.type) {
      case 'heading': {
        const h = token as Tokens.Heading;
        const depth = Math.min(4, Math.max(1, h.depth));
        parts.push(
          `<text:h text:style-name="H${depth}" text:outline-level="${depth}">${inlineTokensToOdtXml(h.tokens)}</text:h>`
        );
        break;
      }
      case 'paragraph': {
        const p = token as Tokens.Paragraph;
        parts.push(`<text:p text:style-name="BodyText">${inlineTokensToOdtXml(p.tokens)}</text:p>`);
        break;
      }
      case 'code': {
        const c = token as Tokens.Code;
        if (isPlantUmlLang(c.lang) && plantUmlConfig?.enabled) {
          const svg = await fetchPlantUmlSvg(c.text, plantUmlConfig);
          if (svg) {
            embeddedDiagrams += 1;
            const picPath = `Pictures/plantuml-${embeddedDiagrams}.svg`;
            pictureEntries.push({path: picPath, svgText: svg.svgText});

            // Convert SVG pixels (96 dpi) to cm and fit cleanly inside page bounds
            let wCm = (svg.widthPx * 2.54) / 96 * scaleFactor;
            let hCm = (svg.heightPx * 2.54) / 96 * scaleFactor;
            if (options.fitToPage || wCm > contentWidthCm) {
              const ratio = Math.min(1, contentWidthCm / wCm);
              wCm *= ratio;
              hCm *= ratio;
            }
            if (hCm > contentHeightCm) {
              const ratio = contentHeightCm / hCm;
              wCm *= ratio;
              hCm *= ratio;
            }

            parts.push(
              `<text:p text:style-name="DiagramParagraph"><draw:frame draw:style-name="DiagramFrame" draw:name="PlantUML-${embeddedDiagrams}" text:anchor-type="as-char" svg:width="${wCm.toFixed(2)}cm" svg:height="${hCm.toFixed(2)}cm"><draw:image xlink:href="${picPath}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad" draw:mime-type="image/svg+xml"/></draw:frame></text:p>`
            );
            break;
          }
          failedDiagrams += 1;
        }
        parts.push(renderOdtCodeBlock(c.text, c.lang));
        break;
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
        parts.push(`<text:p text:style-name="BlockQuote">${innerText}</text:p>`);
        break;
      }
      case 'table': {
        tableCounter += 1;
        const {xml, autoStyle} = renderOdtTable(
          token as Tokens.Table,
          tableCounter,
          contentWidthCm
        );
        tableStyles.push(autoStyle);
        parts.push(xml);
        break;
      }
      case 'list':
        parts.push(renderOdtList(token as Tokens.List, 0));
        break;
      case 'hr':
        parts.push(`<text:p text:style-name="HorizontalRule"/>`);
        break;
      case 'space':
        break;
      default: {
        const raw = (token as {raw?: string}).raw?.trim();
        if (raw) {
          parts.push(`<text:p text:style-name="BodyText">${escapeXml(raw)}</text:p>`);
        }
        break;
      }
    }
  }

  const docHeaderXml = options.includeHeader
    ? `<text:p text:style-name="DocMeta">${escapeXml(title)} — ${escapeXml(
        new Date().toLocaleDateString('en-US', {day: '2-digit', month: 'long', year: 'numeric'})
      )}</text:p>`
    : '';

  const bodyXml = docHeaderXml + parts.join('');

  const pictureManifest = pictureEntries
    .map(
      (p) =>
        `  <manifest:file-entry manifest:full-path="${p.path}" manifest:media-type="image/svg+xml"/>`
    )
    .join('\n');

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
${pictureManifest}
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
  xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"
  xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"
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
    <style:style style:name="DiagramParagraph" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center" fo:margin-top="0.25cm" fo:margin-bottom="0.3cm" fo:padding="0.15cm" fo:background-color="#ffffff" fo:border="0.5pt solid #e2e8f0"/>
    </style:style>
    <style:style style:name="DiagramFrame" style:family="graphic">
      <style:graphic-properties style:run-through="foreground" style:wrap="none" style:horizontal-pos="center" style:horizontal-rel="paragraph"/>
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
  zip.file('mimetype', 'application/vnd.oasis.opendocument.text', {compression: 'STORE'});
  zip.file('META-INF/manifest.xml', manifestXml);
  zip.file('styles.xml', stylesXml);
  zip.file('content.xml', contentXml);
  for (const pic of pictureEntries) {
    zip.file(pic.path, pic.svgText);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.oasis.opendocument.text',
  });
  triggerBlobDownload(blob, `${baseFileName(title)}.odt`);
  return {embeddedDiagrams, failedDiagrams};
}

/* =========================================================================
   DOCX Exporter (Microsoft Word OpenXML with Embedded PlantUML PNGs)
   ========================================================================= */

interface RunFormatting {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  sizeHalfPt: number;
}

function inlineTokensToDocxChildren(
  tokens: Token[] | undefined,
  fmt: RunFormatting
): ParagraphChild[] {
  if (!tokens || tokens.length === 0) return [];
  const children: ParagraphChild[] = [];

  for (const token of tokens) {
    switch (token.type) {
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          children.push(...inlineTokensToDocxChildren(t.tokens, fmt));
        } else {
          const lines = t.text.split('\n');
          lines.forEach((line, idx) => {
            if (idx > 0) children.push(new TextRun({break: 1}));
            if (line) {
              children.push(
                new TextRun({
                  text: line,
                  bold: fmt.bold,
                  italics: fmt.italics,
                  strike: fmt.strike,
                  size: fmt.sizeHalfPt,
                  font: 'Calibri',
                  color: '1F2937',
                })
              );
            }
          });
        }
        break;
      }
      case 'strong':
        children.push(
          ...inlineTokensToDocxChildren((token as Tokens.Strong).tokens, {...fmt, bold: true})
        );
        break;
      case 'em':
        children.push(
          ...inlineTokensToDocxChildren((token as Tokens.Em).tokens, {...fmt, italics: true})
        );
        break;
      case 'del':
        children.push(
          ...inlineTokensToDocxChildren((token as Tokens.Del).tokens, {...fmt, strike: true})
        );
        break;
      case 'codespan':
        children.push(
          new TextRun({
            text: (token as Tokens.Codespan).text,
            font: 'Consolas',
            size: Math.max(12, Math.round(fmt.sizeHalfPt * 0.9)),
            color: '0F172A',
            shading: {type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9'},
          })
        );
        break;
      case 'link': {
        const link = token as Tokens.Link;
        const safeHref = /^(https?:|mailto:|#)/i.test(link.href || '') ? link.href : '';
        const linkRuns = inlineTokensToDocxChildren(link.tokens, fmt).filter(
          (c) => !(c instanceof ExternalHyperlink)
        );
        if (safeHref) {
          children.push(
            new ExternalHyperlink({
              link: safeHref,
              children:
                linkRuns.length > 0
                  ? (linkRuns as TextRun[])
                  : [
                      new TextRun({
                        text: link.text || link.href,
                        color: '4F46E5',
                        underline: {},
                        size: fmt.sizeHalfPt,
                        font: 'Calibri',
                      }),
                    ],
            })
          );
        } else {
          children.push(...linkRuns);
        }
        break;
      }
      case 'image': {
        const img = token as Tokens.Image;
        children.push(
          new TextRun({
            text: `[Image: ${img.text || img.href || 'image'}]`,
            italics: true,
            size: fmt.sizeHalfPt,
            color: '64748B',
          })
        );
        break;
      }
      case 'br':
        children.push(new TextRun({break: 1}));
        break;
      case 'escape':
        children.push(
          new TextRun({
            text: (token as Tokens.Escape).text,
            bold: fmt.bold,
            italics: fmt.italics,
            size: fmt.sizeHalfPt,
            font: 'Calibri',
          })
        );
        break;
      default: {
        const raw = (token as {text?: string; raw?: string}).text ?? token.raw ?? '';
        if (raw) {
          children.push(
            new TextRun({
              text: raw,
              bold: fmt.bold,
              italics: fmt.italics,
              size: fmt.sizeHalfPt,
              font: 'Calibri',
            })
          );
        }
        break;
      }
    }
  }

  return children;
}

function buildDocxCodeBlock(code: string, lang: string | undefined, sizeHalfPt: number): Paragraph[] {
  const result: Paragraph[] = [];
  if (lang) {
    result.push(
      new Paragraph({
        spacing: {before: 140, after: 0},
        shading: {type: ShadingType.CLEAR, color: 'auto', fill: 'E2E8F0'},
        border: {
          top: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
          left: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
          right: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
        },
        indent: {left: 80, right: 80},
        children: [
          new TextRun({
            text: lang.toUpperCase(),
            font: 'Consolas',
            size: Math.max(12, Math.round(sizeHalfPt * 0.78)),
            bold: true,
            color: '475569',
          }),
        ],
      })
    );
  }

  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const runs: TextRun[] = [];
  lines.forEach((line, idx) => {
    if (idx > 0) runs.push(new TextRun({break: 1}));
    runs.push(
      new TextRun({
        text: line || ' ',
        font: 'Consolas',
        size: Math.max(12, Math.round(sizeHalfPt * 0.85)),
        color: '1E293B',
      })
    );
  });

  result.push(
    new Paragraph({
      spacing: {before: lang ? 0 : 140, after: 160, line: 276},
      shading: {type: ShadingType.CLEAR, color: 'auto', fill: 'F4F6F9'},
      border: {
        top: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
        bottom: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
        left: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
        right: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
      },
      indent: {left: 80, right: 80},
      children: runs,
    })
  );

  return result;
}

function buildDocxTable(
  table: Tokens.Table,
  sizeHalfPt: number,
  contentWidthTwips: number
): Table {
  const colCount = Math.max(1, table.header.length);
  const colWidthTwips = Math.max(800, Math.floor(contentWidthTwips / colCount));
  const columnWidths = Array.from({length: colCount}, () => colWidthTwips);

  const headerRow = new TableRow({
    tableHeader: true,
    children: table.header.map(
      (cell) =>
        new TableCell({
          width: {size: colWidthTwips, type: WidthType.DXA},
          shading: {type: ShadingType.CLEAR, color: 'auto', fill: 'EEF2F6'},
          margins: {top: 90, bottom: 90, left: 120, right: 120},
          borders: {
            top: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
            bottom: {style: BorderStyle.SINGLE, size: 6, color: '94A3B8'},
            left: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
            right: {style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1'},
          },
          children: [
            new Paragraph({
              children: inlineTokensToDocxChildren(cell.tokens, {
                bold: true,
                sizeHalfPt: Math.max(14, Math.round(sizeHalfPt * 0.92)),
              }),
            }),
          ],
        })
    ),
  });

  const bodyRows = table.rows.map(
    (row) =>
      new TableRow({
        children: Array.from({length: colCount}, (_, colIdx) => {
          const cell = row[colIdx];
          return new TableCell({
            width: {size: colWidthTwips, type: WidthType.DXA},
            margins: {top: 80, bottom: 80, left: 120, right: 120},
            borders: {
              top: {style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0'},
              bottom: {style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0'},
              left: {style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0'},
              right: {style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0'},
            },
            children: [
              new Paragraph({
                children: cell
                  ? inlineTokensToDocxChildren(cell.tokens, {
                      sizeHalfPt: Math.max(14, Math.round(sizeHalfPt * 0.92)),
                    })
                  : [],
              }),
            ],
          });
        }),
      })
  );

  return new Table({
    width: {size: contentWidthTwips, type: WidthType.DXA},
    columnWidths,
    rows: [headerRow, ...bodyRows],
  });
}

function buildDocxList(list: Tokens.List, sizeHalfPt: number, level = 0): Paragraph[] {
  const out: Paragraph[] = [];
  list.items.forEach((item, idx) => {
    const marker = item.task
      ? item.checked
        ? '☑  '
        : '☐  '
      : list.ordered
        ? `${idx + 1}.  `
        : level > 0
          ? '◦  '
          : '•  ';

    const mainChildren: ParagraphChild[] = [
      new TextRun({
        text: marker,
        bold: true,
        color: '475569',
        size: sizeHalfPt,
        font: 'Calibri',
      }),
    ];
    const nested: Paragraph[] = [];

    for (const tok of item.tokens) {
      if (tok.type === 'list') {
        nested.push(...buildDocxList(tok as Tokens.List, sizeHalfPt, level + 1));
      } else if (tok.type === 'paragraph') {
        mainChildren.push(
          ...inlineTokensToDocxChildren((tok as Tokens.Paragraph).tokens, {sizeHalfPt})
        );
      } else if (tok.type === 'text') {
        const t = tok as Tokens.Text;
        if (t.tokens) {
          mainChildren.push(...inlineTokensToDocxChildren(t.tokens, {sizeHalfPt}));
        } else {
          mainChildren.push(
            new TextRun({text: t.text, size: sizeHalfPt, font: 'Calibri', color: '1F2937'})
          );
        }
      } else if (tok.type === 'code') {
        nested.push(
          ...buildDocxCodeBlock((tok as Tokens.Code).text, (tok as Tokens.Code).lang, sizeHalfPt)
        );
      }
    }

    out.push(
      new Paragraph({
        spacing: {after: 80, line: 276},
        indent: {left: 360 * (level + 1), hanging: 220},
        children: mainChildren,
      })
    );
    out.push(...nested);
  });
  return out;
}

/**
 * Exports Markdown as a neatly formatted Microsoft Word (.docx) document.
 * When PlantUML is enabled, diagrams are fetched as PNG and embedded cleanly.
 */
export async function downloadDocxFile(
  title: string,
  content: string,
  options: PdfExportOptions,
  plantUmlConfig?: PlantUmlConfig
): Promise<ExportResult> {
  const scaleFactor = Math.min(1.5, Math.max(0.5, (options.scale || 100) / 100));
  const halfPt = (ptSize: number) => Math.max(12, Math.round(ptSize * 2 * scaleFactor));
  const bodySize = halfPt(10.5);

  const isLandscape = options.orientation === 'landscape';
  // docx v9 expects portrait width/height and swaps them automatically when orientation is LANDSCAPE
  const basePageWTwips = options.paperSize === 'letter' ? 12240 : 11906;
  const basePageHTwips = options.paperSize === 'letter' ? 15840 : 16838;
  const effectivePageWTwips = isLandscape ? basePageHTwips : basePageWTwips;
  const effectivePageHTwips = isLandscape ? basePageWTwips : basePageHTwips;
  const marginTwips = options.margin === 'compact' ? 567 : options.margin === 'wide' ? 1360 : 907;
  const contentWidthTwips = Math.max(4000, effectivePageWTwips - marginTwips * 2);
  const maxImageWidthPx = Math.max(280, Math.round((contentWidthTwips / 1440) * 96));
  const maxImageHeightPx = Math.max(
    320,
    Math.round(((effectivePageHTwips - marginTwips * 2) / 1440) * 96 - 60)
  );

  const tokens = marked.lexer(content || '');
  const children: Array<Paragraph | Table> = [];
  let embeddedDiagrams = 0;
  let failedDiagrams = 0;

  if (options.includeHeader) {
    children.push(
      new Paragraph({
        spacing: {after: 220},
        border: {bottom: {style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1'}},
        children: [
          new TextRun({
            text: `${title} — ${new Date().toLocaleDateString('en-US', {
              day: '2-digit',
              month: 'long',
              year: 'numeric',
            })}`,
            size: halfPt(8.5),
            color: '64748B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  for (const token of tokens) {
    switch (token.type) {
      case 'heading': {
        const h = token as Tokens.Heading;
        const headingMap = [
          HeadingLevel.HEADING_1,
          HeadingLevel.HEADING_2,
          HeadingLevel.HEADING_3,
          HeadingLevel.HEADING_4,
        ];
        const idx = Math.min(3, Math.max(0, h.depth - 1));
        const sizes = [19, 14.5, 12.2, 10.8];
        children.push(
          new Paragraph({
            heading: headingMap[idx],
            spacing: {before: idx === 0 ? 180 : 200, after: 110},
            border:
              idx <= 1
                ? {
                    bottom: {
                      style: BorderStyle.SINGLE,
                      size: idx === 0 ? 8 : 4,
                      color: idx === 0 ? 'CBD5E1' : 'E2E8F0',
                    },
                  }
                : undefined,
            children: inlineTokensToDocxChildren(h.tokens, {
              bold: true,
              sizeHalfPt: halfPt(sizes[idx]),
            }),
          })
        );
        break;
      }
      case 'paragraph': {
        const p = token as Tokens.Paragraph;
        children.push(
          new Paragraph({
            spacing: {after: 130, line: 288},
            children: inlineTokensToDocxChildren(p.tokens, {sizeHalfPt: bodySize}),
          })
        );
        break;
      }
      case 'code': {
        const c = token as Tokens.Code;
        if (isPlantUmlLang(c.lang) && plantUmlConfig?.enabled) {
          const png = await fetchPlantUmlPng(c.text, plantUmlConfig);
          if (png) {
            embeddedDiagrams += 1;
            let w = png.widthPx * scaleFactor;
            let h = png.heightPx * scaleFactor;
            if (options.fitToPage || w > maxImageWidthPx) {
              const ratio = Math.min(1, maxImageWidthPx / w);
              w *= ratio;
              h *= ratio;
            }
            if (h > maxImageHeightPx) {
              const ratio = maxImageHeightPx / h;
              w *= ratio;
              h *= ratio;
            }
            children.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: {before: 140, after: 160},
                children: [
                  new ImageRun({
                    type: 'png',
                    data: png.data,
                    transformation: {
                      width: Math.max(40, Math.round(w)),
                      height: Math.max(40, Math.round(h)),
                    },
                  }),
                ],
              })
            );
            break;
          }
          failedDiagrams += 1;
        }
        children.push(...buildDocxCodeBlock(c.text, c.lang, bodySize));
        break;
      }
      case 'blockquote': {
        const b = token as Tokens.Blockquote;
        const innerRuns: ParagraphChild[] = [];
        b.tokens.forEach((bt, idx) => {
          if (idx > 0) innerRuns.push(new TextRun({break: 1}));
          if (bt.type === 'paragraph') {
            innerRuns.push(
              ...inlineTokensToDocxChildren((bt as Tokens.Paragraph).tokens, {
                italics: true,
                sizeHalfPt: halfPt(10),
              })
            );
          } else {
            innerRuns.push(
              new TextRun({
                text: bt.raw.trim(),
                italics: true,
                size: halfPt(10),
                color: '475569',
              })
            );
          }
        });
        children.push(
          new Paragraph({
            spacing: {before: 100, after: 140, line: 276},
            indent: {left: 240, right: 120},
            shading: {type: ShadingType.CLEAR, color: 'auto', fill: 'F8FAFC'},
            border: {left: {style: BorderStyle.SINGLE, size: 18, color: '6366F1'}},
            children: innerRuns,
          })
        );
        break;
      }
      case 'table':
        children.push(buildDocxTable(token as Tokens.Table, bodySize, contentWidthTwips));
        children.push(new Paragraph({spacing: {after: 120}, children: []}));
        break;
      case 'list':
        children.push(...buildDocxList(token as Tokens.List, bodySize, 0));
        break;
      case 'hr':
        children.push(
          new Paragraph({
            spacing: {before: 140, after: 180},
            border: {bottom: {style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1'}},
            children: [],
          })
        );
        break;
      case 'space':
        break;
      default: {
        const raw = (token as {raw?: string}).raw?.trim();
        if (raw) {
          children.push(
            new Paragraph({
              spacing: {after: 120},
              children: [new TextRun({text: raw, size: bodySize, font: 'Calibri'})],
            })
          );
        }
        break;
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: basePageWTwips,
              height: basePageHTwips,
              orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: {
              top: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
              right: marginTwips,
            },
          },
        },
        children,
      },
    ],
  });

  const arrayBuffer = await Packer.toArrayBuffer(doc);
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  triggerBlobDownload(blob, `${baseFileName(title)}.docx`);
  return {embeddedDiagrams, failedDiagrams};
}
