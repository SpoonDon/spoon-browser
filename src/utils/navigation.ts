import type { FilterPreset, SearchEngineId } from '../types';

export const VAULT_URL = 'spoon://vault';
export const HOME_URL = 'spoon://home';

export const HOME_TILE_PALETTE = [
  '#3b5bdb',
  '#2b8a3e',
  '#c2255c',
  '#e8590c',
  '#5f3dc4',
  '#0b7285',
  '#a61e4d',
  '#7048e8',
  '#087f5b',
  '#d9480f'
];

export const SEARCH_ENGINES: { id: SearchEngineId; label: string; template: string }[] = [
  { id: 'brave', label: 'Brave', template: 'https://search.brave.com/search?q=' },
  { id: 'google', label: 'Google', template: 'https://www.google.com/search?q=' },
  { id: 'duckduckgo', label: 'DuckDuckGo', template: 'https://duckduckgo.com/?q=' }
];

export const PRESET_CATALOG: FilterPreset[] = [
  {
    url: 'https://big.oisd.nl/',
    title: 'OISD Basic',
    description: 'Balanced ad + tracker blocking. Best single-list choice.'
  },
  {
    url: 'https://easylist.to/easylist/easylist.txt',
    title: 'EasyList',
    description: 'The classic community ad list. Widest coverage.'
  },
  {
    url: 'https://easylist.to/easylist/easyprivacy.txt',
    title: 'EasyPrivacy',
    description: 'Tracker and analytics blocking.'
  },
  {
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters.txt',
    title: 'uBO Filters',
    description: "uBlock Origin's own curated ad list."
  },
  {
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/privacy.txt',
    title: 'uBO Privacy',
    description: "uBlock Origin's privacy list."
  },
  {
    url: 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt',
    title: 'uBO Badware',
    description: 'Malware and scam domain blocking.'
  }
];

export function getSearchUrlFor(query: string, engine: SearchEngineId): string {
  const found = SEARCH_ENGINES.find((e) => e.id === engine) ?? SEARCH_ENGINES[0];
  return found.template + encodeURIComponent(query);
}

export function extractHost(rawUrl: string | undefined | null): string {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function displayHost(rawUrl: string): string {
  const h = extractHost(rawUrl);
  return h.startsWith('www.') ? h.slice(4) : h;
}

export function normalizeDesktopHost(host: string | null | undefined): string {
  if (!host) return '';
  const lower = host.toLowerCase();
  if (lower === 'youtube.com' || lower.endsWith('.youtube.com') || lower === 'youtu.be') {
    return 'youtube.com';
  }
  return lower;
}

export function normalizeAllowlistHost(raw: string): string {
  let h = raw.trim().toLowerCase();
  if (!h) return '';
  const scheme = h.indexOf('://');
  if (scheme !== -1) h = h.slice(scheme + 3);
  const slash = h.indexOf('/');
  if (slash !== -1) h = h.slice(0, slash);
  const colon = h.indexOf(':');
  if (colon !== -1) h = h.slice(0, colon);
  return h.trim();
}

export function pickTileColor(host: string): string {
  if (!host) return HOME_TILE_PALETTE[0];
  let h = 0;
  for (let i = 0; i < host.length; i++) {
    h = (h * 31 + host.charCodeAt(i)) | 0;
  }
  return HOME_TILE_PALETTE[Math.abs(h) % HOME_TILE_PALETTE.length];
}

export function resolveNavigationInput(
  rawInput: string,
  searchEngine: SearchEngineId
): { type: 'rejected' | 'home' | 'vault' | 'url'; target: string } {
  const query = rawInput.trim();
  if (!query) return { type: 'rejected', target: '' };

  const lower = query.toLowerCase();
  if (lower === HOME_URL || lower === 'about:blank') {
    return { type: 'home', target: HOME_URL };
  }
  if (lower === VAULT_URL) {
    return { type: 'vault', target: VAULT_URL };
  }

  // Matches NavigationHelper.java hardening pass: reject dangerous schemes from address bar
  if (
    lower.startsWith('file:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('content:')
  ) {
    return { type: 'rejected', target: '' };
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    return { type: 'url', target: query };
  }

  const looksLikeHost =
    !query.includes(' ') &&
    query.includes('.') &&
    /^[a-zA-Z0-9.-]+(:\d+)?(\/.*)?$/.test(query);

  if (looksLikeHost) {
    return { type: 'url', target: `https://${query}` };
  }

  return { type: 'url', target: getSearchUrlFor(query, searchEngine) };
}

export function humanFileSize(bytes: number): string {
  if (bytes < 0) return '?';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.floor(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${Math.floor(bytes / (1024 * 1024))} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
