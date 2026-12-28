import {MarkdownTab} from '../types/workspace';

export const INSTALL_GUIDE_MD = `# MarkDock Installation Guide (Full Offline)

Local installation guide for running **MarkDock** completely offline with zero internet access.

> **\`esbuild\` Version Note:** On the official npm registry, version **\`2.28\` is not available** because \`esbuild\` uses the \`0.x\` release line. The latest stable release is **\`0.28.2\`** (most likely \`0.28\` was intended). Use at least \`esbuild@^0.28.0\` to stay on the newest release line.

## 1. System Prerequisites

| Software | Minimum Version | Notes |
| :--- | :--- | :--- |
| Node.js | \`>= 20.19.0\` | Latest LTS recommended |
| npm | \`>= 10.0.0\` | Or use \`pnpm\` / \`bun\` |
| esbuild | \`>= 0.28.0\` | Latest stable on npm: \`0.28.2\` |
| Browser | Modern | Chrome, Edge, Firefox, or Safari |

## 2. Install Local Dependencies

After copying the source code to your computer:

\`\`\`bash
# 1. Enter the project directory
cd markdock

# 2. Install all project dependencies
npm install

# 3. (Optional) Ensure esbuild 0.28.x or newer is installed
npm install -D esbuild@^0.28.2
\`\`\`

## 3. Verify \`esbuild\` Version

\`\`\`bash
npx esbuild --version
# Expected output: 0.28.2 (or >= 0.28.0)
\`\`\`

## 4. Run in Development Mode

\`\`\`bash
npm run dev
\`\`\`

Open the local address shown in your terminal (typically \`http://localhost:3000\`).

## 5. Production Build (Full Offline + Service Worker)

\`\`\`bash
# Build the app into dist/ with the offline Service Worker
npm run build

# Serve the built app locally for testing
npm run preview -- --port 4173
\`\`\`

After opening the app **once** in your browser, all assets (\`JS\`, \`CSS\`, icons, and the \`Service Worker\`) are cached locally so the app runs **100% offline**.

### Full-Offline Checklist

- [x] Zero external CDNs (no Google Fonts or third-party scripts)
- [x] Markdown parser (\`marked\`), highlighter (\`highlight.js\`), and sanitizer (\`DOMPurify\`) bundled locally
- [x] CodeMirror 6 editor bundled locally with VS Code-style keymaps
- [x] Automatic session persistence in browser \`localStorage\`
- [x] PWA support (installable on desktop and mobile)
- [x] Crisp vector PDF export via \`@media print\` with no server required

## 6. Standalone Offline Bundle with \`esbuild\` CLI

If you want to bundle the entry module directly using the \`esbuild\` CLI:

\`\`\`bash
npx esbuild src/main.tsx \\
  --bundle \\
  --minify \\
  --format=esm \\
  --target=es2022 \\
  --outdir=dist-esbuild \\
  --define:process.env.NODE_ENV='"production"'
\`\`\`

## 7. Backup & Cross-Device Tips

Use the **Export** button in the **Document History** sidebar on the left to save all open tabs and history snapshots into a single local JSON backup file, then use **Import** on another browser or machine.

---

Created by **GummyChew** — feel free to customize this studio for your offline documentation workflow.
`;

export const WELCOME_DOC_MD = `# Welcome to MarkDock

**MarkDock** is a **full-offline** Markdown workspace with a Postman / Insomnia-style multi-tab layout. All documents, themes, and version snapshots are stored directly in your local browser with zero internet access.

## Key Features

- **Multi-Tab Workbench** — Open, switch, rename (double-click a tab), and close multiple documents at once.
- **VS Code-Style Editor** — Supports multiple cursors, *find & replace*, line moving, and code folding.
- **Full Syntax Highlighting** — Supports JavaScript, TypeScript, Python, HTML, CSS, SQL, Bash, Go, Rust, and more.
- **Auto-Save & Session Cache** — Every edit is automatically saved to \`localStorage\`, and your last session restores immediately when you reopen the browser.
- **Document History** — Save snapshots with \`Ctrl+S\`, search archives, preview entries, and restore any previous version anytime.
- **Vector PDF Export** — Print or save crisp PDFs with full code syntax highlighting preserved.

## Keyboard Shortcuts (VS Code Style)

| Shortcut | Action |
| :--- | :--- |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Save document snapshot to Local History |
| <kbd>Ctrl</kbd> + <kbd>D</kbd> | Select next occurrence (*multiple mark*) |
| <kbd>Ctrl</kbd> + <kbd>H</kbd> | Open **Find & Replace** panel |
| <kbd>Ctrl</kbd> + <kbd>F</kbd> | Find text inside editor |
| <kbd>Ctrl</kbd> + <kbd>X</kbd> | Cut current line (when nothing is selected) |
| <kbd>Alt</kbd> + <kbd>↑</kbd> / <kbd>↓</kbd> | Move line up or down |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd> | Delete current line |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Ctrl</kbd> + <kbd>Y</kbd> | Undo / Redo changes |
| <kbd>Ctrl</kbd> + <kbd>B</kbd> / <kbd>Ctrl</kbd> + <kbd>I</kbd> | **Bold** / *Italic* |
| <kbd>Ctrl</kbd> + <kbd>N</kbd> | Open a new document tab |

## Syntax Highlighting Preview

\`\`\`typescript
interface DocumentMeta {
  id: string;
  title: string;
  offlineOnly: boolean;
  savedAt: Date;
}

export function formatStatus(doc: DocumentMeta): string {
  const mode = doc.offlineOnly ? 'Local Offline' : 'Online';
  return \`\${doc.title} · \${mode} · \${doc.savedAt.toLocaleTimeString('en-US')}\`;
}
\`\`\`

\`\`\`python
def count_words(markdown_text: str) -> int:
    tokens = [w for w in markdown_text.split() if w.strip()]
    return len(tokens)

print(f"Total words: {count_words('# Hello MarkDock Offline')}")
\`\`\`

> **Try It Now:** Double-click any tab title above to rename the document, or drag and drop a local \`.md\` file directly into the workspace.
`;

export const CODE_SHOWCASE_MD = `# API & Code Documentation Example

Use this template to write technical documentation, endpoint specifications, or architecture notes completely offline.

## Endpoint Summary

| Method | Path | Description | Status |
| :--- | :--- | :--- | :--- |
| \`GET\` | \`/api/v1/notes\` | Fetch local note list | 200 OK |
| \`POST\` | \`/api/v1/notes\` | Create a new note | 201 Created |
| \`DELETE\` | \`/api/v1/notes/:id\` | Delete a note | 204 No Content |

## Sample JSON Response

\`\`\`json
{
  "id": "doc_9f2a4c",
  "title": "Release Notes v1.0",
  "tags": ["offline", "markdown", "pdf"],
  "updatedAt": "2026-12-28T09:30:00Z"
}
\`\`\`

## Sample SQL Query

\`\`\`sql
SELECT title, word_count, updated_at
FROM local_documents
WHERE archived = FALSE
ORDER BY updated_at DESC
LIMIT 10;
\`\`\`

## Release Checklist

- [x] Multi-tab workspace layout
- [x] Custom dark & light theme presets
- [x] VS Code-style keyboard shortcuts
- [ ] Final document review before PDF export
`;

export function createInitialTabs(): MarkdownTab[] {
  const now = Date.now();
  return [
    {
      id: 'tab-welcome',
      title: 'Welcome.md',
      content: WELCOME_DOC_MD,
      isDirty: false,
      createdAt: now - 3000,
      updatedAt: now - 3000,
      lastSavedAt: now - 3000,
    },
    {
      id: 'tab-install',
      title: 'INSTALL.md',
      content: INSTALL_GUIDE_MD,
      isDirty: false,
      createdAt: now - 2000,
      updatedAt: now - 2000,
      lastSavedAt: now - 2000,
    },
    {
      id: 'tab-api',
      title: 'Code Examples.md',
      content: CODE_SHOWCASE_MD,
      isDirty: false,
      createdAt: now - 1000,
      updatedAt: now - 1000,
      lastSavedAt: now - 1000,
    },
  ];
}

export const TEMPLATES = [
  {
    id: 'tpl-blank',
    name: 'Blank Document',
    title: 'Untitled.md',
    content: '# Document Title\n\nStart writing here...\n',
  },
  {
    id: 'tpl-install',
    name: 'Installation Guide',
    title: 'INSTALL.md',
    content: INSTALL_GUIDE_MD,
  },
  {
    id: 'tpl-api',
    name: 'API Documentation',
    title: 'API Docs.md',
    content: CODE_SHOWCASE_MD,
  },
  {
    id: 'tpl-meeting',
    name: 'Meeting Notes',
    title: 'Meeting Notes.md',
    content: `# Meeting Notes

**Date:** ${new Date().toLocaleDateString('en-US')}
**Attendees:** Product & Engineering Team

## Agenda

1. Review current sprint progress
2. Discuss technical blockers
3. Agree on next steps

## Decisions

- Prioritize offline reliability before the next release.

## Action Items

- [ ] Update user documentation
- [ ] Verify PDF export across browsers
`,
  },
];
