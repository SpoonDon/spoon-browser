import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CleartextPage } from './components/CleartextPage';
import {
  AboutModal,
  DownloadsModal,
  ExitConfirmModal,
  FilterListsMenuPopup,
  HttpSitesModal,
  MainMenuPopup,
  ManageSubscriptionsModal,
  PresetCatalogModal,
  SearchEnginePopup,
  SettingsMenuPopup,
  SiteAllowlistModal
} from './components/Dialogs';
import { HomePage } from './components/HomePage';
import { ItemManagerModal } from './components/ItemManagerModal';
import { SpoonLogoIcon } from './components/SpoonIcons';
import { TabSwitcher } from './components/TabSwitcher';
import { VaultPage } from './components/VaultPage';
import type {
  ActiveDialog,
  AdBlockState,
  Credential,
  DownloadItem,
  ManagedItem,
  SearchEngineId,
  TabState
} from './types';
import {
  displayHost,
  extractHost,
  getSearchUrlFor,
  HOME_URL,
  normalizeAllowlistHost,
  normalizeDesktopHost,
  resolveNavigationInput,
  VAULT_URL
} from './utils/navigation';
import {
  exportCredentialsCsv,
  importCredentialsCsv,
  loadAdBlockState,
  loadBookmarks,
  loadCredentials,
  loadDesktopHosts,
  loadDownloads,
  loadFaviconCache,
  loadHistory,
  loadHttpAllowlist,
  loadSearchEngine,
  loadSession,
  loadStartupAnim,
  saveAdBlockState,
  saveBookmarks,
  saveCredentials,
  saveDesktopHosts,
  saveDownloads,
  saveFaviconCache,
  saveHistory,
  saveHttpAllowlist,
  saveSearchEngine,
  saveSession,
  saveStartupAnim
} from './utils/storage';

let tabCounter = 1;
function makeHomeTab(isIncognito = false): TabState {
  return {
    id: `tab-${Date.now()}-${tabCounter++}`,
    title: isIncognito ? 'Incognito Tab' : 'New Tab',
    url: HOME_URL,
    isIncognito,
    kind: 'home',
    html: '',
    isLoading: false,
    blockedCount: 0,
    blockedHosts: [],
    hasPasswordField: false,
    historyStack: [{ url: HOME_URL, title: isIncognito ? 'Incognito Tab' : 'New Tab' }],
    historyIndex: 0
  };
}

export function App() {
  const [startupAnim, setStartupAnim] = useState<boolean>(() => loadStartupAnim());
  const [showSplash, setShowSplash] = useState<boolean>(() => loadStartupAnim());

  const [tabs, setTabs] = useState<TabState[]>(() => {
    const sess = loadSession();
    if (sess.tabs.length > 0) {
      return sess.tabs.map((p) => ({
        id: `tab-${Date.now()}-${tabCounter++}`,
        title: p.title || p.url,
        url: p.url,
        isIncognito: false,
        kind: 'home',
        html: '',
        isLoading: false,
        blockedCount: 0,
        blockedHosts: [],
        hasPasswordField: false,
        historyStack: [{ url: p.url, title: p.title || p.url }],
        historyIndex: 0
      }));
    }
    return [makeHomeTab(false)];
  });

  const [activeIndex, setActiveIndex] = useState<number>(() => {
    const sess = loadSession();
    if (sess.tabs.length > 0 && sess.activeIndex >= 0 && sess.activeIndex < sess.tabs.length) {
      return sess.activeIndex;
    }
    return 0;
  });

  const [addressInput, setAddressInput] = useState('');
  const [addressFocused, setAddressFocused] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);

  const [bookmarks, setBookmarks] = useState<ManagedItem[]>(() => loadBookmarks());
  const [history, setHistory] = useState<ManagedItem[]>(() => loadHistory());
  const [credentials, setCredentials] = useState<Credential[]>(() => loadCredentials());
  const [adBlock, setAdBlock] = useState<AdBlockState>(() => loadAdBlockState());
  const [httpAllowlist, setHttpAllowlist] = useState<string[]>(() => loadHttpAllowlist());
  const [desktopHosts, setDesktopHosts] = useState<string[]>(() => loadDesktopHosts());
  const [searchEngine, setSearchEngine] = useState<SearchEngineId>(() => loadSearchEngine());
  const [favicons, setFavicons] = useState<Record<string, string>>(() => loadFaviconCache());
  const [downloads, setDownloads] = useState<DownloadItem[]>(() => loadDownloads());
  const [sessionHttpApproved, setSessionHttpApproved] = useState<Set<string>>(() => new Set());

  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findStats, setFindStats] = useState({ count: 0, active: 0 });
  const [findIndex, setFindIndex] = useState(0);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const restoredRef = useRef(false);

  const activeTab = tabs[activeIndex] ?? tabs[0];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Splash fade out
  useEffect(() => {
    if (!showSplash) return;
    const t = window.setTimeout(() => setShowSplash(false), 1000);
    return () => window.clearTimeout(t);
  }, [showSplash]);

  // Persist changes
  useEffect(() => {
    saveSession(tabs, activeIndex);
  }, [tabs, activeIndex]);
  useEffect(() => saveBookmarks(bookmarks), [bookmarks]);
  useEffect(() => saveHistory(history), [history]);
  useEffect(() => saveCredentials(credentials), [credentials]);
  useEffect(() => saveAdBlockState(adBlock), [adBlock]);
  useEffect(() => saveHttpAllowlist(httpAllowlist), [httpAllowlist]);
  useEffect(() => saveDesktopHosts(desktopHosts), [desktopHosts]);
  useEffect(() => saveSearchEngine(searchEngine), [searchEngine]);
  useEffect(() => saveStartupAnim(startupAnim), [startupAnim]);
  useEffect(() => saveFaviconCache(favicons), [favicons]);
  useEffect(() => saveDownloads(downloads), [downloads]);

  // Keep address bar synced when switching tabs or navigating
  useEffect(() => {
    if (!addressFocused && activeTab) {
      setAddressInput(activeTab.url === HOME_URL ? '' : activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url, addressFocused]);

  // Fetch missing favicons for bookmarks
  useEffect(() => {
    const missingHosts = Array.from(
      new Set(bookmarks.map((b) => displayHost(b.url)).filter((h) => h && !favicons[h]))
    ).slice(0, 6);
    if (missingHosts.length === 0) return;

    missingHosts.forEach(async (host) => {
      try {
        const res = await fetch(`/api/favicon?host=${encodeURIComponent(host)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { dataUrl?: string };
        if (data.dataUrl) {
          setFavicons((prev) => ({ ...prev, [host]: data.dataUrl! }));
        }
      } catch {
        // ignore missing favicons
      }
    });
  }, [bookmarks, favicons]);

  const updateTab = useCallback((tabId: string, updater: (t: TabState) => TabState) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? updater(t) : t)));
  }, []);

  const recordHistory = useCallback((url: string, title: string, isIncognito: boolean) => {
    if (isIncognito || !url || url === HOME_URL || url === VAULT_URL) return;
    setHistory((prev) => {
      const next: ManagedItem[] = [
        { id: Date.now() + Math.floor(Math.random() * 1000), type: 'history', url, title: title || url, timestamp: Date.now() },
        ...prev.filter((h) => h.url !== url)
      ];
      return next.slice(0, 500);
    });
  }, []);

  const fetchAndRenderUrl = useCallback(
    async (
      tabId: string,
      targetUrl: string,
      options?: {
        pushHistory?: boolean;
        bypassCleartextCheck?: boolean;
        forceDesktop?: boolean;
      }
    ) => {
      const targetTab = tabs.find((t) => t.id === tabId);
      const isIncognito = targetTab?.isIncognito ?? false;
      const host = extractHost(targetUrl);

      if (
        targetUrl.startsWith('http://') &&
        !options?.bypassCleartextCheck &&
        !httpAllowlist.includes(host) &&
        !sessionHttpApproved.has(host)
      ) {
        updateTab(tabId, (t) => ({
          ...t,
          kind: 'cleartext',
          url: targetUrl,
          cleartextTargetUrl: targetUrl,
          title: `Not secure: ${host}`,
          isLoading: false,
          hasPasswordField: false
        }));
        return;
      }

      const normHost = normalizeDesktopHost(host);
      const desktop = options?.forceDesktop ?? desktopHosts.includes(normHost);

      updateTab(tabId, (t) => {
        let nextStack = t.historyStack;
        let nextIndex = t.historyIndex;
        if (options?.pushHistory !== false) {
          nextStack = [...t.historyStack.slice(0, t.historyIndex + 1), { url: targetUrl, title: host || targetUrl }];
          nextIndex = nextStack.length - 1;
        }
        return {
          ...t,
          url: targetUrl,
          isLoading: true,
          errorMessage: undefined,
          hasPasswordField: false,
          historyStack: nextStack,
          historyIndex: nextIndex
        };
      });

      try {
        const res = await fetch('/api/browse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            desktop,
            adblock: adBlock.enabled,
            allowlist: adBlock.allowlist,
            blockedDomains: adBlock.blockedDomains,
            exceptionDomains: adBlock.exceptionDomains
          })
        });
        const data = (await res.json()) as {
          kind?: string;
          finalUrl?: string;
          title?: string;
          html?: string;
          blockedCount?: number;
          blockedHosts?: string[];
          hasPasswordField?: boolean;
          fileName?: string;
          contentType?: string;
          bytesTotal?: number;
          error?: string;
        };

        if (!res.ok || data.error) {
          updateTab(tabId, (t) => ({
            ...t,
            kind: 'error',
            isLoading: false,
            title: 'Page Load Error',
            errorMessage: data.error || `HTTP ${res.status}`
          }));
          return;
        }

        if (data.kind === 'download') {
          const dlId = Date.now();
          const dlItem: DownloadItem = {
            id: dlId,
            fileName: data.fileName || 'download.bin',
            url: data.finalUrl || targetUrl,
            mime: data.contentType || 'application/octet-stream',
            bytesTotal: data.bytesTotal ?? -1,
            bytesDownloaded: data.bytesTotal ?? 0,
            status: 'completed',
            timestamp: Date.now()
          };
          setDownloads((prev) => [dlItem, ...prev]);
          updateTab(tabId, (t) => ({ ...t, isLoading: false }));
          showToast(`Download started: ${dlItem.fileName}`);
          const a = document.createElement('a');
          a.href = `/api/download?url=${encodeURIComponent(dlItem.url)}&name=${encodeURIComponent(dlItem.fileName)}`;
          a.download = dlItem.fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          return;
        }

        const finalUrl = data.finalUrl || targetUrl;
        const pageTitle = data.title || extractHost(finalUrl) || finalUrl;

        updateTab(tabId, (t) => {
          const updatedStack = t.historyStack.map((entry, idx) =>
            idx === t.historyIndex ? { url: finalUrl, title: pageTitle } : entry
          );
          return {
            ...t,
            kind: 'web',
            url: finalUrl,
            title: pageTitle,
            html: data.html || '',
            isLoading: false,
            blockedCount: data.blockedCount || 0,
            blockedHosts: data.blockedHosts || [],
            hasPasswordField: !!data.hasPasswordField,
            historyStack: updatedStack
          };
        });

        recordHistory(finalUrl, pageTitle, isIncognito);
      } catch (err) {
        updateTab(tabId, (t) => ({
          ...t,
          kind: 'error',
          isLoading: false,
          title: 'Network Error',
          errorMessage: err instanceof Error ? err.message : 'Unable to reach page'
        }));
      }
    },
    [tabs, httpAllowlist, sessionHttpApproved, desktopHosts, adBlock, updateTab, recordHistory, showToast]
  );

  // Hydrate restored session URLs on initial mount
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    tabs.forEach((t, idx) => {
      if (t.url && t.url !== HOME_URL && t.url !== VAULT_URL && idx === activeIndex) {
        void fetchAndRenderUrl(t.id, t.url, { pushHistory: false });
      }
    });
  }, [tabs, activeIndex, fetchAndRenderUrl]);

  // When switching to a restored tab that hasn't loaded HTML yet
  useEffect(() => {
    if (
      activeTab &&
      activeTab.kind === 'home' &&
      activeTab.url !== HOME_URL &&
      activeTab.url !== VAULT_URL &&
      !activeTab.isLoading &&
      !activeTab.html
    ) {
      void fetchAndRenderUrl(activeTab.id, activeTab.url, { pushHistory: false });
    }
  }, [activeTab, fetchAndRenderUrl]);

  const navigateInTab = useCallback(
    (tabId: string, rawInput: string) => {
      const resolved = resolveNavigationInput(rawInput, searchEngine);
      if (resolved.type === 'rejected') return;

      if (resolved.type === 'home') {
        updateTab(tabId, (t) => {
          const nextStack = [...t.historyStack.slice(0, t.historyIndex + 1), { url: HOME_URL, title: 'New Tab' }];
          return {
            ...t,
            kind: 'home',
            url: HOME_URL,
            title: t.isIncognito ? 'Incognito Tab' : 'New Tab',
            html: '',
            isLoading: false,
            blockedCount: 0,
            blockedHosts: [],
            hasPasswordField: false,
            historyStack: nextStack,
            historyIndex: nextStack.length - 1
          };
        });
        return;
      }

      if (resolved.type === 'vault') {
        updateTab(tabId, (t) => {
          const nextStack = [...t.historyStack.slice(0, t.historyIndex + 1), { url: VAULT_URL, title: 'Vault' }];
          return {
            ...t,
            kind: 'vault',
            url: VAULT_URL,
            title: 'Vault',
            html: '',
            isLoading: false,
            blockedCount: 0,
            blockedHosts: [],
            hasPasswordField: false,
            historyStack: nextStack,
            historyIndex: nextStack.length - 1
          };
        });
        return;
      }

      void fetchAndRenderUrl(tabId, resolved.target, { pushHistory: true });
    },
    [searchEngine, updateTab, fetchAndRenderUrl]
  );

  // Listen to messages from proxied iframe (link clicks, forms, password fields, find-in-page)
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (!e.data || e.data.source !== 'spoon-frame' || !activeTab) return;
      if (e.data.type === 'navigate' && e.data.payload?.url) {
        navigateInTab(activeTab.id, String(e.data.payload.url));
      } else if (e.data.type === 'passwordField') {
        updateTab(activeTab.id, (t) => ({ ...t, hasPasswordField: !!e.data.payload?.present }));
      } else if (e.data.type === 'findResult') {
        setFindStats({
          count: Number(e.data.payload?.count || 0),
          active: Number(e.data.payload?.active || 0)
        });
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [activeTab, navigateInTab, updateTab]);

  // Send find-in-page query to iframe
  useEffect(() => {
    if (!findOpen || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { target: 'spoon-frame', type: 'find', query: findQuery, index: findIndex },
      '*'
    );
  }, [findOpen, findQuery, findIndex, activeTab?.html]);

  const createNewTab = useCallback((isIncognito = false, initialUrl?: string) => {
    const tab = makeHomeTab(isIncognito);
    setTabs((prev) => {
      const next = [...prev, tab];
      setActiveIndex(next.length - 1);
      return next;
    });
    if (initialUrl) {
      setTimeout(() => {
        navigateInTab(tab.id, initialUrl);
      }, 0);
    }
  }, [navigateInTab]);

  const closeTab = useCallback(
    (idx: number) => {
      if (tabs.length === 1) {
        setActiveDialog('exit_confirm');
        return;
      }
      setTabs((prev) => prev.filter((_, i) => i !== idx));
      setActiveIndex((cur) => {
        if (idx < cur) return cur - 1;
        if (cur >= tabs.length - 1) return Math.max(0, tabs.length - 2);
        return cur;
      });
    },
    [tabs.length]
  );

  const goBack = () => {
    if (!activeTab || activeTab.historyIndex <= 0) return;
    const prevIdx = activeTab.historyIndex - 1;
    const entry = activeTab.historyStack[prevIdx];
    updateTab(activeTab.id, (t) => ({ ...t, historyIndex: prevIdx }));
    if (entry.url === HOME_URL) {
      updateTab(activeTab.id, (t) => ({ ...t, kind: 'home', url: HOME_URL, title: 'New Tab', html: '', historyIndex: prevIdx }));
    } else if (entry.url === VAULT_URL) {
      updateTab(activeTab.id, (t) => ({ ...t, kind: 'vault', url: VAULT_URL, title: 'Vault', html: '', historyIndex: prevIdx }));
    } else {
      void fetchAndRenderUrl(activeTab.id, entry.url, { pushHistory: false });
    }
  };

  const goForward = () => {
    if (!activeTab || activeTab.historyIndex >= activeTab.historyStack.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const entry = activeTab.historyStack[nextIdx];
    updateTab(activeTab.id, (t) => ({ ...t, historyIndex: nextIdx }));
    if (entry.url === HOME_URL) {
      updateTab(activeTab.id, (t) => ({ ...t, kind: 'home', url: HOME_URL, title: 'New Tab', html: '', historyIndex: nextIdx }));
    } else if (entry.url === VAULT_URL) {
      updateTab(activeTab.id, (t) => ({ ...t, kind: 'vault', url: VAULT_URL, title: 'Vault', html: '', historyIndex: nextIdx }));
    } else {
      void fetchAndRenderUrl(activeTab.id, entry.url, { pushHistory: false });
    }
  };

  const reloadCurrent = () => {
    if (!activeTab || activeTab.kind !== 'web') return;
    void fetchAndRenderUrl(activeTab.id, activeTab.url, { pushHistory: false });
  };

  // Autocomplete suggestions (Bookmark + History)
  const suggestions = useMemo(() => {
    if (!addressFocused) return [];
    const q = addressInput.trim().toLowerCase();
    if (!q) return [];
    const seen = new Set<string>();
    const combined = [...bookmarks, ...history];
    const matches: ManagedItem[] = [];
    for (const it of combined) {
      if (seen.has(it.url)) continue;
      if (it.url.toLowerCase().includes(q) || (it.title || '').toLowerCase().includes(q)) {
        seen.add(it.url);
        matches.push(it);
        if (matches.length >= 6) break;
      }
    }
    return matches;
  }, [addressFocused, addressInput, bookmarks, history]);

  const currentHost = activeTab?.kind === 'web' ? extractHost(activeTab.url) : '';
  const desktopOn = currentHost ? desktopHosts.includes(normalizeDesktopHost(currentHost)) : false;

  // Matching vault credential for autofill pill
  const matchingCredential = useMemo(() => {
    if (!activeTab?.hasPasswordField || !currentHost) return null;
    return (
      credentials.find((c) => {
        const ch = normalizeAllowlistHost(c.host);
        return ch === currentHost || currentHost.endsWith(`.${ch}`);
      }) ?? null
    );
  }, [activeTab?.hasPasswordField, currentHost, credentials]);

  // Filter list fetch & compile
  const syncFilterLists = async (listsToSync: AdBlockState['lists']) => {
    const enabledUrls = listsToSync.filter((l) => l.enabled).map((l) => l.url);
    if (enabledUrls.length === 0) {
      setAdBlock((prev) => ({
        ...prev,
        blockedDomains: [],
        exceptionDomains: [],
        lastParsed: 0,
        lastSkipped: 0
      }));
      return;
    }

    showToast('Updating filter lists...');
    const allDomains = new Set<string>();
    const allExceptions = new Set<string>();
    let totalParsed = 0;
    let totalSkipped = 0;

    for (const url of enabledUrls) {
      try {
        const res = await fetch('/api/filter-list/fetch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          parsed: number;
          skipped: number;
          domains: string[];
          exceptions: string[];
        };
        totalParsed += data.parsed || 0;
        totalSkipped += data.skipped || 0;
        data.domains?.forEach((d) => allDomains.add(d));
        data.exceptions?.forEach((ex) => allExceptions.add(ex));
      } catch {
        // ignore single list failure
      }
    }

    setAdBlock((prev) => ({
      ...prev,
      blockedDomains: Array.from(allDomains).slice(0, 30000),
      exceptionDomains: Array.from(allExceptions).slice(0, 5000),
      lastParsed: totalParsed,
      lastSkipped: totalSkipped,
      lastRefreshMillis: Date.now()
    }));
    showToast(`Loaded ${totalParsed.toLocaleString()} filter rules`);
  };

  const handleMainMenuAction = (action: string) => {
    setActiveDialog(null);
    switch (action) {
      case 'new_tab':
        createNewTab(false);
        return;
      case 'new_incognito':
        createNewTab(true);
        return;
      case 'reload':
        reloadCurrent();
        return;
      case 'find_in_page':
        if (activeTab?.kind === 'web') {
          setFindOpen(true);
          setFindQuery('');
          setFindStats({ count: 0, active: 0 });
        } else {
          showToast('Open a webpage first');
        }
        return;
      case 'toggle_desktop': {
        if (!currentHost) {
          showToast('No site loaded');
          return;
        }
        const norm = normalizeDesktopHost(currentHost);
        const exists = desktopHosts.includes(norm);
        const next = exists ? desktopHosts.filter((h) => h !== norm) : [...desktopHosts, norm];
        setDesktopHosts(next);
        showToast(!exists ? 'Desktop site enabled' : 'Mobile site enabled');
        if (activeTab) {
          void fetchAndRenderUrl(activeTab.id, activeTab.url, {
            pushHistory: false,
            forceDesktop: !exists
          });
        }
        return;
      }
      case 'bookmarks':
        setActiveDialog('bookmarks');
        return;
      case 'add_bookmark': {
        if (!activeTab || activeTab.kind !== 'web') {
          showToast('Open a webpage to bookmark');
          return;
        }
        if (bookmarks.some((b) => b.url === activeTab.url)) {
          showToast('Already bookmarked');
          return;
        }
        setBookmarks((prev) => [
          {
            id: Date.now(),
            type: 'bookmark',
            url: activeTab.url,
            title: activeTab.title || activeTab.url,
            timestamp: Date.now()
          },
          ...prev
        ]);
        showToast('Bookmark added');
        return;
      }
      case 'history':
        setActiveDialog('history');
        return;
      case 'downloads':
        setActiveDialog('downloads');
        return;
      case 'passwords':
        createNewTab(false, VAULT_URL);
        return;
      case 'ad_blocking': {
        const nextEnabled = !adBlock.enabled;
        setAdBlock((prev) => ({ ...prev, enabled: nextEnabled }));
        showToast(nextEnabled ? 'Filterlists Enabled' : 'Filterlists Disabled');
        if (activeTab?.kind === 'web') {
          void fetchAndRenderUrl(activeTab.id, activeTab.url, { pushHistory: false });
        }
        return;
      }
      case 'settings':
        setActiveDialog('settings');
        return;
      case 'about':
        setActiveDialog('about');
        return;
      case 'exit':
        setActiveDialog('exit_confirm');
        return;
    }
  };

  const handleSettingsAction = (action: string) => {
    setActiveDialog(null);
    switch (action) {
      case 'settings_search_engine':
        setActiveDialog('search_engine');
        return;
      case 'settings_allow_http':
        setActiveDialog('http_sites');
        return;
      case 'settings_clear_cache':
        setFavicons({});
        showToast('Cache cleared');
        return;
      case 'settings_clear_history':
        setHistory([]);
        showToast('History cleared');
        return;
      case 'settings_startup_animation':
        setStartupAnim((v) => {
          const next = !v;
          showToast(next ? 'Startup Animation Enabled' : 'Startup Animation Disabled');
          return next;
        });
        return;
      case 'settings_filter_lists':
        setActiveDialog('filter_lists');
        return;
      case 'settings_site_allowlist':
        setActiveDialog('site_allowlist');
        return;
      case 'settings_import_passwords':
        csvInputRef.current?.click();
        return;
      case 'settings_export_passwords': {
        const csv = exportCredentialsCsv(credentials);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'spoon_passwords.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Passwords exported successfully');
        return;
      }
    }
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const imported = importCredentialsCsv(text);
    if (imported.length === 0) {
      showToast('Failed to parse passwords CSV');
      return;
    }
    setCredentials((prev) => {
      const merged = [...prev];
      for (const item of imported) {
        const idx = merged.findIndex((c) => c.host === item.host && c.username === item.username);
        if (idx >= 0) merged[idx] = item;
        else merged.push(item);
      }
      return merged;
    });
    showToast(`Imported ${imported.length} password(s)`);
  };

  return (
    <div className="spoon-app">
      {showSplash && (
        <div className="spoon-splash">
          <SpoonLogoIcon size={88} />
          <div className="spoon-splash-title">Spoon Browser</div>
        </div>
      )}

      {/* Hidden CSV file input for Vault import */}
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        style={{ display: 'none' }}
        onChange={handleCsvFileChange}
      />

      {/* Top Navigation Toolbar (ToolbarController.java) */}
      <header className="spoon-toolbar">
        <button
          type="button"
          className="tb-btn tb-desktop-only"
          title="Back"
          disabled={!activeTab || activeTab.historyIndex <= 0}
          onClick={goBack}
        >
          &#8592;
        </button>
        <button
          type="button"
          className="tb-btn tb-desktop-only"
          title="Go Forward"
          disabled={!activeTab || activeTab.historyIndex >= activeTab.historyStack.length - 1}
          onClick={goForward}
        >
          &#8594;
        </button>
        <button
          type="button"
          className="tb-btn tb-desktop-only"
          title="Previous Tab"
          disabled={tabs.length <= 1}
          onClick={() => setActiveIndex((i) => (i - 1 + tabs.length) % tabs.length)}
        >
          &#9664;
        </button>
        <button
          type="button"
          className="tb-tab-indicator tb-desktop-only"
          title="Open Tab Switcher"
          onClick={() => setSwitcherOpen(true)}
        >
          {activeIndex + 1}/{tabs.length}
        </button>
        <button
          type="button"
          className="tb-btn tb-desktop-only"
          title="Next Tab"
          disabled={tabs.length <= 1}
          onClick={() => setActiveIndex((i) => (i + 1) % tabs.length)}
        >
          &#9654;
        </button>
        <button
          type="button"
          className="tb-btn tb-desktop-only"
          title="New Tab"
          onClick={() => createNewTab(false)}
        >
          +
        </button>

        <div className="tb-address-wrap">
          <input
            type="text"
            className={`tb-address ${activeTab?.isIncognito ? 'incognito' : ''}`}
            placeholder={activeTab?.isIncognito ? 'Incognito Search or URL' : 'Search or enter address'}
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            onFocus={(e) => {
              setAddressFocused(true);
              e.currentTarget.select();
            }}
            onBlur={() => {
              setTimeout(() => setAddressFocused(false), 160);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && activeTab && addressInput.trim()) {
                e.preventDefault();
                navigateInTab(activeTab.id, addressInput);
                e.currentTarget.blur();
                setAddressFocused(false);
              }
            }}
            spellCheck={false}
            autoComplete="off"
          />

          {activeTab?.kind === 'web' && activeTab.blockedCount > 0 && (
            <span className="tb-address-shield" title={`Blocked ${activeTab.blockedCount} ad/tracker requests`}>
              &#128737; {activeTab.blockedCount}
            </span>
          )}

          {suggestions.length > 0 && (
            <div className="tb-suggestions">
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="tb-suggestion-item"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (activeTab) navigateInTab(activeTab.id, s.url);
                    setAddressFocused(false);
                  }}
                >
                  <span className="tb-suggestion-title">{s.title || s.url}</span>
                  <span className="tb-suggestion-url">{s.url}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className="tb-tab-badge"
          title="Open Tab Switcher"
          onClick={() => setSwitcherOpen(true)}
        >
          {tabs.length}
        </button>

        <button
          type="button"
          className="tb-btn menu-btn"
          title="Open Menu"
          onClick={() => setActiveDialog((d) => (d === 'main_menu' ? null : 'main_menu'))}
        >
          &#9776;
        </button>
      </header>

      {/* Main Content Area */}
      <main className="spoon-viewport">
        {activeTab?.isLoading && <div className="spoon-progress" style={{ width: '78%' }} />}

        {activeTab?.kind === 'home' && (
          <HomePage
            isIncognito={activeTab.isIncognito}
            bookmarks={bookmarks}
            favicons={favicons}
            onSearch={(q) => navigateInTab(activeTab.id, getSearchUrlFor(q, searchEngine))}
            onOpenUrl={(url) => navigateInTab(activeTab.id, url)}
            onOpenBookmarkManager={() => setActiveDialog('bookmarks')}
          />
        )}

        {activeTab?.kind === 'vault' && (
          <VaultPage
            credentials={credentials}
            onSaveCredential={(cred, orig) => {
              setCredentials((prev) => {
                let next = [...prev];
                if (orig) {
                  next = next.filter((c) => !(c.host === orig.host && c.username === orig.username));
                }
                const existingIdx = next.findIndex(
                  (c) => c.host === cred.host && c.username === cred.username
                );
                if (existingIdx >= 0) next[existingIdx] = cred;
                else next.push(cred);
                return next;
              });
            }}
            onDeleteCredential={(host, username) =>
              setCredentials((prev) => prev.filter((c) => !(c.host === host && c.username === username)))
            }
            onShowToast={showToast}
          />
        )}

        {activeTab?.kind === 'cleartext' && activeTab.cleartextTargetUrl && (
          <CleartextPage
            targetUrl={activeTab.cleartextTargetUrl}
            onUpgradeHttps={() => {
              const upgraded = activeTab.cleartextTargetUrl!.replace(/^http:\/\//i, 'https://');
              void fetchAndRenderUrl(activeTab.id, upgraded, { pushHistory: false });
            }}
            onContinueHttp={() => {
              const target = activeTab.cleartextTargetUrl!;
              const h = extractHost(target);
              if (h) {
                setSessionHttpApproved((prev) => new Set(prev).add(h));
              }
              void fetchAndRenderUrl(activeTab.id, target, {
                pushHistory: false,
                bypassCleartextCheck: true
              });
            }}
            onGoBack={() => {
              if (activeTab.historyIndex > 0) goBack();
              else navigateInTab(activeTab.id, HOME_URL);
            }}
          />
        )}

        {activeTab?.kind === 'error' && (
          <div className="spoon-cleartext">
            <div className="spoon-cleartext-inner">
              <div className="spoon-cleartext-icon">&#9888;</div>
              <h1>Could not load page</h1>
              <div className="spoon-cleartext-host">{activeTab.url}</div>
              <p>{activeTab.errorMessage || 'Unknown network error'}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void fetchAndRenderUrl(activeTab.id, activeTab.url, { pushHistory: false })}
              >
                Try again
              </button>
              <button
                type="button"
                className="btn-tertiary"
                onClick={() => navigateInTab(activeTab.id, HOME_URL)}
              >
                Home page
              </button>
            </div>
          </div>
        )}

        {activeTab?.kind === 'web' && (
          <iframe
            ref={iframeRef}
            title={activeTab.title}
            className="spoon-webview-frame"
            sandbox="allow-scripts allow-forms"
            srcDoc={activeTab.html}
          />
        )}

        {/* Vault Autofill Pill (VaultPillController) */}
        {matchingCredential && activeTab?.kind === 'web' && (
          <div
            className="spoon-vault-pill"
            onClick={() => {
              iframeRef.current?.contentWindow?.postMessage(
                {
                  target: 'spoon-frame',
                  type: 'autofill',
                  username: matchingCredential.username,
                  password: matchingCredential.password
                },
                '*'
              );
              showToast(`Autofilled ${matchingCredential.username}`);
            }}
          >
            <span>&#128273; Vault: {matchingCredential.username}</span>
            <button type="button" className="spoon-vault-pill-action">
              Fill
            </button>
          </div>
        )}
      </main>

      {/* Find in Page Floating Bar (MenuController.java) */}
      {findOpen && (
        <div className="spoon-find-bar">
          <input
            type="text"
            placeholder="Find..."
            value={findQuery}
            autoFocus
            onChange={(e) => {
              setFindQuery(e.target.value);
              setFindIndex(0);
            }}
          />
          <span className="spoon-find-count">
            {findStats.count === 0 ? '0/0' : `${findStats.active}/${findStats.count}`}
          </span>
          <button
            type="button"
            onClick={() => setFindIndex((i) => i - 1)}
            title="Previous match"
          >
            &#8743;
          </button>
          <button
            type="button"
            onClick={() => setFindIndex((i) => i + 1)}
            title="Next match"
          >
            &#8744;
          </button>
          <button
            type="button"
            className="close"
            onClick={() => {
              setFindQuery('');
              iframeRef.current?.contentWindow?.postMessage(
                { target: 'spoon-frame', type: 'find', query: '', index: 0 },
                '*'
              );
              setFindOpen(false);
            }}
          >
            X
          </button>
        </div>
      )}

      {/* Tab Switcher Overlay */}
      {switcherOpen && (
        <TabSwitcher
          tabs={tabs}
          activeIndex={activeIndex}
          favicons={favicons}
          onSelectTab={(idx) => {
            setActiveIndex(idx);
            setSwitcherOpen(false);
          }}
          onCloseTab={closeTab}
          onNewTab={() => {
            createNewTab(false);
            setSwitcherOpen(false);
          }}
          onDone={() => setSwitcherOpen(false)}
        />
      )}

      {/* Top-Right Anchored Menus & Dialogs */}
      {activeDialog === 'main_menu' && (
        <MainMenuPopup
          desktopOn={desktopOn}
          adBlockOn={adBlock.enabled}
          onAction={handleMainMenuAction}
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'settings' && (
        <SettingsMenuPopup
          startupAnimationOn={startupAnim}
          onAction={handleSettingsAction}
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'search_engine' && (
        <SearchEnginePopup
          current={searchEngine}
          onSelect={(eng) => {
            setSearchEngine(eng);
            setActiveDialog(null);
            showToast(`${eng.charAt(0).toUpperCase() + eng.slice(1)} set as default`);
          }}
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'bookmarks' && (
        <ItemManagerModal
          title="Bookmarks"
          mode="bookmark"
          items={bookmarks}
          onClose={() => setActiveDialog(null)}
          onNavigate={(url) => activeTab && navigateInTab(activeTab.id, url)}
          onOpenInNewTab={(url) => createNewTab(false, url)}
          onUpdateItem={(id, newTitle, newUrl) =>
            setBookmarks((prev) =>
              prev.map((b) => (b.id === id ? { ...b, title: newTitle || newUrl, url: newUrl } : b))
            )
          }
          onDeleteItems={(ids) => setBookmarks((prev) => prev.filter((b) => !ids.includes(b.id)))}
          onClearAll={() => {
            setBookmarks([]);
            showToast('Bookmarks cleared');
          }}
          onAddBookmark={(t, u) => {
            const url = u.startsWith('http://') || u.startsWith('https://') ? u : `https://${u}`;
            setBookmarks((prev) => [
              { id: Date.now(), type: 'bookmark', title: t || url, url, timestamp: Date.now() },
              ...prev
            ]);
            showToast('Bookmark added');
          }}
          onShowToast={showToast}
        />
      )}

      {activeDialog === 'history' && (
        <ItemManagerModal
          title="History"
          mode="history"
          items={history}
          onClose={() => setActiveDialog(null)}
          onNavigate={(url) => activeTab && navigateInTab(activeTab.id, url)}
          onOpenInNewTab={(url) => createNewTab(false, url)}
          onUpdateItem={(id, newTitle, newUrl) =>
            setHistory((prev) =>
              prev.map((h) => (h.id === id ? { ...h, title: newTitle || newUrl, url: newUrl } : h))
            )
          }
          onDeleteItems={(ids) => setHistory((prev) => prev.filter((h) => !ids.includes(h.id)))}
          onClearAll={() => {
            setHistory([]);
            showToast('History cleared');
          }}
          onSaveAsBookmark={(item) => {
            if (bookmarks.some((b) => b.url === item.url)) {
              showToast('Already bookmarked');
              return;
            }
            setBookmarks((prev) => [
              { id: Date.now(), type: 'bookmark', title: item.title || item.url, url: item.url, timestamp: Date.now() },
              ...prev
            ]);
            showToast('Saved as bookmark');
          }}
          onShowToast={showToast}
        />
      )}

      {activeDialog === 'filter_lists' && (
        <FilterListsMenuPopup
          adBlock={adBlock}
          onOpenDialog={(d) => setActiveDialog(d)}
          onAddCustomUrl={(url) => {
            if (!url.toLowerCase().startsWith('https://')) {
              showToast('Only https:// URLs are supported');
              return;
            }
            if (adBlock.lists.some((l) => l.url === url)) {
              showToast('Already subscribed');
              return;
            }
            const nextLists = [...adBlock.lists, { url, title: url, enabled: true, source: 'custom' as const }];
            setAdBlock((prev) => ({ ...prev, lists: nextLists }));
            void syncFilterLists(nextLists);
          }}
          onUpdateAll={() => void syncFilterLists(adBlock.lists)}
          onSetAutoHours={(hours) => {
            setAdBlock((prev) => ({ ...prev, autoUpdateHours: hours }));
            showToast('Auto-update updated');
          }}
          onClearAll={() => {
            setAdBlock((prev) => ({
              ...prev,
              lists: [],
              blockedDomains: [],
              exceptionDomains: [],
              lastParsed: 0,
              lastSkipped: 0
            }));
            showToast('All filter lists cleared');
          }}
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'preset_catalog' && (
        <PresetCatalogModal
          adBlock={adBlock}
          onTogglePreset={(url, title) => {
            const exists = adBlock.lists.some((l) => l.url === url);
            const nextLists = exists
              ? adBlock.lists.filter((l) => l.url !== url)
              : [...adBlock.lists, { url, title, enabled: true, source: 'preset' as const }];
            setAdBlock((prev) => ({ ...prev, lists: nextLists }));
            showToast(exists ? `Unsubscribed: ${title}` : `Subscribed: ${title}`);
            void syncFilterLists(nextLists);
          }}
          onClose={() => setActiveDialog('filter_lists')}
        />
      )}

      {activeDialog === 'manage_subs' && (
        <ManageSubscriptionsModal
          adBlock={adBlock}
          onToggleEnabled={(url) => {
            const nextLists = adBlock.lists.map((l) =>
              l.url === url ? { ...l, enabled: !l.enabled } : l
            );
            setAdBlock((prev) => ({ ...prev, lists: nextLists }));
            void syncFilterLists(nextLists);
          }}
          onRemove={(url) => {
            const nextLists = adBlock.lists.filter((l) => l.url !== url);
            setAdBlock((prev) => ({ ...prev, lists: nextLists }));
            void syncFilterLists(nextLists);
          }}
          onUpdateAll={() => void syncFilterLists(adBlock.lists)}
          onClose={() => setActiveDialog('filter_lists')}
        />
      )}

      {activeDialog === 'site_allowlist' && (
        <SiteAllowlistModal
          allowlist={adBlock.allowlist}
          onAddHost={(host) => {
            if (adBlock.allowlist.includes(host)) {
              showToast('Already in allowlist');
              return;
            }
            setAdBlock((prev) => ({ ...prev, allowlist: [...prev.allowlist, host].sort() }));
            showToast(`Ads allowed on ${host}`);
          }}
          onRemoveHost={(host) => {
            setAdBlock((prev) => ({ ...prev, allowlist: prev.allowlist.filter((h) => h !== host) }));
            showToast(`Ads blocked on ${host}`);
          }}
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'http_sites' && (
        <HttpSitesModal
          hosts={httpAllowlist}
          onAddHost={(host) => {
            if (!httpAllowlist.includes(host)) {
              setHttpAllowlist((prev) => [...prev, host].sort());
              showToast(`Added ${host}`);
            }
          }}
          onRemoveHost={(host) => {
            setHttpAllowlist((prev) => prev.filter((h) => h !== host));
            showToast(`Removed ${host}`);
          }}
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'downloads' && (
        <DownloadsModal
          downloads={downloads}
          onSaveFile={(item) => {
            const a = document.createElement('a');
            a.href = `/api/download?url=${encodeURIComponent(item.url)}&name=${encodeURIComponent(item.fileName)}`;
            a.download = item.fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }}
          onRemoveItem={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
          onClearFinished={() =>
            setDownloads((prev) => prev.filter((d) => d.status === 'running' || d.status === 'pending'))
          }
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'about' && (
        <AboutModal
          tabCount={tabs.length}
          bookmarkCount={bookmarks.length}
          historyCount={history.length}
          adBlockRuleCount={adBlock.blockedDomains.length + adBlock.exceptionDomains.length + 48}
          onClose={() => setActiveDialog(null)}
        />
      )}

      {activeDialog === 'exit_confirm' && (
        <ExitConfirmModal
          onCancel={() => setActiveDialog(null)}
          onConfirmReset={() => {
            setTabs([makeHomeTab(false)]);
            setActiveIndex(0);
            setSessionHttpApproved(new Set());
            setActiveDialog(null);
            showToast('Session reset');
          }}
        />
      )}

      {toast && <div className="spoon-toast">{toast}</div>}
    </div>
  );
}

export default App;
