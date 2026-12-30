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

export const SHARE_HASH_PREFIX = '#share=';
export const SAFE_URL_LENGTH_WARN = 16000;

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

export function getShareHashFromLocation(): string | null {
  const hash = window.location.hash || '';
  if (hash.startsWith(SHARE_HASH_PREFIX)) {
    const encoded = hash.slice(SHARE_HASH_PREFIX.length);
    return encoded ? encoded : null;
  }
  return null;
}

export function clearShareRouteFromLocation(): void {
  const cleanUrl = `${window.location.origin}${window.location.pathname}`;
  window.history.replaceState(null, '', cleanUrl);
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
