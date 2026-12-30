import {deflateRaw, inflateRaw} from 'pako';

export interface SharedDocPayload {
  title: string;
  content: string;
  mode?: 'dark' | 'light';
  updatedAt?: number;
}

interface CompactPayload {
  t: string;
  c: string;
  m?: 'dark' | 'light';
  u?: number;
}

export interface StoredShareRef {
  id: string;
  editToken: string;
  updatedAt: number;
}

export type ShareRoute =
  | {kind: 'sqlite'; id: string}
  | {kind: 'hash'; encoded: string}
  | null;

export const SHARE_HASH_PREFIX = '#share=';
export const SHORT_SHARE_PREFIX = '#s/';
export const SAFE_URL_LENGTH_WARN = 16000;
const SHARE_REFS_KEY = 'markdock:v3:shares';
const SHORT_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeSharedDoc(payload: SharedDocPayload): string {
  const compact: CompactPayload = {
    t: payload.title,
    c: payload.content,
    m: payload.mode,
    u: payload.updatedAt ?? Date.now(),
  };
  const rawBytes = new TextEncoder().encode(JSON.stringify(compact));
  const compressed = deflateRaw(rawBytes, {level: 9});
  return bytesToBase64Url(compressed);
}

export function decodeSharedDoc(encoded: string): SharedDocPayload | null {
  if (!encoded) return null;
  try {
    const compressed = base64UrlToBytes(encoded.trim());
    const rawBytes = inflateRaw(compressed);
    const json = new TextDecoder().decode(rawBytes);
    const parsed = JSON.parse(json) as Partial<CompactPayload>;
    if (typeof parsed.c !== 'string') return null;
    return {
      title: typeof parsed.t === 'string' && parsed.t.trim() ? parsed.t : 'Shared Document.md',
      content: parsed.c,
      mode: parsed.m === 'light' || parsed.m === 'dark' ? parsed.m : undefined,
      updatedAt: typeof parsed.u === 'number' ? parsed.u : undefined,
    };
  } catch {
    return null;
  }
}

export function buildStaticShareUrl(payload: SharedDocPayload): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const encoded = encodeSharedDoc(payload);
  return `${base}${SHARE_HASH_PREFIX}${encoded}`;
}

export function buildShortShareUrl(id: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}${SHORT_SHARE_PREFIX}${encodeURIComponent(id)}`;
}

export function getShareRouteFromLocation(): ShareRoute {
  const hash = window.location.hash || '';
  if (hash.startsWith(SHORT_SHARE_PREFIX)) {
    const id = hash.slice(SHORT_SHARE_PREFIX.length).trim();
    if (SHORT_ID_RE.test(id)) return {kind: 'sqlite', id};
    return {kind: 'sqlite', id: ''};
  }
  if (hash.startsWith(SHARE_HASH_PREFIX)) {
    const encoded = hash.slice(SHARE_HASH_PREFIX.length);
    return encoded ? {kind: 'hash', encoded} : null;
  }
  return null;
}

export function clearShareRouteFromLocation(): void {
  const cleanUrl = `${window.location.origin}${window.location.pathname}`;
  window.history.replaceState(null, '', cleanUrl);
}

/**
 * Local map of tabId -> { id, editToken } so authors can update or delete
 * their SQLite short link without changing the URL.
 */
function readAllShareRefs(): Record<string, StoredShareRef> {
  try {
    const raw = localStorage.getItem(SHARE_REFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredShareRef>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getStoredShareRef(tabId: string): StoredShareRef | null {
  if (!tabId) return null;
  const all = readAllShareRefs();
  return all[tabId] || null;
}

export function saveStoredShareRef(tabId: string, ref: StoredShareRef): void {
  if (!tabId) return;
  try {
    const all = readAllShareRefs();
    all[tabId] = ref;
    localStorage.setItem(SHARE_REFS_KEY, JSON.stringify(all));
  } catch {
    // ignore quota errors
  }
}

export function removeStoredShareRef(tabId: string): void {
  if (!tabId) return;
  try {
    const all = readAllShareRefs();
    delete all[tabId];
    localStorage.setItem(SHARE_REFS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export async function checkShareApiAvailable(): Promise<boolean> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch('/api/health', {signal: controller.signal, cache: 'no-store'});
    if (!res.ok) return false;
    const data = (await res.json()) as {ok?: boolean};
    return Boolean(data?.ok);
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function createShortShare(payload: {
  title: string;
  content: string;
  mode: 'dark' | 'light';
}): Promise<StoredShareRef> {
  const res = await fetch('/api/shares', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    editToken?: string;
    updatedAt?: number;
    error?: string;
  };
  if (!res.ok || !data.id || !data.editToken) {
    throw new Error(data.error || 'Failed to create short share link.');
  }
  return {
    id: data.id,
    editToken: data.editToken,
    updatedAt: data.updatedAt ?? Date.now(),
  };
}

export async function fetchShortShare(id: string): Promise<SharedDocPayload> {
  if (!SHORT_ID_RE.test(id)) {
    throw new Error('Invalid short share ID.');
  }
  const res = await fetch(`/api/shares/${encodeURIComponent(id)}`, {cache: 'no-store'});
  const data = (await res.json().catch(() => ({}))) as {
    title?: string;
    content?: string;
    mode?: 'dark' | 'light';
    updatedAt?: number;
    error?: string;
  };
  if (!res.ok || typeof data.content !== 'string') {
    throw new Error(data.error || 'Shared document was not found.');
  }
  return {
    title: data.title || 'Shared Document.md',
    content: data.content,
    mode: data.mode === 'light' ? 'light' : 'dark',
    updatedAt: data.updatedAt,
  };
}

export async function updateShortShare(
  id: string,
  editToken: string,
  payload: {title: string; content: string; mode: 'dark' | 'light'}
): Promise<{updatedAt: number}> {
  const res = await fetch(`/api/shares/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Edit-Token': editToken,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {updatedAt?: number; error?: string};
  if (!res.ok) {
    throw new Error(data.error || 'Failed to update short share link.');
  }
  return {updatedAt: data.updatedAt ?? Date.now()};
}

export async function deleteShortShare(id: string, editToken: string): Promise<void> {
  const res = await fetch(`/api/shares/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {'X-Edit-Token': editToken},
  });
  if (!res.ok && res.status !== 404) {
    const data = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(data.error || 'Failed to delete short share link.');
  }
}

/**
 * Copies text reliably across HTTPS, HTTP, and iframe-restricted environments.
 * Uses Async Clipboard API when allowed, then falls back to execCommand('copy').
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy (handles iframe permissions policy blocks)
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
