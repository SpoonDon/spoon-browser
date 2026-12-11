import type {
  AdBlockState,
  Credential,
  DownloadItem,
  ManagedItem,
  PersistedTab,
  SearchEngineId
} from '../types';
import { HOME_URL, VAULT_URL } from './navigation';

const KEYS = {
  SESSION: 'spoon_session_v1',
  BOOKMARKS: 'spoon_bookmarks_v1',
  HISTORY: 'spoon_history_v1',
  VAULT: 'spoon_vault_v1',
  ADBLOCK: 'spoon_adblock_v1',
  HTTP_HOSTS: 'spoon_http_hosts_v1',
  DESKTOP_HOSTS: 'spoon_desktop_hosts_v1',
  SEARCH_ENGINE: 'spoon_search_engine_v1',
  STARTUP_ANIM: 'spoon_startup_anim_v1',
  FAVICONS: 'spoon_favicons_v1',
  DOWNLOADS: 'spoon_downloads_v1'
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failures
  }
}

// ---- Session ----------------------------------------------------------------
export function loadSession(): { tabs: PersistedTab[]; activeIndex: number } {
  const data = readJson<{ tabs: PersistedTab[]; activeIndex: number }>(KEYS.SESSION, {
    tabs: [],
    activeIndex: 0
  });
  return {
    tabs: Array.isArray(data.tabs) ? data.tabs.slice(0, 20) : [],
    activeIndex: typeof data.activeIndex === 'number' ? data.activeIndex : 0
  };
}

export function saveSession(tabs: { url: string; title: string; isIncognito: boolean }[], activeIndex: number): void {
  const persisted: PersistedTab[] = tabs
    .filter((t) => !t.isIncognito && t.url && t.url !== HOME_URL && t.url !== 'about:blank' && t.url !== VAULT_URL)
    .slice(0, 20)
    .map((t) => ({ url: t.url, title: t.title || t.url }));
  writeJson(KEYS.SESSION, { tabs: persisted, activeIndex });
}

// ---- Bookmarks & History ----------------------------------------------------
export function loadBookmarks(): ManagedItem[] {
  return readJson<ManagedItem[]>(KEYS.BOOKMARKS, []);
}

export function saveBookmarks(items: ManagedItem[]): void {
  writeJson(KEYS.BOOKMARKS, items);
}

export function loadHistory(): ManagedItem[] {
  const items = readJson<ManagedItem[]>(KEYS.HISTORY, []);
  const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
  return items.filter((it) => it.timestamp >= cutoff);
}

export function saveHistory(items: ManagedItem[]): void {
  writeJson(KEYS.HISTORY, items.slice(0, 500));
}

// ---- Password Vault + CSV ---------------------------------------------------
export function loadCredentials(): Credential[] {
  return readJson<Credential[]>(KEYS.VAULT, []);
}

export function saveCredentials(creds: Credential[]): void {
  writeJson(KEYS.VAULT, creds);
}

export function exportCredentialsCsv(creds: Credential[]): string {
  const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
  const lines = ['name,url,username,password'];
  for (const c of creds) {
    const url = c.host.startsWith('http') ? c.host : `https://${c.host}`;
    lines.push([esc(c.host), esc(url), esc(c.username), esc(c.password)].join(','));
  }
  return lines.join('\n');
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function importCredentialsCsv(csvText: string): Credential[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const urlIdx = header.findIndex((h) => h === 'url' || h === 'host' || h === 'website');
  const nameIdx = header.findIndex((h) => h === 'name');
  const userIdx = header.findIndex((h) => h === 'username' || h === 'user' || h === 'email');
  const passIdx = header.findIndex((h) => h === 'password' || h === 'pass');

  const uCol = urlIdx !== -1 ? urlIdx : nameIdx !== -1 ? nameIdx : 0;
  const nCol = userIdx !== -1 ? userIdx : 2;
  const pCol = passIdx !== -1 ? passIdx : 3;

  const imported: Credential[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawHost = (cols[uCol] || '').trim();
    const username = (cols[nCol] || '').trim();
    const password = cols[pCol] || '';
    if (!rawHost || !username || !password) continue;
    let host = rawHost;
    try {
      host = new URL(rawHost.includes('://') ? rawHost : `https://${rawHost}`).hostname;
    } catch {
      host = rawHost;
    }
    imported.push({ host, username, password });
  }
  return imported;
}

// ---- AdBlock ----------------------------------------------------------------
const DEFAULT_ADBLOCK: AdBlockState = {
  enabled: true,
  lists: [],
  allowlist: [],
  blockedDomains: [],
  exceptionDomains: [],
  autoUpdateHours: 24,
  lastParsed: 0,
  lastSkipped: 0,
  lastRefreshMillis: 0
};

export function loadAdBlockState(): AdBlockState {
  return { ...DEFAULT_ADBLOCK, ...readJson<Partial<AdBlockState>>(KEYS.ADBLOCK, {}) };
}

export function saveAdBlockState(state: AdBlockState): void {
  writeJson(KEYS.ADBLOCK, state);
}

// ---- HTTP / Desktop / Search / Startup / Favicons / Downloads ---------------
export function loadHttpAllowlist(): string[] {
  return readJson<string[]>(KEYS.HTTP_HOSTS, []);
}

export function saveHttpAllowlist(hosts: string[]): void {
  writeJson(KEYS.HTTP_HOSTS, hosts);
}

export function loadDesktopHosts(): string[] {
  return readJson<string[]>(KEYS.DESKTOP_HOSTS, []);
}

export function saveDesktopHosts(hosts: string[]): void {
  writeJson(KEYS.DESKTOP_HOSTS, hosts);
}

export function loadSearchEngine(): SearchEngineId {
  const val = localStorage.getItem(KEYS.SEARCH_ENGINE);
  if (val === 'google' || val === 'duckduckgo' || val === 'brave') return val;
  return 'brave';
}

export function saveSearchEngine(engine: SearchEngineId): void {
  localStorage.setItem(KEYS.SEARCH_ENGINE, engine);
}

export function loadStartupAnim(): boolean {
  const val = localStorage.getItem(KEYS.STARTUP_ANIM);
  return val === null ? true : val === 'true';
}

export function saveStartupAnim(enabled: boolean): void {
  localStorage.setItem(KEYS.STARTUP_ANIM, String(enabled));
}

export function loadFaviconCache(): Record<string, string> {
  return readJson<Record<string, string>>(KEYS.FAVICONS, {});
}

export function saveFaviconCache(cache: Record<string, string>): void {
  writeJson(KEYS.FAVICONS, cache);
}

export function loadDownloads(): DownloadItem[] {
  return readJson<DownloadItem[]>(KEYS.DOWNLOADS, []);
}

export function saveDownloads(items: DownloadItem[]): void {
  writeJson(KEYS.DOWNLOADS, items);
}
