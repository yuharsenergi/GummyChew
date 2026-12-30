# MarkDock — Offline Markdown Studio

**MarkDock** is a fast, **100% offline** browser-based Markdown editor and live preview workbench inspired by **Postman** and **Insomnia**. All documents, themes, zoom preferences, and version history are stored locally in your browser via `localStorage` and a **PWA Service Worker** cache—no backend, no database, and zero external internet requests required at runtime.

---

## Features

- **Postman / Insomnia-Style Multi-Tab Layout** — Open, switch, double-click to rename, and close multiple `.md` tabs with dirty indicators and a resizable split pane (`Editor` / `Split` / `Preview`).
- **VS Code-Style Code Editor (CodeMirror 6)** — Includes `Ctrl+X` cut line/selection, `Alt+↑/↓` move line, `Ctrl+D` multiple word mark / multi-cursor, `Ctrl+H` find & replace, `Ctrl+F` find, `Ctrl+Shift+K` delete line, `Ctrl+B`/`Ctrl+I` bold/italic, `Ctrl+/`, `Alt+Click`, code folding, and per-tab Undo/Redo history.
- **Live Preview with Syntax Highlighting** — Powered locally by `marked`, `highlight.js`, and `DOMPurify` with GitHub Flavored Markdown (tables, task lists, blockquotes, fenced code blocks, and one-click Copy buttons).
- **Offline Emoji & Symbols Picker** — Searchable toolbar picker with categories (`Symbols`, `Docs`, `Faces`, `Tech`, `Math`) and a **Char / Code** toggle to insert raw symbols (e.g. `©`, `®`, `™`, `→`) or HTML/Markdown entities (e.g. `&copy;`, `&reg;`, `&trade;`, `&rarr;`, `&mdash;`).
- **Mobile-Friendly Zoom Controls** — Inline **Zoom Out**, clickable percentage reset (`100%`), **Zoom In**, and **Reset Zoom** (`70%`–`200%`, plus `Ctrl+-` / `Ctrl++` / `Ctrl+0`) right on the editor toolbar and preview-only bar.
- **Theme & Editor Customization** — Inside **Settings → Theme & Font**, switch between **Dark** and **Light** modes, 6 curated theme presets (`Obsidian Ink`, `Midnight Code`, `Forest Night`, `Crisp Paper`, `Warm Sepia`, `Soft Slate`), 6 accent colors, font sizes, font family (`Sans` / `Serif` / `Mono`), line height, tab size, word wrap, line numbers, and sync scroll.
- **Collapsible Document History Sidebar** — Collapsed by default; expand anytime to search saved snapshots, restore into a new tab or current tab, browse open tabs, launch starter templates, or export/import full JSON workspace backups.
- **Calm 1-Minute Auto-Save & Session Restore** — Automatically snapshots unsaved changes every 1 minute and restores your last session from local browser storage on reload.
- **Local File I/O & Export** — Load local `.md` / `.markdown` / `.txt` / `.mdx` files (or drag and drop), download `.md`, export standalone `.html` with embedded syntax styles, and **Export PDF** as crisp vector text with syntax highlighting.
- **Session Cache Management** — Top-right **Settings** panel includes storage usage summary, **Clear Data Only** (resets tabs/history while keeping your theme), and **Reset All & Clear Cache** (factory reset).
- **Full Offline PWA** — Includes Web App Manifest, Service Worker precaching, PNG icons, and an in-app install button.

---

## Quick Start

### Option 1: Run Locally with Node.js

> **`esbuild` Note:** Version `2.28` does not exist on npm (`esbuild` uses `0.x`). The latest stable release is `0.28.2` (`esbuild@^0.28.0`). See [`INSTALL.md`](./INSTALL.md) for the full offline installation guideline.

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

To build the static production bundle:

```bash
npm run build
npm run preview -- --port 4173
```

### Option 2: Run with Docker Compose (with Local SQLite Short Links)

Build and start MarkDock (Node 22 + Express + built-in SQLite) on port **`8080`**:

```bash
docker compose up -d --build
```

Then open **`http://localhost:8080`** in your browser. Shared short links (`/#s/<id>`) are persisted locally inside the `markdock-data` Docker volume (`/data/shares.db`). To inspect `shares.db` directly on your host machine, switch the volume in `docker-compose.yml` to `./data:/data`.

To stop the container (data is preserved in the volume):

```bash
docker compose down
```

---

## Self-Hosted PlantUML (Optional)

MarkDock stays **100% offline by default** with zero external requests. To render ```` ```plantuml ```` or ```` ```puml ```` fenced code blocks using your own PlantUML server (for example `https://plantuml.myhosting.com`), configure it in any of three ways:

1. **Config file (`markdock.config.ts`)** — Set default `enabled`, `serverUrl`, and `format` (`'svg'` or `'png'`).
2. **Environment variables (`.env`)** — Override at build time with `VITE_PLANTUML_ENABLED`, `VITE_PLANTUML_URL`, and `VITE_PLANTUML_FORMAT` (see `.env.example`).
3. **Runtime UI** — Toggle and change the server URL anytime inside **Settings → PlantUML Server** (stored locally in your browser).

---

## Project Structure

```text
├── server.ts             # Express + Node 22 built-in SQLite API for short share links
├── Dockerfile            # Multi-stage Node 22 Alpine build (non-root runtime)
├── docker-compose.yml    # Container orchestration (port 8080 + persistent SQLite volume)
├── nginx.conf            # Optional reverse-proxy / static SPA config
├── markdock.config.ts    # Default app configuration (self-hosted PlantUML)
├── INSTALL.md            # Detailed offline installation guide
├── public/               # PWA icons (SVG, 192px, 512px, maskable, iOS)
└── src/
    ├── components/       # Editor, Preview, Sidebar, Modals, ShareModal, EmojiPicker
    ├── data/             # Theme presets, starter docs, offline emoji catalog
    ├── hooks/            # PWA install & offline connectivity hooks
    ├── types/            # TypeScript interfaces
    └── utils/            # Markdown parser, PlantUML, ODT/DOCX exporters, share API
```

---

## Credits

- **Author & Auditor:** [GummyChew](https://github.com/yuharsenergi/GummyChew)
- **Supported by:** Google AI

---

## Visitor Traffic

![Visitor Counter](https://komarev.com/ghpvc/?username=yuharsenergi&repo=GummyChew&label=Visitors&color=6366f1&style=flat-square)
