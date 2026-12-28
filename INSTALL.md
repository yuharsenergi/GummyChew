# MarkDock Installation Guide (Full Offline)

Official guide to install and run **MarkDock** locally on your machine with zero internet access.

> **`esbuild` Version Note:** On the official npm registry, **`2.28` does not exist** because `esbuild` uses the `0.x` release line. The latest stable release is **`0.28.2`**. Use **`esbuild@^0.28.0`** as the closest valid minimum version.

## 1. Prerequisites

- **Node.js** `>= 20.19.0` (LTS recommended)
- **npm** `>= 10.0.0` (or `pnpm` / `bun`)
- **esbuild** `>= 0.28.0` (latest: `0.28.2`)
- Modern browser (Chrome, Edge, Firefox, or Safari)

## 2. Install Dependencies

```bash
npm install
npm install -D esbuild@^0.28.2
```

Verify the installed `esbuild` version:

```bash
npx esbuild --version
# Expected output: 0.28.2
```

## 3. Run Development Mode

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

## 4. Production Build & Full-Offline Cache (PWA)

```bash
npm run build
npm run preview -- --port 4173
```

After loading the app once in your browser, the Service Worker caches all assets (`HTML`, `CSS`, `JS`, icons) locally so the studio continues to work **100% offline**.

## 5. Standalone Bundle with `esbuild` CLI

```bash
npx esbuild src/main.tsx \
  --bundle \
  --minify \
  --format=esm \
  --target=es2022 \
  --outdir=dist-esbuild \
  --define:process.env.NODE_ENV='"production"'
```

## Credit

Built for offline Markdown writing workflows by **GummyChew** (`https://github.com/yuharsenergi/GummyChew`).
