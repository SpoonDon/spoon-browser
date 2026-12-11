import React, { useState } from 'react';
import type { Credential } from '../types';

interface VaultPageProps {
  credentials: Credential[];
  onSaveCredential: (cred: Credential, original?: { host: string; username: string }) => void;
  onDeleteCredential: (host: string, username: string) => void;
  onShowToast: (msg: string) => void;
}

export const VaultPage: React.FC<VaultPageProps> = ({
  credentials,
  onSaveCredential,
  onDeleteCredential,
  onShowToast
}) => {
  const [search, setSearch] = useState('');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrig, setEditingOrig] = useState<{ host: string; username: string } | null>(null);
  const [formHost, setFormHost] = useState('');
  const [formUser, setFormUser] = useState('');
  const [formPass, setFormPass] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Credential | null>(null);

  const q = search.toLowerCase();
  const filtered = credentials.filter(
    (c) => c.host.toLowerCase().includes(q) || c.username.toLowerCase().includes(q)
  );

  const handleCopy = async (text: string, label: string, keyId: string) => {
    if (!text) {
      onShowToast('Nothing to copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard fallback
    }
    onShowToast(label);
    setCopiedKey(keyId);
    setTimeout(() => setCopiedKey((prev) => (prev === keyId ? null : prev)), 1200);
  };

  const openAdd = () => {
    setEditingOrig(null);
    setFormHost('');
    setFormUser('');
    setFormPass('');
    setModalOpen(true);
  };

  const openEdit = (c: Credential) => {
    setEditingOrig({ host: c.host, username: c.username });
    setFormHost(c.host);
    setFormUser(c.username);
    setFormPass(c.password);
    setModalOpen(true);
  };

  const handleSave = () => {
    const h = formHost.trim();
    const u = formUser.trim();
    const p = formPass;
    if (!h || !u || !p) {
      onShowToast('All fields required');
      return;
    }
    onSaveCredential({ host: h, username: u, password: p }, editingOrig ?? undefined);
    setModalOpen(false);
    onShowToast(editingOrig ? 'Updated' : 'Saved');
  };

  return (
    <div className="spoon-vault">
      <div className="spoon-vault-inner">
        <div className="vault-header">
          <h2>Vault</h2>
          <button type="button" className="vault-btn success" onClick={openAdd}>
            + Add
          </button>
        </div>

        <input
          type="text"
          className="vault-search"
          placeholder="Search saved passwords..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {credentials.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#666', marginTop: 40 }}>
            No credentials found.
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#666', marginTop: 40 }}>No matches.</div>
        ) : (
          filtered.map((item) => {
            const key = `${item.host}::${item.username}`;
            const isShown = !!revealed[key];
            return (
              <div className="vault-card" key={key}>
                <div className="vault-host">{item.host}</div>

                <div className="vault-field-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="vault-field-label">Username</div>
                    <div className="vault-field-value">{item.username}</div>
                  </div>
                  <div className="vault-field-actions">
                    <button
                      type="button"
                      className={`vault-btn tiny ${copiedKey === `${key}-u` ? 'copied' : ''}`}
                      onClick={() => handleCopy(item.username, 'Username copied', `${key}-u`)}
                    >
                      {copiedKey === `${key}-u` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="vault-field-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="vault-field-label">Password</div>
                    <div className="vault-field-value mono">
                      {isShown ? item.password : '••••••••'}
                    </div>
                  </div>
                  <div className="vault-field-actions">
                    <button
                      type="button"
                      className="vault-btn tiny"
                      onClick={() => setRevealed((r) => ({ ...r, [key]: !r[key] }))}
                    >
                      {isShown ? 'Hide' : 'Show'}
                    </button>
                    <button
                      type="button"
                      className={`vault-btn tiny ${copiedKey === `${key}-p` ? 'copied' : ''}`}
                      onClick={() => handleCopy(item.password, 'Password copied', `${key}-p`)}
                    >
                      {copiedKey === `${key}-p` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="vault-card-actions">
                  <button type="button" className="vault-btn" onClick={() => openEdit(item)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="vault-btn danger"
                    onClick={() => setConfirmDelete(item)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {modalOpen && (
        <div className="spoon-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div
            style={{
              background: '#121212',
              border: '1px solid #333',
              padding: 20,
              borderRadius: 12,
              width: '100%',
              maxWidth: 400
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0 }}>{editingOrig ? 'Edit Credential' : 'Add Credential'}</h3>
            <input
              type="text"
              placeholder="Website (e.g. google.com)"
              value={formHost}
              onChange={(e) => setFormHost(e.target.value)}
              style={{
                width: '100%',
                padding: 12,
                marginBottom: 12,
                background: '#000',
                border: '1px solid #333',
                color: '#fff',
                borderRadius: 8,
                fontSize: 15
              }}
            />
            <input
              type="text"
              placeholder="Username / Email"
              value={formUser}
              onChange={(e) => setFormUser(e.target.value)}
              style={{
                width: '100%',
                padding: 12,
                marginBottom: 12,
                background: '#000',
                border: '1px solid #333',
                color: '#fff',
                borderRadius: 8,
                fontSize: 15
              }}
            />
            <input
              type="password"
              placeholder="Password"
              value={formPass}
              onChange={(e) => setFormPass(e.target.value)}
              style={{
                width: '100%',
                padding: 12,
                marginBottom: 12,
                background: '#000',
                border: '1px solid #333',
                color: '#fff',
                borderRadius: 8,
                fontSize: 15
              }}
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
              <button
                type="button"
                className="vault-btn"
                style={{ flex: 1 }}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="vault-btn primary"
                style={{ flex: 1 }}
                onClick={handleSave}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="spoon-modal-backdrop" onClick={() => setConfirmDelete(null)}>
          <div className="spoon-modal" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <div className="spoon-modal-header">
              <h3 className="spoon-modal-title">Delete credential?</h3>
            </div>
            <div style={{ padding: '0 16px 16px', color: '#8e8e93', fontSize: 14 }}>
              Delete saved password for {confirmDelete.host} ({confirmDelete.username})?
            </div>
            <div className="spoon-menu-divider" />
            <div style={{ display: 'flex' }}>
              <button
                type="button"
                className="spoon-modal-footer-btn"
                style={{ color: '#ededed' }}
                onClick={() => setConfirmDelete(null)}
              >
                Cancel
              </button>
              <div style={{ width: 1, background: '#2c2c2e' }} />
              <button
                type="button"
                className="spoon-modal-footer-btn danger"
                onClick={() => {
                  onDeleteCredential(confirmDelete.host, confirmDelete.username);
                  setConfirmDelete(null);
                  onShowToast('Deleted');
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
