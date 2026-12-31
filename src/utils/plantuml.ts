import {deflateRaw} from 'pako';
import {markdockConfig} from '../../markdock.config.ts';

export type PlantUmlFormat = 'svg' | 'png';

export interface PlantUmlConfig {
  enabled: boolean;
  serverUrl: string;
  format: PlantUmlFormat;
}

const PLANTUML_STORAGE_KEY = 'markdock:v3:plantuml';

/**
 * Official PlantUML custom 6-bit Base64 alphabet.
 */
function encode6bit(b: number): string {
  if (b < 10) return String.fromCharCode(48 + b);
  b -= 10;
  if (b < 26) return String.fromCharCode(65 + b);
  b -= 26;
  if (b < 26) return String.fromCharCode(97 + b);
  b -= 26;
  if (b === 0) return '-';
  if (b === 1) return '_';
  return '?';
}

function append3bytes(b1: number, b2: number, b3: number): string {
  const c1 = b1 >> 2;
  const c2 = ((b1 & 0x3) << 4) | (b2 >> 4);
  const c3 = ((b2 & 0xf) << 2) | (b3 >> 6);
  const c4 = b3 & 0x3f;
  return (
    encode6bit(c1 & 0x3f) +
    encode6bit(c2 & 0x3f) +
    encode6bit(c3 & 0x3f) +
    encode6bit(c4 & 0x3f)
  );
}

function encode64(data: Uint8Array): string {
  let result = '';
  for (let i = 0; i < data.length; i += 3) {
    if (i + 2 === data.length) {
      result += append3bytes(data[i], data[i + 1], 0);
    } else if (i + 1 === data.length) {
      result += append3bytes(data[i], 0, 0);
    } else {
      result += append3bytes(data[i], data[i + 1], data[i + 2]);
    }
  }
  return result;
}

/**
 * Encodes PlantUML source text into the URL token expected by a PlantUML server.
 * Runs 100% locally and synchronously in the browser via pako raw deflate.
 */
export function encodePlantUml(source: string): string {
  const textBytes = new TextEncoder().encode(source);
  const compressed = deflateRaw(textBytes, {level: 9});
  return encode64(compressed);
}

/**
 * Normalizes and validates a self-hosted PlantUML server URL.
 * Allows http:// or https:// only (never javascript:, data:, etc.).
 */
export function normalizeServerUrl(raw: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getDefaultPlantUmlConfig(): PlantUmlConfig {
  const envUrl = (import.meta.env.VITE_PLANTUML_URL as string | undefined) || '';
  const envEnabledRaw = (import.meta.env.VITE_PLANTUML_ENABLED as string | undefined) || '';
  const envFormatRaw = (import.meta.env.VITE_PLANTUML_FORMAT as string | undefined) || '';

  const envEnabled =
    envEnabledRaw.toLowerCase() === 'true'
      ? true
      : envEnabledRaw.toLowerCase() === 'false'
        ? false
        : undefined;

  const format: PlantUmlFormat =
    envFormatRaw.toLowerCase() === 'png'
      ? 'png'
      : envFormatRaw.toLowerCase() === 'svg'
        ? 'svg'
        : markdockConfig.plantuml.format;

  return {
    enabled: envEnabled ?? markdockConfig.plantuml.enabled,
    serverUrl: normalizeServerUrl(envUrl || markdockConfig.plantuml.serverUrl),
    format,
  };
}

export function loadPlantUmlConfig(): PlantUmlConfig {
  const defaults = getDefaultPlantUmlConfig();
  try {
    const raw = localStorage.getItem(PLANTUML_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlantUmlConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      serverUrl:
        typeof parsed.serverUrl === 'string'
          ? normalizeServerUrl(parsed.serverUrl)
          : defaults.serverUrl,
      format: parsed.format === 'png' || parsed.format === 'svg' ? parsed.format : defaults.format,
    };
  } catch {
    return defaults;
  }
}

export function savePlantUmlConfig(config: PlantUmlConfig): void {
  try {
    localStorage.setItem(PLANTUML_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export function hasSavedPlantUmlConfig(): boolean {
  try {
    return localStorage.getItem(PLANTUML_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export async function fetchRuntimePlantUmlDefaults(): Promise<PlantUmlConfig | null> {
  try {
    const res = await fetch('/api/config', {cache: 'no-store'});
    if (!res.ok) return null;
    const data = (await res.json()) as {plantuml?: Partial<PlantUmlConfig>};
    if (!data?.plantuml) return null;
    const defaults = getDefaultPlantUmlConfig();
    return {
      enabled:
        typeof data.plantuml.enabled === 'boolean' ? data.plantuml.enabled : defaults.enabled,
      serverUrl:
        typeof data.plantuml.serverUrl === 'string'
          ? normalizeServerUrl(data.plantuml.serverUrl)
          : defaults.serverUrl,
      format:
        data.plantuml.format === 'png' || data.plantuml.format === 'svg'
          ? data.plantuml.format
          : defaults.format,
    };
  } catch {
    return null;
  }
}

export function clearPlantUmlConfig(): void {
  try {
    localStorage.removeItem(PLANTUML_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function buildPlantUmlUrl(source: string, config: PlantUmlConfig): string | null {
  if (!config.enabled) return null;
  const base = normalizeServerUrl(config.serverUrl);
  if (!base) return null;
  try {
    const encoded = encodePlantUml(source);
    return `${base}/${config.format}/${encoded}`;
  } catch {
    return null;
  }
}
