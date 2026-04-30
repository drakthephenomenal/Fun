/* ══════════════════════════════════════════════════════════
   RADHA NAAM JAP — Session 12
   Backup: Google Drive (manual + midnight) · Audit Log viewer
   Drop-in. Depends on App, App.S, App.save, TODAY, toast.
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (typeof App === 'undefined') {
    console.warn('[session12] App not yet defined — load after app.js');
    return;
  }

  // ── Google Drive (per-user OAuth token in localStorage) ──
  const LS_TOKEN  = 'rnj.gdriveToken';
  const LS_EXPIRY = 'rnj.gdriveTokenExp';
  const LS_LAST   = 'rnj.gdriveLastBackup';
  const LS_AUTO   = 'rnj.gdriveAutoEnabled';
  // GIS client id — user fills this in via Settings
  const LS_CID    = 'rnj.gdriveClientId';
  const SCOPE     = 'https://www.googleapis.com/auth/drive.appdata';
  const FOLDER    = 'appDataFolder';

  function token() {
    const t = localStorage.getItem(LS_TOKEN);
    const e = parseInt(localStorage.getItem(LS_EXPIRY) || '0', 10);
    if (!t || Date.now() > e) return null;
    return t;
  }

  function setToken(t, expiresInSecs) {
    localStorage.setItem(LS_TOKEN, t);
    localStorage.setItem(LS_EXPIRY, String(Date.now() + (expiresInSecs - 60) * 1000));
  }

  function ensureGisLoaded() {
    return new Promise((resolve, reject) => {
      if (window.google?.accounts?.oauth2) return resolve();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load Google Identity Services'));
      document.head.appendChild(s);
    });
  }

  async function authorize(interactive = true) {
    const cid = localStorage.getItem(LS_CID);
    if (!cid) { toast('Add Google OAuth Client ID in Settings'); return null; }
    await ensureGisLoaded();
    return new Promise((resolve) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: cid,
        scope: SCOPE,
        callback: (resp) => {
          if (resp && resp.access_token) {
            setToken(resp.access_token, resp.expires_in || 3600);
            resolve(resp.access_token);
          } else resolve(null);
        }
      });
      client.requestAccessToken({ prompt: interactive ? '' : 'none' });
    });
  }

  async function gFetch(url, opts) {
    let t = token();
    if (!t) t = await authorize(true);
    if (!t) throw new Error('Not authorized');
    opts = opts || {};
    opts.headers = Object.assign({}, opts.headers || {}, { Authorization: 'Bearer ' + t });
    return fetch(url, opts);
  }

  async function listBackups() {
    const r = await gFetch(
      `https://www.googleapis.com/drive/v3/files?spaces=${FOLDER}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime%20desc&pageSize=20`
    );
    if (!r.ok) throw new Error('list ' + r.status);
    const j = await r.json();
    return j.files || [];
  }

  async function uploadBackup() {
    const filename = `radha-naam-jap-${TODAY()}.json`;
    const data = JSON.stringify(App.S);
    const meta = { name: filename, parents: [FOLDER] };
    const boundary = 'rnj_' + Date.now();
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify(meta) +
      `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
      data +
      `\r\n--${boundary}--`;
    const r = await gFetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body
      }
    );
    if (!r.ok) throw new Error('upload ' + r.status);
    return r.json();
  }

  async function deleteOldBackups(keep = 7) {
    const files = await listBackups();
    if (files.length <= keep) return 0;
    const toDelete = files.slice(keep);
    let n = 0;
    for (const f of toDelete) {
      const r = await gFetch(`https://www.googleapis.com/drive/v3/files/${f.id}`, { method: 'DELETE' });
      if (r.ok) n++;
    }
    return n;
  }

  async function restoreFromLatest() {
    const files = await listBackups();
    if (!files.length) { toast('No backups found'); return; }
    if (!confirm(`Restore from "${files[0].name}"? This overwrites current data.`)) return;
    const r = await gFetch(`https://www.googleapis.com/drive/v3/files/${files[0].id}?alt=media`);
    if (!r.ok) { toast('Download failed'); return; }
    const data = await r.json();
    App.S = data;
    await App.save();
    toast('Restored from Drive');
    setTimeout(() => location.reload(), 800);
  }

  async function backupNow(silent = false) {
    try {
      _setStatus('syncing', 'Backing up…');
      await uploadBackup();
      const removed = await deleteOldBackups(7);
      localStorage.setItem(LS_LAST, new Date().toISOString());
      _setStatus('ok', 'Backed up ✓');
      if (!silent) toast(removed ? `Backed up (${removed} old removed)` : 'Backed up to Drive');
      _renderStatus();
    } catch (e) {
      console.warn('[gdrive] backup failed', e);
      _setStatus('err', 'Backup failed');
      if (!silent) toast('Drive backup failed: ' + e.message);
    }
  }

  function _setStatus(kind, label) {
    const el = document.getElementById('gdrive-status');
    if (!el) return;
    el.dataset.kind = kind;
    el.textContent = label;
  }

  function _renderStatus() {
    const last = localStorage.getItem(LS_LAST);
    const el = document.getElementById('gdrive-last');
    if (el) el.textContent = last ? `Last: ${new Date(last).toLocaleString()}` : 'Last: never';
    const auto = localStorage.getItem(LS_AUTO) === '1';
    const cb = document.getElementById('gdrive-auto');
    if (cb) cb.checked = auto;
    const cid = localStorage.getItem(LS_CID) || '';
    const inp = document.getElementById('gdrive-cid');
    if (inp && document.activeElement !== inp) inp.value = cid;
  }

  // ── Settings UI injection ──
  function injectBackupUI() {
    const tab = document.getElementById('tab-settings');
    if (!tab || document.getElementById('rnj-backup-section')) return;

    const section = document.createElement('div');
    section.id = 'rnj-backup-section';
    section.className = 'settings-section';
    section.innerHTML = `
      <div class="settings-section-title">Google Drive Backup</div>
      <div class="settings-row">
        <span class="settings-label">OAuth Client ID</span>
        <input id="gdrive-cid" type="text" class="settings-input" style="width:200px;text-align:left"
               placeholder="xxx.apps.googleusercontent.com">
      </div>
      <div class="settings-row">
        <span class="settings-label">Status</span>
        <span id="gdrive-status" style="color:var(--muted);font-size:12px">Not connected</span>
      </div>
      <div class="settings-row">
        <span class="settings-label">Auto backup at midnight</span>
        <label class="toggle-switch">
          <input type="checkbox" id="gdrive-auto">
          <span class="toggle-slider"></span>
        </label>
      </div>
      <div class="settings-row">
        <span class="settings-label">Backup now</span>
        <button class="share-btn" id="gdrive-backup-btn">Backup ↑</button>
      </div>
      <div class="settings-row">
        <span class="settings-label">Restore latest</span>
        <button class="share-btn" id="gdrive-restore-btn">Restore ↓</button>
      </div>
      <div class="settings-row">
        <span class="settings-label">List backups</span>
        <button class="share-btn" id="gdrive-list-btn">View list</button>
      </div>
      <div class="settings-row">
        <span id="gdrive-last" style="color:var(--muted);font-size:11px">Last: never</span>
      </div>
    `;

    const auditSection = document.createElement('div');
    auditSection.id = 'rnj-audit-section';
    auditSection.className = 'settings-section';
    auditSection.innerHTML = `
      <div class="settings-section-title">Audit Log</div>
      <div class="settings-row">
        <span class="settings-label">Recent edits</span>
        <button class="share-btn" id="audit-view-btn">View log</button>
      </div>
      <div class="settings-row">
        <span class="settings-label">Clear log</span>
        <button class="share-btn" id="audit-clear-btn">Clear</button>
      </div>
    `;

    // insert before About section if found, else append
    const about = Array.from(tab.querySelectorAll('.settings-section-title'))
      .find(t => /about/i.test(t.textContent));
    const aboutSection = about?.closest('.settings-section');
    if (aboutSection && aboutSection.parentNode) {
      aboutSection.parentNode.insertBefore(section, aboutSection);
      aboutSection.parentNode.insertBefore(auditSection, aboutSection);
    } else {
      tab.appendChild(section);
      tab.appendChild(auditSection);
    }

    // wire events
    document.getElementById('gdrive-cid').addEventListener('change', (e) => {
      localStorage.setItem(LS_CID, e.target.value.trim());
      toast('Client ID saved');
    });
    document.getElementById('gdrive-auto').addEventListener('change', (e) => {
      localStorage.setItem(LS_AUTO, e.target.checked ? '1' : '0');
      if (e.target.checked) scheduleMidnight();
    });
    document.getElementById('gdrive-backup-btn').onclick = () => backupNow(false);
    document.getElementById('gdrive-restore-btn').onclick = () => restoreFromLatest().catch(e => toast(e.message));
    document.getElementById('gdrive-list-btn').onclick = showBackupList;
    document.getElementById('audit-view-btn').onclick = showAuditLog;
    document.getElementById('audit-clear-btn').onclick = clearAuditLog;

    _renderStatus();
  }

  // ── Backup list bottom sheet ──
  async function showBackupList() {
    try {
      const files = await listBackups();
      const html = files.length
        ? files.map(f => `
            <div style="background:var(--card);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:6px">
              <div style="color:var(--gold-light);font-size:13px">${f.name}</div>
              <div style="color:var(--muted);font-size:11px">
                ${new Date(f.modifiedTime).toLocaleString()} · ${(f.size/1024).toFixed(1)} KB
              </div>
            </div>`).join('')
        : '<p style="color:var(--muted);text-align:center">No backups yet</p>';
      _openBottomSheet('Drive Backups', html);
    } catch (e) { toast(e.message); }
  }

  function showAuditLog() {
    const log = (App.S && App.S.auditLog) ? App.S.auditLog.slice(-100).reverse() : [];
    const html = log.length
      ? log.map(e => `
          <div style="background:var(--card);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:6px">
            <div style="color:var(--cream);font-size:12px">
              <strong style="color:var(--gold-light)">${e.date || ''}</strong> · ${e.mode || ''} · ${e.field || ''}:
              <span style="color:var(--red)">${e.oldVal ?? ''}</span> →
              <span style="color:var(--green)">${e.newVal ?? ''}</span>
            </div>
            ${e.reason ? `<div style="color:var(--muted);font-size:11px;margin-top:2px">"${e.reason}"</div>` : ''}
            <div style="color:var(--gold-dim);font-size:10px;margin-top:2px">${new Date(e.ts).toLocaleString()}</div>
          </div>`).join('')
      : '<p style="color:var(--muted);text-align:center">No edits logged yet</p>';
    _openBottomSheet('Audit Log (last 100)', html);
  }

  function clearAuditLog() {
    if (!confirm('Clear all audit log entries?')) return;
    if (App.S) App.S.auditLog = [];
    App.save();
    toast('Cleared');
  }

  function _openBottomSheet(title, bodyHtml) {
    let ov = document.getElementById('s12-sheet-ov');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 's12-sheet-ov';
      ov.className = 'sheet-overlay';
      ov.onclick = closeSheet;
      document.body.appendChild(ov);
      const sh = document.createElement('div');
      sh.id = 's12-sheet';
      sh.className = 'bottom-sheet';
      sh.innerHTML = `
        <div class="sheet-handle"></div>
        <div class="sheet-header">
          <div class="sheet-title" id="s12-sheet-title"></div>
          <button class="sheet-close-btn" onclick="window.RNJ_S12.closeSheet()">✕</button>
        </div>
        <div class="sheet-body" id="s12-sheet-body"></div>
      `;
      document.body.appendChild(sh);
    }
    document.getElementById('s12-sheet-title').textContent = title;
    document.getElementById('s12-sheet-body').innerHTML = bodyHtml;
    document.getElementById('s12-sheet-ov').classList.add('active');
    document.getElementById('s12-sheet').classList.add('active');
  }
  function closeSheet() {
    document.getElementById('s12-sheet-ov')?.classList.remove('active');
    document.getElementById('s12-sheet')?.classList.remove('active');
  }

  // ── Midnight scheduler ──
  let midnightTimer = null;
  function scheduleMidnight() {
    clearTimeout(midnightTimer);
    if (localStorage.getItem(LS_AUTO) !== '1') return;
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 5, 0);
    midnightTimer = setTimeout(async () => {
      await backupNow(true);
      scheduleMidnight();
    }, next - now);
  }

  // ── Hook into existing settings render ──
  function _hookSettings() {
    const orig = window.switchTab;
    if (typeof orig === 'function') {
      window.switchTab = function (tab) {
        const r = orig.apply(this, arguments);
        if (tab === 'settings') setTimeout(injectBackupUI, 50);
        return r;
      };
    }
    // also inject if settings tab is already visible
    if (document.getElementById('tab-settings')?.classList.contains('active')) {
      injectBackupUI();
    }
  }

  function init() {
    _hookSettings();
    scheduleMidnight();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.RNJ_S12 = {
    backupNow, restoreFromLatest, listBackups,
    showAuditLog, clearAuditLog, closeSheet,
    injectBackupUI
  };
})();