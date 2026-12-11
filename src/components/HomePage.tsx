import React, { useState } from 'react';
import type { ManagedItem } from '../types';
import { displayHost, pickTileColor } from '../utils/navigation';

interface HomePageProps {
  isIncognito: boolean;
  bookmarks: ManagedItem[];
  favicons: Record<string, string>;
  onSearch: (query: string) => void;
  onOpenUrl: (url: string) => void;
  onOpenBookmarkManager: () => void;
}

const MAX_TILES = 12;

export const HomePage: React.FC<HomePageProps> = ({
  isIncognito,
  bookmarks,
  favicons,
  onSearch,
  onOpenUrl,
  onOpenBookmarkManager
}) => {
  const [query, setQuery] = useState('');

  const visibleBookmarks =
    bookmarks.length <= MAX_TILES ? bookmarks : bookmarks.slice(0, MAX_TILES - 1);
  const showSeeAll = bookmarks.length > MAX_TILES;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && query.trim()) {
      e.preventDefault();
      onSearch(query.trim());
      setQuery('');
    }
  };

  return (
    <div className="spoon-home">
      <div className="spoon-home-header">
        <h1>Spoon Browser</h1>
        {isIncognito && <div className="spoon-home-incognito-tag">Incognito Tab</div>}
        <div>
          <input
            className="spoon-home-search"
            type="text"
            placeholder="Search privately..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>
      </div>

      {bookmarks.length > 0 && (
        <div className="spoon-home-grid">
          {visibleBookmarks.map((bm) => {
            const host = displayHost(bm.url);
            const letter = host ? host[0].toUpperCase() : '?';
            const color = pickTileColor(host);
            const iconUrl = favicons[host];
            return (
              <button
                key={bm.id}
                type="button"
                className="spoon-home-tile"
                onClick={() => onOpenUrl(bm.url)}
                title={bm.url}
              >
                <div className="spoon-home-tile-icon" style={{ background: color }}>
                  {iconUrl ? <img src={iconUrl} alt="" /> : letter}
                </div>
                <div className="spoon-home-tile-label">{bm.title || host || bm.url}</div>
              </button>
            );
          })}

          {showSeeAll && (
            <button
              type="button"
              className="spoon-home-tile see-all"
              onClick={onOpenBookmarkManager}
            >
              <div className="spoon-home-tile-icon">&hellip;</div>
              <div className="spoon-home-tile-label">All {bookmarks.length}</div>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
