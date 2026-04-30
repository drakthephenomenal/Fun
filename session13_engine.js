/* ══════════════════════════════════════════════════════════
   RADHA NAAM JAP — Session 13
   PWA polish: install prompt · offline banner · keep-screen-on
   notifications · daily reminder · milestone alerts
   Drop-in. Depends on App, App.S, App.save, toast.
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (typeof App === 'undefined') {
    console.warn('[session13] App not yet defined — load after app.js');
    return;
  }

  const LS_REMINDER       = 'rnj.reminderTime';   // "HH:MM" or ''
  const LS_REMINDER_LAST  = 'rnj.reminderLast';   // YYYY-MM-DD
  const LS_MILESTONE_ON   = 'rnj.milestoneAlerts';
  const LS_INSTALL_DISMISS= 'rnj.installDismiss';

  /* ───────── Wake Lock ───────── */
  let wakeLock = null;
  async function acquireWakeLock() {
    if (!App.S?.settings?.keepScreenOn) return;
    if (!('wakeLock' in navigator)) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (e) { /* silent */ }
  }
  function releaseWakeLock() {
    try { wakeLock?.release(); } catch (e) {}
    wakeLock = null;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') acquireWakeLock();
  });

  /* ───────── Offline banner ───────── */
  function ensureOfflineBanner() {
    let b = document.getElementById('rnj-offline-banner');
    if (b) return b;
    b = document.createElement('div');
    b.id = 'rnj-offline-banner';
    b.style.cssText = `
      position:fixed; top:0; left:0; right:0; z-index:60;
      background:#5a1a1a; color:#fff; text-align:center;
      padding:6px 12px; font-size:12px; transform:translateY(-100%);
      transition:transform .3s; font-family:inherit;
    `;
    b.textContent = '⚠ Offline — changes will sync when reconnected';
    document.body.appendChild(b);
    return b;
  }
  function updateOnline() {
    const b = ensureOfflineBanner();
    b.style.transform = navigator.onLine ? 'translateY(-100%)' : 'translateY(0)';
  }
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);

  /* ───────── Install prompt (Android/Chrome) ───────── */
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (localStorage.getItem(LS_INSTALL_DISMISS) === '1') return;
    showInstallPrompt();
  });
  function showInstallPrompt() {
    if (document.getElementById('rnj-install-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'rnj-install-bar';
    bar.style.cssText = `
      position:fixed; left:12px; right:12px; bottom:84px; z-index:55;
      background:var(--surface); border:1px solid var(--gold-dim);
      border-radius:12px; padding:10px 12px; display:flex; align-items:center; gap:10px;
      box-shadow:0 6px 20px rgba(0,0,0,0.4);
    `;
    bar.innerHTML = `
      <div style="flex:1;font-size:13px;color:var(--cream)">
        Install Radha Naam Jap for full offline use
      </div>
      <button id="rnj-install-yes" style="background:var(--gold);border:none;color:var(--bg);
        padding:8px 14px;border-radius:8px;font-weight:600;font-size:12px">Install</button>
      <button id="rnj-install-no" style="background:transparent;border:none;color:var(--muted);
        padding:6px 10px;font-size:18px">×</button>
    `;
    document.body.appendChild(bar);
    document.getElementById('rnj-install-yes').onclick = async () => {
      bar.remove();
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) {}
      deferredPrompt = null;
    };
    document.getElementById('rnj-install-no').onclick = () => {
      bar.remove();
      localStorage.setItem(LS_INSTALL_DISMISS, '1');
    };
  }

  /* ───────── Notifications ───────── */
  async function ensurePermission() {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    const p = await Notification.requestPermission();
    return p === 'granted';
  }

  function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      new Notification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: 'rnj-' + Date.now()
      });
    } catch (e) { /* silent */ }
  }

  /* daily reminder check (runs every minute while app open) */
  function _maybeFireReminder() {
    const time = localStorage.getItem(LS_REMINDER);
    if (!time) return;
    const last = localStorage.getItem(LS_REMINDER_LAST);
    const today = TODAY();
    if (last === today) return;
    const [hh, mm] = time.split(':').map(Number);
    const now = new Date();
    if (now.getHours() === hh && now.getMinutes() === mm) {
      const script = App.S?.settings?.script || 'bengali';
      const titles = {
        bengali: 'রাধে রাধে 🙏',
        hindi:   'राधे राधे 🙏'
      };
      const bodies = {
        bengali: 'আজকের জপ শুরু করুন',
        hindi:   'आज का जप शुरू करें'
      };
      notify(titles[script], bodies[script]);
      localStorage.setItem(LS_REMINDER_LAST, today);
    }
  }
  setInterval(_maybeFireReminder, 30 * 1000);

  /* ───────── Milestone alerts ───────── */
  const MILESTONES = [1000, 5000, 10000, 25000, 50000, 100000, 500000, 1000000,
                      10000000, 20000000, 30000000, 40000000, 50000000,
                      60000000, 70000000, 80000000, 90000000, 100000000,
                      110000000, 120000000, 130000000];
  const LS_MILESTONE_SEEN = 'rnj.milestonesSeen';

  function _seen() {
    try { return JSON.parse(localStorage.getItem(LS_MILESTONE_SEEN) || '{}'); }
    catch { return {}; }
  }
  function _markSeen(key) {
    const o = _seen(); o[key] = true;
    localStorage.setItem(LS_MILESTONE_SEEN, JSON.stringify(o));
  }

  function _lifetimeFor(mode) {
    const days = App.S?.jap?.[mode] || {};
    let tot = 0;
    Object.values(days).forEach(d => {
      tot += mode === 'names28' ? (d.cycles || 0) : (d.count || 0);
    });
    return tot;
  }

  function _fmt(n) {
    if (n >= 10000000) return (n/10000000).toFixed(n%10000000?1:0) + ' Cr';
    if (n >= 100000)   return (n/100000).toFixed(n%100000?1:0)   + ' L';
    if (n >= 1000)     return (n/1000).toFixed(n%1000?1:0)       + 'K';
    return String(n);
  }

  function checkMilestones() {
    if (localStorage.getItem(LS_MILESTONE_ON) === '0') return;
    if (Notification?.permission !== 'granted') return;
    const modes = ['radha', 'rv', 'names28'];
    modes.forEach(m => {
      const total = _lifetimeFor(m);
      MILESTONES.forEach(t => {
        if (total >= t) {
          const key = `${m}:${t}`;
          if (!_seen()[key]) {
            _markSeen(key);
            const mn = m === 'radha' ? 'Radha Naam'
                     : m === 'rv'    ? 'Radha Vallabh' : '28 Names';
            notify(`🏅 ${_fmt(t)} ${mn}`, 'A new milestone reached!');
          }
        }
      });
    });
  }
  // run on start and every 5 minutes
  setTimeout(checkMilestones, 4000);
  setInterval(checkMilestones, 5 * 60 * 1000);

  /* ───────── Settings UI injection ───────── */
  function injectUI() {
    const tab = document.getElementById('tab-settings');
    if (!tab || document.getElementById('rnj-notif-section')) return;

    const section = document.createElement('div');
    section.id = 'rnj-notif-section';
    section.className = 'settings-section';
    section.innerHTML = `
      <div class="settings-section-title">Notifications</div>
      <div class="settings-row">
        <span class="settings-label">Permission</span>
        <span id="notif-perm" style="color:var(--muted);font-size:12px">—</span>
      </div>
      <div class="settings-row">
        <span class="settings-label">Enable</span>
        <button class="share-btn" id="notif-enable-btn">Request</button>
      </div>
      <div class="settings-row">
        <span class="settings-label">Daily reminder</span>
        <input id="notif-time" type="time" class="settings-input" style="width:120px;text-align:left">
      </div>
      <div class="settings-row">
        <span class="settings-label">Milestone alerts</span>
        <label class="toggle-switch">
          <input type="checkbox" id="notif-milestone">
          <span class="toggle-slider"></span>
        </label>
      </div>
    `;

    const aboutTitle = Array.from(tab.querySelectorAll('.settings-section-title'))
      .find(t => /about/i.test(t.textContent));
    const aboutSection = aboutTitle?.closest('.settings-section');
    if (aboutSection?.parentNode) {
      aboutSection.parentNode.insertBefore(section, aboutSection);
    } else {
      tab.appendChild(section);
    }

    function refreshPerm() {
      const el = document.getElementById('notif-perm');
      if (!('Notification' in window)) { el.textContent = 'Not supported'; return; }
      el.textContent = Notification.permission;
      el.style.color = Notification.permission === 'granted' ? 'var(--green)' :
                       Notification.permission === 'denied'  ? 'var(--red)'   : 'var(--muted)';
    }
    refreshPerm();
    document.getElementById('notif-enable-btn').onclick = async () => {
      const ok = await ensurePermission();
      refreshPerm();
      toast(ok ? 'Notifications enabled' : 'Permission denied');
    };
    document.getElementById('notif-time').value = localStorage.getItem(LS_REMINDER) || '';
    document.getElementById('notif-time').onchange = (e) => {
      const v = e.target.value;
      if (v) localStorage.setItem(LS_REMINDER, v);
      else localStorage.removeItem(LS_REMINDER);
      toast(v ? `Reminder set for ${v}` : 'Reminder off');
    };
    document.getElementById('notif-milestone').checked =
      localStorage.getItem(LS_MILESTONE_ON) !== '0';
    document.getElementById('notif-milestone').onchange = (e) => {
      localStorage.setItem(LS_MILESTONE_ON, e.target.checked ? '1' : '0');
    };
  }

  /* ───────── Hook into tab switching ───────── */
  function _hookSettings() {
    const orig = window.switchTab;
    if (typeof orig === 'function') {
      window.switchTab = function (tab) {
        const r = orig.apply(this, arguments);
        if (tab === 'settings') setTimeout(injectUI, 60);
        return r;
      };
    }
    if (document.getElementById('tab-settings')?.classList.contains('active')) {
      injectUI();
    }
  }

  function init() {
    ensureOfflineBanner();
    updateOnline();
    _hookSettings();
    acquireWakeLock();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.RNJ_S13 = {
    notify, ensurePermission, checkMilestones,
    acquireWakeLock, releaseWakeLock, injectUI
  };
})();