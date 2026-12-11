import React, { useState } from 'react';
import type { ActiveDialog, AdBlockState, DownloadItem, SearchEngineId } from '../types';
import { humanFileSize, normalizeAllowlistHost, PRESET_CATALOG, SEARCH_ENGINES } from '../utils/navigation';
import { MenuSvgIcon, SpoonLogoIcon } from './SpoonIcons';

interface MainMenuProps {
  desktopOn: boolean;
  adBlockOn: boolean;
  onAction: (action: string) => void;
  onClose: () => void;
}

export const MainMenuPopup: React.FC<MainMenuProps> = ({
  desktopOn,
  adBlockOn,
  onAction,
  onClose
}) => {
  const row = (id: string, icon: string, label: string, opts?: { check?: boolean; chevron?: boolean; danger?: boolean }) => (
    <button
      key={id}
      type="button"
      className={`spoon-menu-row ${opts?.danger ? 'danger' : ''}`}
      onClick={() => onAction(id)}
    >
      <span className="spoon-menu-row-icon">
        <MenuSvgIcon name={icon} />
      </span>
      <span className="spoon-menu-row-label">{label}</span>
      {opts?.check !== undefined && (
        <span className="spoon-menu-check" style={{ visibility: opts.check ? 'visible' : 'hidden' }}>
          &#10003;
        </span>
      )}
      {opts?.chevron && <span className="spoon-menu-chevron">&#8250;</span>}
    </button>
  );

  return (
    <div className="spoon-backdrop" onClick={onClose}>
      <div className="spoon-menu-popup" onClick={(e) => e.stopPropagation()}>
        {row('new_tab', 'new_tab', 'New Tab')}
        {row('new_incognito', 'incognito', 'New Incognito')}
        {row('reload', 'reload', 'Reload')}
        <div className="spoon-menu-divider" />
        {row('find_in_page', 'search', 'Find in Page')}
        {row('toggle_desktop', 'desktop', 'Desktop Site', { check: desktopOn })}
        <div className="spoon-menu-divider" />
        {row('bookmarks', 'bookmark', 'Bookmarks')}
        {row('add_bookmark', 'bookmark_add', 'Add Bookmark')}
        {row('history', 'history', 'History')}
        {row('downloads', 'download', 'Downloads')}
        <div className="spoon-menu-divider" />
        {row('passwords', 'key', 'Passwords')}
        {row('ad_blocking', 'shield', 'Ad Blocking', { check: adBlockOn })}
        <div className="spoon-menu-divider" />
        {row('settings', 'settings', 'Settings', { chevron: true })}
        <div className="spoon-menu-divider" />
        {row('about', 'info', 'About')}
        <div className="spoon-menu-divider" />
        {row('exit', 'exit', 'Exit', { danger: true })}
      </div>
    </div>
  );
};

interface SettingsMenuProps {
  startupAnimationOn: boolean;
  onAction: (action: string) => void;
  onClose: () => void;
}

export const SettingsMenuPopup: React.FC<SettingsMenuProps> = ({
  startupAnimationOn,
  onAction,
  onClose
}) => {
  const row = (id: string, icon: string, label: string, check?: boolean) => (
    <button key={id} type="button" className="spoon-menu-row" onClick={() => onAction(id)}>
      <span className="spoon-menu-row-icon">
        <MenuSvgIcon name={icon} />
      </span>
      <span className="spoon-menu-row-label">{label}</span>
      {check !== undefined && (
        <span className="spoon-menu-check" style={{ visibility: check ? 'visible' : 'hidden' }}>
          &#10003;
        </span>
      )}
    </button>
  );

  return (
    <div className="spoon-backdrop" onClick={onClose}>
      <div className="spoon-menu-popup" onClick={(e) => e.stopPropagation()}>
        {row('settings_search_engine', 'search', 'Search engine')}
        {row('settings_allow_http', 'http', 'Allow HTTP sites')}
        <div className="spoon-menu-divider" />
        {row('settings_clear_cache', 'trash', 'Clear cache')}
        {row('settings_clear_history', 'history', 'Clear history')}
        <div className="spoon-menu-divider" />
        {row('settings_startup_animation', 'settings', 'Startup animation', startupAnimationOn)}
        {row('settings_filter_lists', 'shield', 'Manage filter lists')}
        {row('settings_site_allowlist', 'shield', 'Site allowlist')}
        <div className="spoon-menu-divider" />
        {row('settings_import_passwords', 'import', 'Import passwords (CSV)')}
        {row('settings_export_passwords', 'export', 'Export passwords (CSV)')}
      </div>
    </div>
  );
};

interface SearchEnginePopupProps {
  current: SearchEngineId;
  onSelect: (engine: SearchEngineId) => void;
  onClose: () => void;
}

export const SearchEnginePopup: React.FC<SearchEnginePopupProps> = ({
  current,
  onSelect,
  onClose
}) => (
  <div className="spoon-backdrop" onClick={onClose}>
    <div className="spoon-menu-popup" onClick={(e) => e.stopPropagation()}>
      {SEARCH_ENGINES.map((eng) => (
        <button
          key={eng.id}
          type="button"
          className="spoon-menu-row"
          onClick={() => onSelect(eng.id)}
        >
          <span className="spoon-menu-row-icon">
            <MenuSvgIcon name="search" />
          </span>
          <span className="spoon-menu-row-label">{eng.label}</span>
          <span className="spoon-menu-check" style={{ visibility: current === eng.id ? 'visible' : 'hidden' }}>
            &#10003;
          </span>
        </button>
      ))}
    </div>
  </div>
);

interface FilterListsMenuProps {
  adBlock: AdBlockState;
  onOpenDialog: (dialog: ActiveDialog) => void;
  onAddCustomUrl: (url: string) => void;
  onUpdateAll: () => void;
  onSetAutoHours: (hours: number) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export const FilterListsMenuPopup: React.FC<FilterListsMenuProps> = ({
  adBlock,
  onOpenDialog,
  onAddCustomUrl,
  onUpdateAll,
  onSetAutoHours,
  onClearAll,
  onClose
}) => {
  const [customModal, setCustomModal] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [autoModal, setAutoModal] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);

  const enabledCount = adBlock.lists.filter((l) => l.enabled).length;
  const formatHours = (h: number) => {
    if (h === 0) return 'off';
    if (h === 6) return 'every 6 hours';
    if (h === 12) return 'every 12 hours';
    if (h === 24) return 'every day';
    if (h === 72) return 'every 3 days';
    return 'every week';
  };

  const summary =
    `Filterlists: ${adBlock.enabled ? 'Enabled' : 'Disabled'}\n` +
    `${enabledCount} of ${adBlock.lists.length} lists active` +
    (adBlock.lastParsed > 0 || adBlock.lastSkipped > 0
      ? `\nLast parse: ${adBlock.lastParsed} rules loaded` +
        (adBlock.lastSkipped > 0 ? `, ${adBlock.lastSkipped} skipped` : '')
      : '') +
    `\nAuto-update: ${formatHours(adBlock.autoUpdateHours)}`;

  return (
    <div className="spoon-backdrop" onClick={onClose}>
      <div className="spoon-menu-popup" onClick={(e) => e.stopPropagation()}>
        <div className="spoon-menu-summary">{summary}</div>
        <div className="spoon-menu-divider" />
        <button type="button" className="spoon-menu-row" onClick={() => onOpenDialog('preset_catalog')}>
          <span className="spoon-menu-row-icon"><MenuSvgIcon name="bookmark" /></span>
          <span className="spoon-menu-row-label">Preset catalog</span>
        </button>
        <button type="button" className="spoon-menu-row" onClick={() => onOpenDialog('manage_subs')}>
          <span className="spoon-menu-row-icon"><MenuSvgIcon name="settings" /></span>
          <span className="spoon-menu-row-label">Manage subscriptions</span>
        </button>
        <button type="button" className="spoon-menu-row" onClick={() => setCustomModal(true)}>
          <span className="spoon-menu-row-icon"><MenuSvgIcon name="import" /></span>
          <span className="spoon-menu-row-label">Add custom URL</span>
        </button>
        <div className="spoon-menu-divider" />
        <button type="button" className="spoon-menu-row" onClick={onUpdateAll}>
          <span className="spoon-menu-row-icon"><MenuSvgIcon name="reload" /></span>
          <span className="spoon-menu-row-label">Update all subscriptions</span>
        </button>
        <button type="button" className="spoon-menu-row" onClick={() => setAutoModal(true)}>
          <span className="spoon-menu-row-icon"><MenuSvgIcon name="history" /></span>
          <span className="spoon-menu-row-label">Auto-update interval</span>
        </button>
        <div className="spoon-menu-divider" />
        <button type="button" className="spoon-menu-row" onClick={() => onOpenDialog('site_allowlist')}>
          <span className="spoon-menu-row-icon"><MenuSvgIcon name="shield" /></span>
          <span className="spoon-menu-row-label">Site allowlist</span>
        </button>
        <button type="button" className="spoon-menu-row danger" onClick={() => setClearConfirm(true)}>
          <span className="spoon-menu-row-icon"><MenuSvgIcon name="exit" /></span>
          <span className="spoon-menu-row-label">Clear all lists</span>
        </button>
      </div>

      {customModal && (
        <div className="spoon-modal-backdrop" onClick={() => setCustomModal(false)}>
          <div className="spoon-modal" style={{ maxWidth: 380, padding: 18 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>Add Custom Filter List</h3>
            <p style={{ margin: '0 0 12px', color: '#8e8e93', fontSize: 13 }}>
              Enter the full URL of a filter list (must start with https://)
            </p>
            <input
              type="text"
              className="spoon-search-input"
              placeholder="https://example.com/filter.txt"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              style={{ width: '100%', marginBottom: 14 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="vault-btn" style={{ flex: 1 }} onClick={() => setCustomModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="vault-btn primary"
                style={{ flex: 1 }}
                onClick={() => {
                  onAddCustomUrl(customUrl.trim());
                  setCustomUrl('');
                  setCustomModal(false);
                }}
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {autoModal && (
        <div className="spoon-modal-backdrop" onClick={() => setAutoModal(false)}>
          <div className="spoon-modal" style={{ maxWidth: 340 }} onClick={(e) => e.stopPropagation()}>
            <div className="spoon-modal-header">
              <h3 className="spoon-modal-title">Auto-update Filter Lists</h3>
              <button type="button" className="spoon-modal-close" onClick={() => setAutoModal(false)}>
                &#10005;
              </button>
            </div>
            <div className="spoon-menu-divider" />
            {[
              [0, 'Off (manual only)'],
              [6, 'Every 6 hours'],
              [12, 'Every 12 hours'],
              [24, 'Every day'],
              [72, 'Every 3 days'],
              [168, 'Every week']
            ].map(([hrs, label]) => (
              <button
                key={String(hrs)}
                type="button"
                className="spoon-menu-row"
                onClick={() => {
                  onSetAutoHours(Number(hrs));
                  setAutoModal(false);
                }}
              >
                <span className="spoon-menu-row-label">{label}</span>
                {adBlock.autoUpdateHours === Number(hrs) && (
                  <span className="spoon-menu-check">&#10003;</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {clearConfirm && (
        <div className="spoon-modal-backdrop" onClick={() => setClearConfirm(false)}>
          <div className="spoon-modal" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <div className="spoon-modal-header">
              <h3 className="spoon-modal-title">Clear all lists?</h3>
            </div>
            <div style={{ padding: '0 16px 16px', color: '#8e8e93', fontSize: 13 }}>
              This removes every custom subscription and resets downloaded filter rules.
            </div>
            <div className="spoon-menu-divider" />
            <div style={{ display: 'flex' }}>
              <button type="button" className="spoon-modal-footer-btn" style={{ color: '#ededed' }} onClick={() => setClearConfirm(false)}>
                Cancel
              </button>
              <div style={{ width: 1, background: '#2c2c2e' }} />
              <button
                type="button"
                className="spoon-modal-footer-btn danger"
                onClick={() => {
                  onClearAll();
                  setClearConfirm(false);
                }}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const PresetCatalogModal: React.FC<{
  adBlock: AdBlockState;
  onTogglePreset: (url: string, title: string) => void;
  onClose: () => void;
}> = ({ adBlock, onTogglePreset, onClose }) => (
  <div className="spoon-modal-backdrop" onClick={onClose}>
    <div className="spoon-modal" onClick={(e) => e.stopPropagation()}>
      <div className="spoon-modal-header">
        <h3 className="spoon-modal-title">Preset Catalog</h3>
        <button type="button" className="spoon-modal-close" onClick={onClose}>&#10005;</button>
      </div>
      <div className="spoon-menu-divider" />
      <div className="spoon-modal-body">
        {PRESET_CATALOG.map((p) => {
          const subbed = adBlock.lists.some((l) => l.url === p.url);
          return (
            <div key={p.url} className="spoon-list-row" onClick={() => onTogglePreset(p.url, p.title)}>
              <div className="spoon-list-row-main">
                <div className="spoon-list-row-title">{p.title}</div>
                <div className="spoon-list-row-sub">{p.description}</div>
              </div>
              {subbed && <span className="spoon-menu-check">&#10003;</span>}
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

export const ManageSubscriptionsModal: React.FC<{
  adBlock: AdBlockState;
  onToggleEnabled: (url: string) => void;
  onRemove: (url: string) => void;
  onUpdateAll: () => void;
  onClose: () => void;
}> = ({ adBlock, onToggleEnabled, onRemove, onUpdateAll, onClose }) => (
  <div className="spoon-modal-backdrop" onClick={onClose}>
    <div className="spoon-modal" onClick={(e) => e.stopPropagation()}>
      <div className="spoon-modal-header">
        <h3 className="spoon-modal-title">Manage Subscriptions</h3>
        <button type="button" className="spoon-modal-close" onClick={onClose}>&#10005;</button>
      </div>
      <div className="spoon-menu-divider" />
      <div className="spoon-modal-body">
        {adBlock.lists.length === 0 ? (
          <div className="spoon-empty">No subscriptions yet</div>
        ) : (
          adBlock.lists.map((l) => (
            <div key={l.url} className="spoon-list-row" onClick={() => onToggleEnabled(l.url)}>
              <div className="spoon-list-row-main">
                <div className="spoon-list-row-title">{l.title}</div>
                <div className="spoon-list-row-sub">{l.url}</div>
              </div>
              <span className="spoon-menu-check" style={{ opacity: l.enabled ? 1 : 0.2 }}>&#10003;</span>
              <button
                type="button"
                className="spoon-modal-close"
                style={{ color: '#ff5a4d' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(l.url);
                }}
              >
                &#10005;
              </button>
            </div>
          ))
        )}
      </div>
      <div className="spoon-menu-divider" />
      <button type="button" className="spoon-modal-footer-btn" onClick={onUpdateAll}>
        Update All
      </button>
    </div>
  </div>
);

export const SiteAllowlistModal: React.FC<{
  allowlist: string[];
  onAddHost: (host: string) => void;
  onRemoveHost: (host: string) => void;
  onClose: () => void;
}> = ({ allowlist, onAddHost, onRemoveHost, onClose }) => {
  const [input, setInput] = useState('');

  const handleAdd = () => {
    const clean = normalizeAllowlistHost(input);
    if (!clean) return;
    onAddHost(clean);
    setInput('');
  };

  return (
    <div className="spoon-modal-backdrop" onClick={onClose}>
      <div className="spoon-modal" onClick={(e) => e.stopPropagation()}>
        <div className="spoon-modal-header">
          <h3 className="spoon-modal-title">Site allowlist ({allowlist.length})</h3>
          <button type="button" className="spoon-modal-close" onClick={onClose}>&#10005;</button>
        </div>
        <div className="spoon-search-row">
          <input
            type="text"
            className="spoon-search-input"
            placeholder="example.com"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
          <button type="button" className="spoon-sort-btn" onClick={handleAdd}>
            Add host
          </button>
        </div>
        <div className="spoon-modal-body">
          {allowlist.length === 0 ? (
            <div className="spoon-empty">
              Ads are blocked everywhere. Add a host above to allow ads on that site and its subdomains.
            </div>
          ) : (
            allowlist.map((host) => (
              <div key={host} className="spoon-list-row" onClick={() => onRemoveHost(host)}>
                <div className="spoon-list-row-main">
                  <div className="spoon-list-row-title">{host}</div>
                </div>
                <span style={{ color: '#ff5a4d', fontSize: 12 }}>Remove</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const HttpSitesModal: React.FC<{
  hosts: string[];
  onAddHost: (host: string) => void;
  onRemoveHost: (host: string) => void;
  onClose: () => void;
}> = ({ hosts, onAddHost, onRemoveHost, onClose }) => {
  const [input, setInput] = useState('');

  const handleAdd = () => {
    const clean = normalizeAllowlistHost(input);
    if (!clean) return;
    onAddHost(clean);
    setInput('');
  };

  return (
    <div className="spoon-modal-backdrop" onClick={onClose}>
      <div className="spoon-modal" onClick={(e) => e.stopPropagation()}>
        <div className="spoon-modal-header">
          <h3 className="spoon-modal-title">Allow HTTP sites</h3>
          <button type="button" className="spoon-modal-close" onClick={onClose}>&#10005;</button>
        </div>
        <div className="spoon-search-row">
          <input
            type="text"
            className="spoon-search-input"
            placeholder="192.168.1.100 or router.example.com"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
          <button type="button" className="spoon-sort-btn" onClick={handleAdd}>
            Add site
          </button>
        </div>
        <div className="spoon-modal-body">
          {hosts.length === 0 ? (
            <div className="spoon-empty">No sites added yet.</div>
          ) : (
            hosts.map((host) => (
              <div key={host} className="spoon-list-row">
                <span className="spoon-menu-row-icon"><MenuSvgIcon name="http" /></span>
                <div className="spoon-list-row-main">
                  <div className="spoon-list-row-title">{host}</div>
                </div>
                <button
                  type="button"
                  className="spoon-modal-close"
                  style={{ color: '#ff5a4d', fontSize: 13 }}
                  onClick={() => onRemoveHost(host)}
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const DownloadsModal: React.FC<{
  downloads: DownloadItem[];
  onSaveFile: (item: DownloadItem) => void;
  onRemoveItem: (id: number) => void;
  onClearFinished: () => void;
  onClose: () => void;
}> = ({ downloads, onSaveFile, onRemoveItem, onClearFinished, onClose }) => (
  <div className="spoon-modal-backdrop" onClick={onClose}>
    <div className="spoon-modal" onClick={(e) => e.stopPropagation()}>
      <div className="spoon-modal-header">
        <h3 className="spoon-modal-title">Downloads</h3>
        {downloads.length > 0 && <span className="spoon-count-badge">{downloads.length}</span>}
        <button type="button" className="spoon-modal-close" onClick={onClose}>&#10005;</button>
      </div>
      <div className="spoon-menu-divider" />
      <div className="spoon-modal-body">
        {downloads.length === 0 ? (
          <div className="spoon-empty">
            <div style={{ fontSize: 34, marginBottom: 10 }}>&#8595;</div>
            No downloads yet
          </div>
        ) : (
          downloads.map((d) => {
            const glyph =
              d.status === 'completed' ? '✓' : d.status === 'failed' ? '✕' : d.status === 'paused' ? '⏸' : '↓';
            const color =
              d.status === 'completed' ? '#4caf50' : d.status === 'failed' ? '#e57373' : d.status === 'paused' ? '#ffb74d' : '#4d6bfe';
            return (
              <div key={d.id} className="spoon-list-row" onClick={() => onSaveFile(d)}>
                <div className="spoon-list-row-main">
                  <div className="spoon-list-row-title">{d.fileName}</div>
                  <div className="spoon-list-row-sub">
                    <span style={{ color, marginRight: 6 }}>{glyph}</span>
                    {d.status === 'completed'
                      ? `Complete (${humanFileSize(d.bytesTotal)})`
                      : d.status === 'failed'
                      ? 'Failed'
                      : `Downloading ${humanFileSize(d.bytesDownloaded)}`}
                  </div>
                </div>
                <button
                  type="button"
                  className="spoon-modal-close"
                  style={{ color: '#ff5a4d' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveItem(d.id);
                  }}
                >
                  &#10005;
                </button>
              </div>
            );
          })
        )}
      </div>
      <div className="spoon-menu-divider" />
      <button type="button" className="spoon-modal-footer-btn" onClick={onClearFinished}>
        Clear finished
      </button>
    </div>
  </div>
);

export const AboutModal: React.FC<{
  tabCount: number;
  bookmarkCount: number;
  historyCount: number;
  adBlockRuleCount: number;
  onClose: () => void;
}> = ({ tabCount, bookmarkCount, historyCount, adBlockRuleCount, onClose }) => (
  <div className="spoon-modal-backdrop" onClick={onClose}>
    <div className="spoon-modal" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
      <div className="spoon-modal-header">
        <h3 className="spoon-modal-title">About</h3>
        <button type="button" className="spoon-modal-close" onClick={onClose}>&#10005;</button>
      </div>
      <div className="spoon-menu-divider" />
      <div className="spoon-modal-body" style={{ padding: '24px 24px 20px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <SpoonLogoIcon size={84} />
        </div>
        <div style={{ fontSize: 19, fontWeight: 700, color: '#ededed', marginTop: 14 }}>
          Spoon Browser
        </div>
        <div style={{ marginTop: 8 }}>
          <span className="spoon-count-badge">4.0.2</span>
        </div>

        <div
          style={{
            marginTop: 22,
            background: '#2c2c2e',
            borderRadius: 12,
            overflow: 'hidden',
            textAlign: 'left'
          }}
        >
          {[
            ['Engine', 'Spoon Web Proxy'],
            ['Tabs', String(tabCount)],
            ['Bookmarks', String(bookmarkCount)],
            ['History', String(historyCount)],
            ['Ad Block rules', String(adBlockRuleCount)]
          ].map(([label, val], i, arr) => (
            <div key={label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '13px 18px', fontSize: 14 }}>
                <span style={{ color: '#ededed' }}>{label}</span>
                <span style={{ color: '#9a9a9a' }}>{val}</span>
              </div>
              {i < arr.length - 1 && <div style={{ height: 1, background: '#3a3a3c', marginLeft: 18 }} />}
            </div>
          ))}
        </div>

        <p style={{ marginTop: 22, fontSize: 12, color: '#636366', lineHeight: 1.45, whiteSpace: 'pre-line' }}>
          {'Built one green commit at a time.\nDesigned to evolve dynamically with WebView.\n\n- with love, Plaban.'}
        </p>
      </div>
    </div>
  </div>
);

export const ExitConfirmModal: React.FC<{
  onCancel: () => void;
  onConfirmReset: () => void;
}> = ({ onCancel, onConfirmReset }) => (
  <div className="spoon-modal-backdrop" onClick={onCancel}>
    <div className="spoon-modal" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
      <div className="spoon-modal-header">
        <h3 className="spoon-modal-title">Exit Spoon Browser?</h3>
      </div>
      <div style={{ padding: '0 16px 16px', color: '#8e8e93', fontSize: 14 }}>
        This will close all open tabs and reset your browser session to a fresh home tab.
      </div>
      <div className="spoon-menu-divider" />
      <div style={{ display: 'flex' }}>
        <button type="button" className="spoon-modal-footer-btn" style={{ color: '#ededed' }} onClick={onCancel}>
          Cancel
        </button>
        <div style={{ width: 1, background: '#2c2c2e' }} />
        <button type="button" className="spoon-modal-footer-btn danger" onClick={onConfirmReset}>
          Exit & Reset
        </button>
      </div>
    </div>
  </div>
);
