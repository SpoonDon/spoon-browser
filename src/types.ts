export type SearchEngineId = 'brave' | 'google' | 'duckduckgo';

export type TabKind = 'home' | 'web' | 'vault' | 'cleartext' | 'error';

export interface HistoryEntry {
  url: string;
  title: string;
}

export interface TabState {
  id: string;
  title: string;
  url: string;
  isIncognito: boolean;
  kind: TabKind;
  html: string;
  errorMessage?: string;
  cleartextTargetUrl?: string;
  isLoading: boolean;
  blockedCount: number;
  blockedHosts: string[];
  hasPasswordField: boolean;
  historyStack: HistoryEntry[];
  historyIndex: number;
}

export interface PersistedTab {
  url: string;
  title: string;
}

export interface ManagedItem {
  id: number;
  type: 'bookmark' | 'history';
  url: string;
  title: string;
  timestamp: number;
}

export interface Credential {
  host: string;
  username: string;
  password: string;
}

export interface SubscribedList {
  url: string;
  title: string;
  enabled: boolean;
  source: 'preset' | 'custom';
}

export interface FilterPreset {
  url: string;
  title: string;
  description: string;
}

export interface AdBlockState {
  enabled: boolean;
  lists: SubscribedList[];
  allowlist: string[];
  blockedDomains: string[];
  exceptionDomains: string[];
  autoUpdateHours: number;
  lastParsed: number;
  lastSkipped: number;
  lastRefreshMillis: number;
}

export interface DownloadItem {
  id: number;
  fileName: string;
  url: string;
  mime: string;
  bytesTotal: number;
  bytesDownloaded: number;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
  timestamp: number;
}

export type ActiveDialog =
  | null
  | 'main_menu'
  | 'settings'
  | 'search_engine'
  | 'bookmarks'
  | 'history'
  | 'downloads'
  | 'filter_lists'
  | 'preset_catalog'
  | 'manage_subs'
  | 'site_allowlist'
  | 'http_sites'
  | 'about'
  | 'exit_confirm';
