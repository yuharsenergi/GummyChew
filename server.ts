import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import express, {Request, Response} from 'express';
import {markdockConfig} from './markdock.config.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const BASE_DATA_DIR = path.resolve(
  process.env.DATA_DIR || path.join(import.meta.dirname, 'data')
);
const DB_PATH = path.resolve(BASE_DATA_DIR, 'shares.db');

if (!DB_PATH.startsWith(BASE_DATA_DIR + path.sep)) {
  throw new Error('Resolved SQLite database path escapes DATA_DIR.');
}

fs.mkdirSync(BASE_DATA_DIR, {recursive: true});

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec(`
  CREATE TABLE IF NOT EXISTS shares (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('dark', 'light')),
    edit_token_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

const stmtInsert = db.prepare(`
  INSERT INTO shares (id, title, content, mode, edit_token_hash, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const stmtSelectPublic = db.prepare(`
  SELECT id, title, content, mode, created_at AS createdAt, updated_at AS updatedAt
  FROM shares
  WHERE id = ?
`);
const stmtSelectTokenHash = db.prepare(`
  SELECT edit_token_hash AS editTokenHash
  FROM shares
  WHERE id = ?
`);
const stmtUpdate = db.prepare(`
  UPDATE shares
  SET title = ?, content = ?, mode = ?, updated_at = ?
  WHERE id = ?
`);
const stmtDelete = db.prepare(`DELETE FROM shares WHERE id = ?`);

const SHARE_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;
const MAX_TITLE_LEN = 200;
const MAX_CONTENT_LEN = 500_000;

// Simple in-memory rate limiter for share creation (60 req/min/IP)
const createBuckets = new Map<string, {count: number; resetAt: number}>();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const existing = createBuckets.get(ip);
  if (!existing || now >= existing.resetAt) {
    createBuckets.set(ip, {count: 1, resetAt: now + RATE_WINDOW_MS});
    if (createBuckets.size > 5000) {
      for (const [key, val] of createBuckets) {
        if (now >= val.resetAt) createBuckets.delete(key);
      }
    }
    return false;
  }
  existing.count += 1;
  return existing.count > RATE_LIMIT_MAX;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function verifyToken(providedToken: string, storedHashHex: string): boolean {
  if (!providedToken || !storedHashHex) return false;
  const providedBuf = Buffer.from(hashToken(providedToken), 'hex');
  const storedBuf = Buffer.from(storedHashHex, 'hex');
  if (providedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, storedBuf);
}

function generateShortId(): string {
  return crypto.randomBytes(6).toString('base64url');
}

function validateShareBody(body: unknown): {
  title: string;
  content: string;
  mode: 'dark' | 'light';
} | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;
  if (typeof raw.content !== 'string') return null;
  const content = raw.content;
  if (content.length > MAX_CONTENT_LEN) return null;

  const rawTitle = typeof raw.title === 'string' ? raw.title.trim() : '';
  const title = (rawTitle || 'Document.md').slice(0, MAX_TITLE_LEN);
  const mode = raw.mode === 'light' ? 'light' : 'dark';

  return {title, content, mode};
}

function readEditToken(req: Request): string {
  const header = req.header('X-Edit-Token');
  return typeof header === 'string' ? header.trim() : '';
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use('/api', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use('/api', express.json({limit: '1mb'}));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ok: true, storage: 'sqlite'});
});

app.get('/api/config', (_req: Request, res: Response) => {
  const envUrl = (process.env.VITE_PLANTUML_URL || process.env.PLANTUML_URL || '').trim();
  const envEnabledRaw = (
    process.env.VITE_PLANTUML_ENABLED ||
    process.env.PLANTUML_ENABLED ||
    ''
  )
    .trim()
    .toLowerCase();
  const envFormatRaw = (
    process.env.VITE_PLANTUML_FORMAT ||
    process.env.PLANTUML_FORMAT ||
    ''
  )
    .trim()
    .toLowerCase();

  const enabled =
    envEnabledRaw === 'true'
      ? true
      : envEnabledRaw === 'false'
        ? false
        : Boolean(markdockConfig.plantuml.enabled);

  const format: 'svg' | 'png' =
    envFormatRaw === 'png'
      ? 'png'
      : envFormatRaw === 'svg'
        ? 'svg'
        : markdockConfig.plantuml.format === 'png'
          ? 'png'
          : 'svg';

  const serverUrl = (envUrl || markdockConfig.plantuml.serverUrl || '').replace(/\/+$/, '');
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    plantuml: {
      enabled,
      serverUrl,
      format,
    },
  });
});

app.post('/api/shares', (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (isRateLimited(ip)) {
    res.status(429).json({error: 'Too many share links created. Please wait a minute.'});
    return;
  }

  const parsed = validateShareBody(req.body);
  if (!parsed) {
    res.status(400).json({error: 'Invalid document payload or content exceeds 500 KB limit.'});
    return;
  }

  const now = Date.now();
  const editToken = crypto.randomBytes(24).toString('base64url');
  const editTokenHash = hashToken(editToken);

  let id = '';
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = generateShortId();
    try {
      stmtInsert.run(candidate, parsed.title, parsed.content, parsed.mode, editTokenHash, now, now);
      id = candidate;
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('UNIQUE')) {
        res.status(500).json({error: 'Failed to save shared document.'});
        return;
      }
    }
  }

  if (!id) {
    res.status(500).json({error: 'Could not generate a unique share ID.'});
    return;
  }

  res.status(201).json({
    id,
    editToken,
    title: parsed.title,
    mode: parsed.mode,
    createdAt: now,
    updatedAt: now,
  });
});

app.get('/api/shares/:id', (req: Request, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!SHARE_ID_RE.test(id)) {
    res.status(400).json({error: 'Invalid share ID format.'});
    return;
  }

  const row = stmtSelectPublic.get(id) as
    | {
        id: string;
        title: string;
        content: string;
        mode: 'dark' | 'light';
        createdAt: number;
        updatedAt: number;
      }
    | undefined;

  if (!row) {
    res.status(404).json({error: 'Shared document not found.'});
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  res.json(row);
});

app.put('/api/shares/:id', (req: Request, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!SHARE_ID_RE.test(id)) {
    res.status(400).json({error: 'Invalid share ID format.'});
    return;
  }

  const parsed = validateShareBody(req.body);
  if (!parsed) {
    res.status(400).json({error: 'Invalid document payload or content exceeds 500 KB limit.'});
    return;
  }

  const existing = stmtSelectTokenHash.get(id) as {editTokenHash: string} | undefined;
  if (!existing) {
    res.status(404).json({error: 'Shared document not found.'});
    return;
  }

  const providedToken = readEditToken(req);
  if (!verifyToken(providedToken, existing.editTokenHash)) {
    res.status(403).json({error: 'Invalid edit token for this share link.'});
    return;
  }

  const now = Date.now();
  stmtUpdate.run(parsed.title, parsed.content, parsed.mode, now, id);
  res.json({
    id,
    title: parsed.title,
    mode: parsed.mode,
    updatedAt: now,
  });
});

app.delete('/api/shares/:id', (req: Request, res: Response) => {
  const id = String(req.params.id || '').trim();
  if (!SHARE_ID_RE.test(id)) {
    res.status(400).json({error: 'Invalid share ID format.'});
    return;
  }

  const existing = stmtSelectTokenHash.get(id) as {editTokenHash: string} | undefined;
  if (!existing) {
    res.status(404).json({error: 'Shared document not found.'});
    return;
  }

  const providedToken = readEditToken(req);
  if (!verifyToken(providedToken, existing.editTokenHash)) {
    res.status(403).json({error: 'Invalid edit token for this share link.'});
    return;
  }

  stmtDelete.run(id);
  res.json({ok: true});
});

// Unknown API route fallback
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({error: 'API endpoint not found.'});
});

// Graceful error handler (never leaks stack traces)
app.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({error: 'Document payload exceeds 1 MB limit.'});
    return;
  }
  res.status(500).json({error: 'Internal server error.'});
});

function listenWithFallback(
  startPort: number,
  maxAttempts = 20
): Promise<ReturnType<typeof app.listen>> {
  return new Promise((resolve, reject) => {
    let attempt = 0;

    const tryListen = (port: number) => {
      const srv = app.listen(port, '0.0.0.0');

      const onError = (err: NodeJS.ErrnoException) => {
        srv.removeListener('listening', onListening);
        if (err.code === 'EADDRINUSE' && attempt < maxAttempts) {
          attempt += 1;
          const nextPort = attempt < maxAttempts ? port + 1 : 0;
          console.warn(
            `Port ${port} is already in use, trying ${nextPort === 0 ? 'an available port' : `port ${nextPort}`}...`
          );
          tryListen(nextPort);
        } else {
          reject(err);
        }
      };

      const onListening = () => {
        srv.removeListener('error', onError);
        resolve(srv);
      };

      srv.once('error', onError);
      srv.once('listening', onListening);
    };

    tryListen(startPort);
  });
}

async function startServer() {
  if (!IS_PROD) {
    const {createServer} = await import('vite');
    const vite = await createServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/(sw\.js|registerSW\.js|workbox-.*\.js|manifest\.webmanifest)$/.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = await listenWithFallback(PORT);
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : PORT;
  console.log(`MarkDock server listening on http://0.0.0.0:${actualPort} (SQLite: ${DB_PATH})`);

  const shutdown = () => {
    server.close(() => {
      try {
        db.close();
      } catch {
        // ignore
      }
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start MarkDock server:', err);
  process.exit(1);
});
