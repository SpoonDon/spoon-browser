import React from 'react';
import type { TabState } from '../types';
import { displayHost, HOME_URL, pickTileColor, VAULT_URL } from '../utils/navigation';

interface TabSwitcherProps {
  tabs: TabState[];
  activeIndex: number;
  favicons: Record<string, string>;
  onSelectTab: (index: number) => void;
  onCloseTab: (index: number) => void;
  onNewTab: () => void;
  onDone: () => void;
}

export const TabSwitcher: React.FC<TabSwitcherProps> = ({
  tabs,
  activeIndex,
  favicons,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onDone
}) => {
  return (
    <div className="spoon-switcher">
      <div className="switcher-topbar">
        <h2>Tabs</h2>
      </div>

      <div className="switcher-cards">
        {tabs.map((tab, idx) => {
          const isHome = tab.kind === 'home' || tab.url === HOME_URL;
          const isVault = tab.kind === 'vault' || tab.url === VAULT_URL;
          const host = isHome ? 'Spoon Browser' : isVault ? 'Password Vault' : displayHost(tab.url) || 'New Tab';
          const letter = host ? host[0].toUpperCase() : 'S';
          const tileColor = isHome ? '#1b2a4a' : isVault ? '#2b8a3e' : pickTileColor(host);
          const fav = !isHome && !isVault ? favicons[host] : undefined;

          return (
            <div
              key={tab.id}
              className={`tab-card ${idx === activeIndex ? 'active' : ''}`}
              onClick={() => onSelectTab(idx)}
            >
              <div className="tab-card-preview">
                {tab.isIncognito && <span className="tab-card-incognito">Incognito</span>}
                <div className="tab-card-tile" style={{ background: tileColor }}>
                  {fav ? (
                    <img src={fav} alt="" style={{ width: 42, height: 42, objectFit: 'contain' }} />
                  ) : (
                    letter
                  )}
                </div>
                <div className="tab-card-host">{host}</div>
                {tab.blockedCount > 0 && (
                  <div style={{ marginTop: 8, fontSize: 11, color: '#8ab4f8' }}>
                    {tab.blockedCount} blocked
                  </div>
                )}
              </div>

              <div className="tab-card-meta">
                <div className="tab-card-title">{tab.title || 'New Tab'}</div>
                <button
                  type="button"
                  className="tab-card-close"
                  aria-label="Close Tab"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(idx);
                  }}
                >
                  &#10005;
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="switcher-bottombar">
        <button type="button" onClick={onNewTab}>
          New Tab
        </button>
        <div className="switcher-bottom-sep" />
        <button type="button" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
};
