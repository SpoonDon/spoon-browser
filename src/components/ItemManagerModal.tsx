import React, { useMemo, useState } from 'react';
import type { ManagedItem } from '../types';
import { displayHost } from '../utils/navigation';

type SortMode = 'date_desc' | 'date_asc' | 'title_asc' | 'host_asc';

interface ItemManagerModalProps {
  title: string;
  mode: 'bookmark' | 'history';
  items: ManagedItem[];
  onClose: () => void;
  onNavigate: (url: string) => void;
  onOpenInNewTab: (url: string) => void;
  onUpdateItem: (id: number, newTitle: string, newUrl: string) => void;
  onDeleteItems: (ids: number[]) => void;
  onClearAll: () => void;
  onSaveAsBookmark?: (item: ManagedItem) => void;
  onAddBookmark?: (title: string, url: string) => void;
  onShowToast: (msg: string) => void;
}

export const ItemManagerModal: React.FC<ItemManagerModalProps> = ({
  title,
  mode,
  items,
  onClose,
  onNavigate,
  onOpenInNewTab,
  onUpdateItem,
  onDeleteItems,
  onClearAll,
  onSaveAsBookmark,
  onAddBookmark,
  onShowToast
}) => {
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [multiSelect, setMultiSelect] = useState(false);
  const [menuItem, setMenuItem] = useState<ManagedItem | null>(null);
  const [editingItem, setEditingItem] = useState<ManagedItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [addingNew, setAddingNew] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((it) => {
      if (!q) return true;
      return (
        (it.title || '').toLowerCase().includes(q) ||
        it.url.toLowerCase().includes(q) ||
        displayHost(it.url).toLowerCase().includes(q)
      );
    });
    list.sort((a, b) => {
      if (sortMode === 'date_desc') return b.timestamp - a.timestamp;
      if (sortMode === 'date_asc') return a.timestamp - b.timestamp;
      if (sortMode === 'title_asc') return (a.title || a.url).localeCompare(b.title || b.url);
      return displayHost(a.url).localeCompare(displayHost(b.url));
    });
    return list;
  }, [items, search, sortMode]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openEditor = (it: ManagedItem) => {
    setEditingItem(it);
    setEditTitle(it.title || '');
    setEditUrl(it.url);
    setMenuItem(null);
  };

  const saveEdit = () => {
    const url = editUrl.trim();
    if (!url) {
      onShowToast('URL cannot be empty');
      return;
    }
    if (addingNew && onAddBookmark) {
      onAddBookmark(editTitle.trim() || url, url);
      setAddingNew(false);
      return;
    }
    if (editingItem) {
      onUpdateItem(editingItem.id, editTitle.trim(), url);
      setEditingItem(null);
      onShowToast('Updated');
    }
  };

  return (
    <div className="spoon-modal-backdrop" onClick={onClose}>
      <div className="spoon-modal" onClick={(e) => e.stopPropagation()}>
        <div className="spoon-modal-header">
          <h3 className="spoon-modal-title">
            {multiSelect ? `${selectedIds.size} selected` : title}
          </h3>
          {multiSelect ? (
            <>
              <button
                type="button"
                className="spoon-sort-btn"
                onClick={() => setSelectedIds(new Set(filtered.map((i) => i.id)))}
              >
                Select all
              </button>
              <button
                type="button"
                className="spoon-sort-btn"
                style={{ color: '#ff5a4d' }}
                onClick={() => {
                  if (selectedIds.size > 0) {
                    onDeleteItems(Array.from(selectedIds));
                    setSelectedIds(new Set());
                    setMultiSelect(false);
                  }
                }}
              >
                Delete
              </button>
              <button
                type="button"
                className="spoon-modal-close"
                onClick={() => {
                  setMultiSelect(false);
                  setSelectedIds(new Set());
                }}
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              {mode === 'bookmark' && onAddBookmark && (
                <button
                  type="button"
                  className="spoon-sort-btn"
                  onClick={() => {
                    setAddingNew(true);
                    setEditingItem(null);
                    setEditTitle('');
                    setEditUrl('https://');
                  }}
                >
                  + Add
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  className="spoon-sort-btn"
                  onClick={() => setMultiSelect(true)}
                >
                  Select
                </button>
              )}
              <button type="button" className="spoon-modal-close" onClick={onClose}>
                &#10005;
              </button>
            </>
          )}
        </div>

        <div className="spoon-search-row" style={{ position: 'relative' }}>
          <input
            type="text"
            className="spoon-search-input"
            placeholder="Search title, URL, or host"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            type="button"
            className="spoon-sort-btn"
            onClick={() => setSortMenuOpen((o) => !o)}
          >
            Sort &#9662;
          </button>

          {sortMenuOpen && (
            <div
              className="spoon-menu-popup"
              style={{ position: 'absolute', top: '100%', right: 16, zIndex: 20 }}
            >
              {(
                [
                  ['date_desc', 'Newest first'],
                  ['date_asc', 'Oldest first'],
                  ['title_asc', 'Title A-Z'],
                  ['host_asc', 'Host A-Z']
                ] as [SortMode, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className="spoon-menu-row"
                  onClick={() => {
                    setSortMode(val);
                    setSortMenuOpen(false);
                  }}
                >
                  <span className="spoon-menu-row-label">{label}</span>
                  {sortMode === val && <span className="spoon-menu-check">&#10003;</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="spoon-modal-body">
          {filtered.length === 0 ? (
            <div className="spoon-empty">
              {items.length === 0 ? 'Nothing to show' : 'No matches'}
            </div>
          ) : (
            filtered.map((item) => {
              const checked = selectedIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className="spoon-list-row"
                  onClick={() => {
                    if (multiSelect) {
                      toggleSelect(item.id);
                    } else {
                      onNavigate(item.url);
                      onClose();
                    }
                  }}
                >
                  {multiSelect && (
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(item.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  )}
                  <div className="spoon-list-row-main">
                    <div className="spoon-list-row-title">{item.title || item.url}</div>
                    <div className="spoon-list-row-sub">{item.url}</div>
                  </div>
                  {!multiSelect && (
                    <button
                      type="button"
                      className="spoon-modal-close"
                      aria-label="More options"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuItem(item);
                      }}
                    >
                      &#8942;
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <>
            <div className="spoon-menu-divider" />
            <button
              type="button"
              className="spoon-modal-footer-btn danger"
              onClick={() => setConfirmClear(true)}
            >
              Clear all
            </button>
          </>
        )}
      </div>

      {menuItem && (
        <div className="spoon-modal-backdrop" onClick={() => setMenuItem(null)}>
          <div className="spoon-modal" style={{ maxWidth: 320 }} onClick={(e) => e.stopPropagation()}>
            <div className="spoon-modal-header">
              <h3 className="spoon-modal-title" style={{ fontSize: 15 }}>
                {menuItem.title || menuItem.url}
              </h3>
            </div>
            <div className="spoon-menu-divider" />
            <button
              type="button"
              className="spoon-menu-row"
              onClick={() => {
                onNavigate(menuItem.url);
                setMenuItem(null);
                onClose();
              }}
            >
              <span className="spoon-menu-row-label">Open</span>
            </button>
            <button
              type="button"
              className="spoon-menu-row"
              onClick={() => {
                onOpenInNewTab(menuItem.url);
                setMenuItem(null);
              }}
            >
              <span className="spoon-menu-row-label">Open in new tab</span>
            </button>
            <button type="button" className="spoon-menu-row" onClick={() => openEditor(menuItem)}>
              <span className="spoon-menu-row-label">Edit</span>
            </button>
            <button
              type="button"
              className="spoon-menu-row"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(menuItem.url);
                } catch {
                  // ignore
                }
                onShowToast('URL copied');
                setMenuItem(null);
              }}
            >
              <span className="spoon-menu-row-label">Copy URL</span>
            </button>
            {mode === 'history' && onSaveAsBookmark && (
              <button
                type="button"
                className="spoon-menu-row"
                onClick={() => {
                  onSaveAsBookmark(menuItem);
                  setMenuItem(null);
                }}
              >
                <span className="spoon-menu-row-label">Save as Bookmark</span>
              </button>
            )}
            <button
              type="button"
              className="spoon-menu-row danger"
              onClick={() => {
                onDeleteItems([menuItem.id]);
                setMenuItem(null);
              }}
            >
              <span className="spoon-menu-row-label">Delete</span>
            </button>
          </div>
        </div>
      )}

      {(editingItem || addingNew) && (
        <div
          className="spoon-modal-backdrop"
          onClick={() => {
            setEditingItem(null);
            setAddingNew(false);
          }}
        >
          <div className="spoon-modal" style={{ maxWidth: 380, padding: 18 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>
              {addingNew ? 'Add Bookmark' : 'Edit'}
            </h3>
            <input
              type="text"
              className="spoon-search-input"
              placeholder="Title"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              style={{ marginBottom: 10, width: '100%' }}
            />
            <input
              type="text"
              className="spoon-search-input"
              placeholder="URL (https://...)"
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
              style={{ marginBottom: 14, width: '100%' }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="vault-btn"
                style={{ flex: 1 }}
                onClick={() => {
                  setEditingItem(null);
                  setAddingNew(false);
                }}
              >
                Cancel
              </button>
              <button type="button" className="vault-btn primary" style={{ flex: 1 }} onClick={saveEdit}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmClear && (
        <div className="spoon-modal-backdrop" onClick={() => setConfirmClear(false)}>
          <div className="spoon-modal" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <div className="spoon-modal-header">
              <h3 className="spoon-modal-title">Clear all?</h3>
            </div>
            <div style={{ padding: '0 16px 16px', color: '#8e8e93', fontSize: 14 }}>
              This removes every entry. Cannot be undone.
            </div>
            <div className="spoon-menu-divider" />
            <div style={{ display: 'flex' }}>
              <button
                type="button"
                className="spoon-modal-footer-btn"
                style={{ color: '#ededed' }}
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </button>
              <div style={{ width: 1, background: '#2c2c2e' }} />
              <button
                type="button"
                className="spoon-modal-footer-btn danger"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                  onClose();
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
