# MarkDock — Offline-First Markdown Studio

**MarkDock** is a fast, **offline-first** browser-based Markdown editor and live preview workbench inspired by **Postman** and **Insomnia**. All documents, themes, zoom preferences, and cached file history live locally in your browser via `localStorage` and a **PWA Service Worker** cache—paired with an optional lightweight **Node 26 + Express + built-in SQLite** server (`server.ts`) for short read-only share links (`/#s/<id>`).

---

## Features

- **Multi-Tab Workbench & Flexible Split View** — Open, switch, double-click to rename, and close multiple `.md` tabs with dirty indicators. Switch between `Editor` / `Split` / `Preview`, and choose **Left & Right** or **Top & Bottom** split layout inside **Settings → Split View Layout** (with draggable resize divider).
- **VS Code-Style Code Editor (CodeMirror 6)** — Includes `Ctrl+X` cut line/selection, `Alt+↑/↓` move line, `Ctrl+D` multiple word mark / multi-cursor, `Ctrl+H` find & replace, `Ctrl+F` find, `Ctrl+Shift+K` delete line, `Ctrl+B`/`Ctrl+I` bold/italic, `Ctrl+/`, `Alt+Click`, code folding, and per-tab Undo/Redo.
- **Live Preview with Syntax Highlighting & PlantUML** — Powered locally by `marked`, `highlight.js`, and `DOMPurify` with full-width responsive prose, GFM tables, task lists, blockquotes, fenced code blocks with Copy buttons, and PlantUML diagram rendering (` ```plantuml ` / ` ```puml `).
- **Offline Emoji & Symbols Picker** — Searchable toolbar picker (`Symbols`, `Docs`, `Faces`, `Tech`, `Math`) with a **Char / Code** toggle to insert raw characters or HTML entities (`&copy;`, `&rarr;`, `&mdash;`, etc.).
- **Independent Editor & Preview Zoom** — Separate **Editor Zoom** and **Preview Zoom** controls (`70%`–`200%`, plus `Ctrl+-` / `Ctrl++` / `Ctrl+0`) directly on each pane's toolbar in both Split and single-pane views.
- **Light-First Themes & Color-Vision Accessibility** — Defaults to **Crisp Paper** (Light Mode). **Settings → Theme & Font** provides **Light** and **Dark** presets, **colorblind-safe** palettes (**Blue/Amber Safe Dark**, **Blue/Orange Safe Light**), accent colors, custom `<input type="color">` overrides (**Background, Panel, Editor Background, Primary/Secondary Text, Accent**), font sizes/family (`Sans`/`Serif`/`Mono`), line height, and editor toggles. Theme settings persist on **Clear Data Only** and reset on **Reset All & Clear Cache**.
- **Configurable Auto-Save & Deduplicated File History** — **Auto-Save** defaults to **Disabled**; when enabled in **Settings**, choose an interval from **1 to 5 minutes**. The **History** sidebar keeps **one latest entry per unique file** opened or saved (no duplicate versions piling up), plus open tabs, starter templates, and JSON backup/restore.
- **Multi-Format Export with Render Zoom** — Export documents as:
  - **PDF** (crisp vector text & syntax highlighting via `@media print`)
  - **HTML** (standalone full-width file with embedded theme & syntax CSS)
  - **ODT** (formatted OpenDocument Text with embedded **PlantUML SVG** vector diagrams)
  - **DOCX** (formatted Microsoft Word document with embedded **PlantUML PNG** diagrams)
  - Includes **50%–150% render zoom**, **Fit to A4 / Letter**, orientation, margins, and optional header.
- **Local SQLite Short Share Links** — Generate compact read-only URLs (`/#s/<id>`) stored in `shares.db` via Node's built-in `node:sqlite`. Pressing **`Ctrl+S` / Save** automatically updates any linked share entry in SQLite so the same short URL always shows the latest version.
- **Browser-Safe Keyboard Shortcuts** — Uses `Alt` shortcuts for tab management so browsers never hijack them (see table below).
- **Session Cache Management & Full PWA** — Storage summary, **Clear Data Only** (preserves theme/custom colors), **Reset All & Clear Cache** (factory reset), Service Worker offline caching, and installable PWA icons.

---

## Keyboard Shortcuts

> Browsers reserve `Ctrl+N`, `Ctrl+T`, and `Ctrl+W` for browser windows/tabs and prevent web apps from overriding them. MarkDock uses browser-safe `Alt` shortcuts instead.

| Shortcut | Action |
| :--- | :--- |
| `Alt + N` | Open a new document tab |
| `Alt + W` | Close the active document tab |
| `Alt + [` / `Alt + ]` | Switch previous / next document tab |
| `Alt + P` / `Ctrl + Shift + P` | Open Export dialog (PDF / HTML / ODT / DOCX) |
| `Ctrl + S` | Save to local cache & update linked SQLite share |
| `Ctrl + F` / `Ctrl + H` | Find / Find & Replace |
| `Ctrl + D` / `Alt + Click` | Multi-cursor selection |
| `Ctrl + X` | Cut current line (when nothing is selected) |
| `Alt + ↑ / ↓` | Move active line up or down |
| `Ctrl + Shift + K` | Delete current line |
| `Ctrl + B` / `Ctrl + I` | **Bold** / *Italic* |
| `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` | Zoom In / Out / Reset (active pane) |

---

## Quick Start

### Option 1: Run Locally with Node.js (Recommended: Node 22+ / 26)

> **`esbuild` Note:** Version `2.28` does not exist on npm (`esbuild` uses `0.x`). Keep `esbuild@^0.28.0`.

```bash
npm install
npm run dev
```

`server.ts` starts on **`http://localhost:3000`** (automatically picking the next free port if `3000` is occupied) and creates `./data/shares.db` automatically using Node's built-in `node:sqlite`.

Production build:

```bash
npm run build
npm start
```

### Option 2: Run with Docker Compose (`node:26-alpine`)

Build and start MarkDock on port **`8080`**:

```bash
docker compose up -d --build
```

- **Host `.env` & `markdock.config.ts`**: `docker-compose.yml` reads `.env` from the host (`required: false`) and bind-mounts `./markdock.config.ts:/app/markdock.config.ts:ro`. Runtime settings are exposed via `GET /api/config`, so config/env edits apply after `docker compose restart markdock` without rebuilding.
- **Offline staging build**: `node_modules` is included in the Docker build context (not ignored in `.dockerignore`). If your staging server has no internet, build using host `node_modules/`:
  ```bash
  docker compose build --build-arg OFFLINE_BUILD=true
  docker compose up -d
  ```
- **SQLite Persistence**: Short share links are stored in the `markdock-data` volume (`/data/shares.db`). To inspect the DB directly on the host, change the volume mapping in `docker-compose.yml` to `./data:/data`.
- Stop container (volume data preserved): `docker compose down` *(avoid `-v` unless you want to wipe SQLite data)*.

---

## Backing Up SQLite (`shares.db`)

MarkDock runs SQLite in **WAL mode** (`shares.db`, `shares.db-wal`, `shares.db-shm`). Avoid copying only `shares.db` while the server is running.

**Hot backup (no downtime):**

```bash
# Docker
docker exec markdock node -e "const {DatabaseSync}=require('node:sqlite'); new DatabaseSync('/data/shares.db').exec(\"VACUUM INTO '/data/backup.db'\");"
docker cp markdock:/data/backup.db ./shares-$(date +%F).db
docker exec markdock rm -f /data/backup.db

# Without Docker
node -e "const {DatabaseSync}=require('node:sqlite'); new DatabaseSync('./data/shares.db').exec(\"VACUUM INTO './shares-backup.db'\");"
```

**Verify backup integrity:**

```bash
node -e "const {DatabaseSync}=require('node:sqlite'); const db=new DatabaseSync('./shares-backup.db'); console.log(db.prepare('PRAGMA integrity_check').all(), db.prepare('SELECT COUNT(*) AS total FROM shares').get());"
```

Health check endpoint: `GET /api/health` → `{"ok":true,"storage":"sqlite"}`.

---

## PlantUML Configuration

By default, `markdock.config.ts` enables PlantUML using the public server **`https://www.plantuml.com/plantuml`** (`format: 'svg'`). You can override it with:

1. **`markdock.config.ts`** — Default `enabled`, `serverUrl`, and `format` (`'svg'` or `'png'`).
2. **Environment variables (`.env`)** — `VITE_PLANTUML_ENABLED`, `VITE_PLANTUML_URL`, and `VITE_PLANTUML_FORMAT` (see `.env.example`).
3. **Runtime UI** — Override locally in your browser anytime under **Settings → PlantUML Server**.

> **Note:** Exporting PlantUML diagrams into **ODT** (SVG) or **DOCX** (PNG) requires the configured PlantUML server to allow browser CORS requests; otherwise exports fall back to the raw PlantUML code block with a warning toast.

---

## Project Structure

```text
├── server.ts             # Express + built-in node:sqlite API (/api/health, /api/config, /api/shares)
├── Dockerfile            # Multi-stage node:26-alpine build (supports OFFLINE_BUILD=true)
├── docker-compose.yml    # Port 8080, host .env & markdock.config.ts mount, persistent SQLite volume
├── markdock.config.ts    # Default PlantUML & app configuration
├── .env.example          # Environment variable template
├── INSTALL.md            # Detailed offline installation guide
├── public/               # PWA icons (SVG, 192px, 512px, maskable, iOS)
└── src/
    ├── components/       # Editor, Preview, Sidebar, Settings, ThemeCustomizer, Export, Share, About
    ├── data/             # Light/dark/colorblind-safe themes, starter docs, offline emoji catalog
    ├── hooks/            # PWA install & offline connectivity hooks
    ├── types/            # TypeScript interfaces
    └── utils/            # Markdown parser, PlantUML, ODT/DOCX exporters, storage, share API
```

---

## Credits

- **Author & Auditor:** [GummyChew](https://github.com/yuharsenergi/GummyChew)
- **Supported by:** Google AI

---

## Visitor Traffic

![Visitor Counter](https://komarev.com/ghpvc/?username=yuharsenergi&repo=GummyChew&label=Visitors&color=6366f1&style=flat-square)
