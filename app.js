/* ══════════════════════════════════════════════════════════
   RADHA NAAM JAP — app.js
   Session 1: Foundation, State, Counter, Timer, Navigation
   Session 2: Firebase Auth — Google, Apple, Zoho + sign-out
   Session 3: Count display, mala animation, 28 Names cycle UI
   Session 4: Timer polish — background handling, visibility, day-rollover, persistence
   Session 5: Firestore sync — push/pull, real-time listener, conflict resolution, offline queue
   Session 6: Calendar — monthly heatmap, streaks, day detail sheet, manual editor, audit log
   Session 7: Stotrams — library, sloka reader, swipe nav, font size, read tracking, custom add
   Session 8: Sankalpa — create/edit, progress, add/deduct cycles, queue, archive
   Session 9: Brahmacharya — day counter, calendar strip, milestones, reset with history
   ══════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════
const DB_NAME    = 'RadhaNaamJap';
const DB_VERSION = 1;
const STORE_NAME = 'sadhana';

const MODE_CONFIG = {
  radha: {
    nameHi: ['राधा नाम',   ''],
    nameBn: ['রাধা নাম',   ''],
    iconHi: 'रा', iconBn: 'রা',
    color:  'radha',
  },
  rv: {
    nameHi: ['राधावल्लभ', 'श्री हरिवंश'],
    nameBn: ['রাধাবল্লভ', 'শ্রী হরিবংশ'],
    iconHi: 'ह', iconBn: 'হ',
    color:  'rv',
  },
  names28: {
    nameHi: ['अष्टाविंशति', 'नाम'],
    nameBn: ['অষ্টাবিংশতি', 'নাম'],
    iconHi: '२८', iconBn: '২৮',
    color:  'names28',
  },
};

const TODAY = () => new Date().toISOString().slice(0, 10);

// ═══════════════════════════════════════════════
// DEFAULT STATE
// ═══════════════════════════════════════════════
function defaultState() {
  return {
    version: 1,
    settings: {
      script:        'bengali',   // 'bengali' | 'hindi'
      vibration:     true,
      sound:         true,
      autoPauseSecs: 6,
      keepScreenOn:  false,
      malaSize:      { radha: 108, rv: 108 },
      dailyTarget:   { radha: 0, rv: 0, names28: 0 },
      lifetimeTarget:{ radha: 0, rv: 0, names28: 0 },
    },
    jap: {
      radha:   {},   // { 'YYYY-MM-DD': { count, timeSecs, malaLog } }
      rv:      {},
      names28: {},   // { 'YYYY-MM-DD': { cycles, nameProgress, timeSecs } }
    },
    stotrams: {
      custom:   [],        // [{ id, title, lang, content, addedAt }]
      readLog:  {},        // { 'stotramId': ['YYYY-MM-DD', ...] }
      favourites: [],      // [stotramId, ...]
      fontSize: 18,        // px, persists
    },
    sankalpas: {
      active:   null,   // current sankalpa object or null
      queue:    [],     // [{ id, wish, targetCycles, startDate, cyclesDone, log, createdAt }]
      archived: [],     // completed/cancelled sankalpas
    },
    brahmacharya: {
      currentStart: null,   // ISO date string 'YYYY-MM-DD' or null
      target:       null,   // number of days target or null
      history:      [],     // [{ start, end, days, resetAt, reason }]
    },
    currentMode: 'radha',
    lastModified: { jap: 0, settings: 0 },
    auditLog: [],   // [{ ts, date, mode, field, oldVal, newVal, reason }]
  };
}

// ═══════════════════════════════════════════════
// APP OBJECT — Single State Manager
// ═══════════════════════════════════════════════
const App = {
  S: defaultState(),
  db: null,

  // ── IndexedDB Setup ──
  async initDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = e => { this.db = e.target.result; resolve(); };
      req.onerror   = e => reject(e.target.error);
    });
  },

  async dbGet(key) {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = e => resolve(e.target.result);
      req.onerror   = e => reject(e.target.error);
    });
  },

  async dbSet(key, value) {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(value, key);
      req.onsuccess = () => resolve();
      req.onerror   = e  => reject(e.target.error);
    });
  },

  async dbClear() {
    return new Promise((resolve, reject) => {
      const tx  = this.db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).clear();
      req.onsuccess = () => resolve();
      req.onerror   = e  => reject(e.target.error);
    });
  },

  // ── Load State ──
  async load() {
    try {
      const saved = await this.dbGet('state');
      if (saved) {
        // Deep merge with defaults to ensure all keys exist
        this.S = deepMerge(defaultState(), saved);
      }
    } catch (e) {
      console.warn('Load failed:', e.message);
    }
  },

  // ── Save State ──
  async save() {
    try {
      await this.dbSet('state', this.S);
      // Schedule Firestore push (Session 5 full sync; stub active from Session 2)
      schedulePush();
    } catch (e) {
      console.warn('Save failed:', e.message);
    }
  },

  // ── Wipe everything (on sign-out) ──
  async wipe() {
    try {
      await this.dbClear();
      this.S = defaultState();
    } catch (e) {
      console.warn('Wipe failed:', e.message);
    }
  },

  // ── Today's record for a mode ──
  todayRecord(mode) {
    const d = TODAY();
    if (mode === 'names28') {
      if (!this.S.jap.names28[d])
        this.S.jap.names28[d] = { cycles: 0, nameProgress: 0, timeSecs: 0 };
      return this.S.jap.names28[d];
    }
    if (!this.S.jap[mode][d])
      this.S.jap[mode][d] = { count: 0, timeSecs: 0, malaLog: [] };
    return this.S.jap[mode][d];
  },

  // ── Lifetime total for a mode ──
  lifetimeTotal(mode) {
    if (mode === 'names28') {
      return Object.values(this.S.jap.names28).reduce((s, r) => s + (r.cycles || 0), 0);
    }
    return Object.values(this.S.jap[mode]).reduce((s, r) => s + (r.count || 0), 0);
  },

  lifetimeMalas(mode) {
    if (mode === 'names28') return 0;
    const ms = this.S.settings.malaSize[mode] || 108;
    return Object.values(this.S.jap[mode]).reduce((s, r) => s + Math.floor((r.count || 0) / ms), 0);
  },
};

// ═══════════════════════════════════════════════
// TIMER ENGINE — Timestamp-based, zero drift
// ═══════════════════════════════════════════════
// ═══════════════════════════════════════════════
// TIMER ENGINE — Session 4 polish
// Timestamp-based (zero drift), background-safe,
// visibility-aware, day-rollover, state persistence
// ═══════════════════════════════════════════════
const Timer = {
  running:      false,
  paused:       false,
  mode:         'radha',
  sessionStart: null,   // ms timestamp when current session began
  accSecs:      0,      // seconds accumulated before current session
  lastTapTime:  null,   // ms timestamp of last tap
  autoPauseTimer:  null,
  tickInterval:    null,
  _activeDay:   null,   // YYYY-MM-DD when timer last ran — for day-rollover

  // ── Start timer for first tap ──
  start(mode) {
    this.mode         = mode;
    this.running      = true;
    this.paused       = false;
    this.sessionStart = Date.now();
    this._activeDay   = TODAY();
    this._tick();
    this._scheduleAutoPause();
    updatePauseBtn();
  },

  // ── Pause — accumulate elapsed, clear intervals ──
  pause() {
    if (!this.running || this.paused) return;
    this.accSecs     += this._sessionSecs();
    this.sessionStart = null;
    this.paused       = true;
    clearTimeout(this.autoPauseTimer);
    clearInterval(this.tickInterval);
    this._saveTime();
    updateTimerDisplay();
    updatePauseBtn();
  },

  // ── Resume from pause ──
  resume() {
    if (!this.running || !this.paused) return;
    this._checkDayRollover();
    this.sessionStart = Date.now();
    this.paused       = false;
    this._tick();
    this._scheduleAutoPause();
    updatePauseBtn();
  },

  // ── Called on every tap ──
  tap() {
    this.lastTapTime = Date.now();
    if (!this.running) {
      this.start(currentMode);
    } else if (this.paused) {
      this.resume();
    } else {
      // Already running — just reset the auto-pause countdown
      clearTimeout(this.autoPauseTimer);
      this._scheduleAutoPause();
    }
  },

  // ── Switch mode — pause current, load new mode's time ──
  switchMode(newMode) {
    if (this.running && !this.paused) this.pause();
    else this._saveTime();
    this.mode         = newMode;
    this.accSecs      = this._todayTimeSecs(newMode);
    this.paused       = false;
    this.running      = false;
    this.sessionStart = null;
    clearInterval(this.tickInterval);
    clearTimeout(this.autoPauseTimer);
    updateTimerDisplay();
    updatePauseBtn();
  },

  // ── Manual pause/resume toggle ──
  togglePause() {
    if (!this.running) return;
    if (this.paused) this.resume();
    else this.pause();
  },

  // ── Total seconds for current mode today ──
  totalSecs() {
    return this.accSecs + (this.paused || !this.sessionStart ? 0 : this._sessionSecs());
  },

  // ── Handle app returning from background ──
  // Called by visibilitychange + pageshow events
  onForeground() {
    if (!this.running || this.paused) return;

    const now = Date.now();
    const elapsed = now - (this.lastTapTime || this.sessionStart || now);
    const autoPauseSecs = (App.S.settings.autoPauseSecs || 6);

    // Day rollover check first
    this._checkDayRollover();

    if (elapsed >= autoPauseSecs * 1000) {
      // Auto-pause threshold exceeded while in background
      // Accumulate only up to lastTap + autoPauseSecs, not the full background gap
      const cutoff = (this.lastTapTime || this.sessionStart) + autoPauseSecs * 1000;
      const validSecs = Math.floor((cutoff - this.sessionStart) / 1000);
      this.accSecs    += Math.max(0, validSecs);
      this.sessionStart = null;
      this.paused       = true;
      clearInterval(this.tickInterval);
      clearTimeout(this.autoPauseTimer);
      this._saveTime();
      updateTimerDisplay();
      updatePauseBtn();
      setSyncPill('syncing', 'Auto-paused');
      setTimeout(() => setSyncPill('synced', 'Synced ✓'), 2000);
    } else {
      // Was within auto-pause window — timer just continues
      // sessionStart is still valid (timestamps don't lie)
      clearInterval(this.tickInterval);
      this._tick();
      this._scheduleAutoPause();
    }
  },

  // ── Day rollover: if date changed, save time to old day, start fresh ──
  _checkDayRollover() {
    const today = TODAY();
    if (this._activeDay && this._activeDay !== today) {
      // Save accumulated time to OLD day
      const elapsed = this._sessionSecs();
      const oldRec  = App.S.jap[this.mode]?.[this._activeDay];
      if (oldRec) oldRec.timeSecs = (oldRec.timeSecs || 0) + elapsed;

      // Reset for new day
      this.accSecs      = 0;
      this.sessionStart = Date.now();
      this._activeDay   = today;
      App.save();
    }
  },

  // ── Auto-pause after N seconds of no taps ──
  _scheduleAutoPause() {
    clearTimeout(this.autoPauseTimer);
    const delay = (App.S.settings.autoPauseSecs || 6) * 1000;
    this.autoPauseTimer = setTimeout(() => {
      if (this.running && !this.paused) {
        this.pause();
        setSyncPill('syncing', 'Auto-paused');
        setTimeout(() => setSyncPill('synced', 'Synced ✓'), 2000);
      }
    }, delay);
  },

  // ── 1-second tick for display ──
  _tick() {
    clearInterval(this.tickInterval);
    this.tickInterval = setInterval(() => {
      this._checkDayRollover();
      updateTimerDisplay();
    }, 1000);
  },

  // ── Persist time to state ──
  _saveTime() {
    const total = this.totalSecs();
    if (this.mode === 'names28') {
      App.todayRecord('names28').timeSecs = total;
    } else {
      App.todayRecord(this.mode).timeSecs = total;
    }
    App.save();
  },

  // ── Get saved time for a mode today ──
  _todayTimeSecs(mode) {
    const rec = App.S.jap[mode]?.[TODAY()];
    return rec ? (rec.timeSecs || 0) : 0;
  },

  // ── Load a mode (called on boot / mode switch / sign-in) ──
  loadMode(mode) {
    clearInterval(this.tickInterval);
    clearTimeout(this.autoPauseTimer);
    this.mode         = mode;
    this.accSecs      = this._todayTimeSecs(mode);
    this.running      = false;
    this.paused       = false;
    this.sessionStart = null;
    this._activeDay   = TODAY();
    updateTimerDisplay();
    updatePauseBtn();
  },

  // ── Serialize minimal state to persist across page reload ──
  persist() {
    const ps = {
      mode:         this.mode,
      running:      this.running,
      paused:       this.paused,
      accSecs:      this.accSecs,
      sessionStart: this.running && !this.paused ? this.sessionStart : null,
      lastTapTime:  this.lastTapTime,
      activeDay:    this._activeDay,
    };
    try { sessionStorage.setItem('timerState', JSON.stringify(ps)); } catch(e) {}
  },

  // ── Restore state from sessionStorage (page reload / bfcache) ──
  restore() {
    try {
      const raw = sessionStorage.getItem('timerState');
      if (!raw) return false;
      const ps = JSON.parse(raw);
      if (!ps || ps.mode !== currentMode) return false;

      this.mode         = ps.mode;
      this.accSecs      = ps.accSecs || 0;
      this.lastTapTime  = ps.lastTapTime || null;
      this._activeDay   = ps.activeDay || TODAY();

      if (ps.running && !ps.paused && ps.sessionStart) {
        // Was running — check if auto-pause threshold passed during reload
        const now      = Date.now();
        const elapsed  = now - ps.sessionStart;
        const apSecs   = (App.S.settings.autoPauseSecs || 6) * 1000;
        if (elapsed > apSecs * 2) {
          // Too long — treat as paused
          this.accSecs    += Math.floor(apSecs / 1000);
          this.running     = true;
          this.paused      = true;
          this.sessionStart= null;
        } else {
          // Short reload — restore running state, sessionStart still valid
          this.running      = true;
          this.paused       = false;
          this.sessionStart = ps.sessionStart;
          this._tick();
          this._scheduleAutoPause();
        }
      } else if (ps.running && ps.paused) {
        this.running = true;
        this.paused  = true;
      }

      return true;
    } catch(e) {
      return false;
    }
  },

  _sessionSecs() {
    return this.sessionStart ? Math.floor((Date.now() - this.sessionStart) / 1000) : 0;
  },
};

// ═══════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════
let currentTab = 'jap';

function switchTab(tab) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelector(`.nav-btn[data-tab="${tab}"]`).classList.add('active');
  currentTab = tab;
  // Re-render calendar with latest data whenever user opens the tab
  if (tab === 'calendar') calRender();
  if (tab === 'stotram')  stotramInit();
  if (tab === 'sadhana')  sankalpaNInit();
}

// ═══════════════════════════════════════════════
// MODE SWITCHING
// ═══════════════════════════════════════════════
let currentMode = 'radha';

function switchMode(mode) {
  currentMode = mode;
  App.S.currentMode = mode;

  // Update mode pills
  document.querySelectorAll('.mode-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.mode === mode);
  });

  // Update mode name display
  const cfg    = MODE_CONFIG[mode];
  const script = App.S.settings.script;
  const lines  = script === 'hindi' ? cfg.nameHi : cfg.nameBn;
  document.getElementById('mode-name-line1').textContent = lines[0];
  document.getElementById('mode-name-line2').textContent = lines[1] || '';

  // Update mode icon
  const circle = document.getElementById('mode-icon-circle');
  const letter = document.getElementById('mode-icon-letter');
  circle.dataset.mode = mode;
  letter.textContent  = script === 'hindi' ? cfg.iconHi : cfg.iconBn;

  // Switch timer
  Timer.loadMode(mode);

  // Reset session start count for new mode
  resetSessionCount(mode);

  // Update counts display
  updateCountDisplay(false);
  updateProgressCards();
  updateBeads();

  App.save();
}

// ═══════════════════════════════════════════════
// COUNTER — Tap, Undo, Mala
// ═══════════════════════════════════════════════
function handleTap(e) {
  // Ripple
  const zone   = document.getElementById('tap-zone');
  const ripple = document.getElementById('tap-ripple');
  const rect   = zone.getBoundingClientRect();
  const x      = e ? e.clientX - rect.left : rect.width / 2;
  const y      = e ? e.clientY - rect.top  : rect.height / 2;
  ripple.style.left = x + 'px';
  ripple.style.top  = y + 'px';
  ripple.classList.remove('rippling');
  void ripple.offsetWidth; // reflow
  ripple.classList.add('rippling');

  // Vibrate
  if (App.S.settings.vibration && navigator.vibrate) navigator.vibrate(18);

  // Timer
  Timer.tap();

  // Count
  if (currentMode === 'names28') {
    tapNames28();
  } else {
    tapJap(currentMode);
  }
}

function tapJap(mode) {
  const rec = App.todayRecord(mode);
  rec.count++;
  const ms = App.S.settings.malaSize[mode] || 108;

  // Mala completion
  if (rec.count % ms === 0) {
    onMalaComplete(mode, rec);
  }

  updateCountDisplay(true);
  updateProgressCards();
  updateBeads();
  App.save();
}

function tapNames28() {
  const rec = App.todayRecord('names28');
  rec.nameProgress = (rec.nameProgress || 0) + 1;
  if (rec.nameProgress >= 28) {
    rec.nameProgress = 0;
    rec.cycles = (rec.cycles || 0) + 1;
    onCycleComplete();
  }
  updateCountDisplay(true);
  updateProgressCards();
  updateBeads();
  App.save();
}

function onMalaComplete(mode, rec) {
  if (!rec.malaLog) rec.malaLog = [];
  rec.malaLog.push(Date.now());
  if (App.S.settings.sound) playBell();
  if (App.S.settings.vibration && navigator.vibrate) navigator.vibrate([40, 30, 40, 30, 80]);
  flashBeads();
  showMalaCompleteOverlay(mode, rec);
}

// Every mala/cycle completion — always Radha Vallabh Sri Harivangsa, regardless of mode
const RV_COMPLETE_NAME = {
  bn: 'রাধাবল্লভ শ্রী হরিবংশ',
  hi: 'राधावल्लभ श्री हरिवंश',
};

function _showCompleteOverlay(subtitleKey, countText) {
  const overlay = document.getElementById('mala-complete-overlay');
  const symEl   = document.getElementById('mala-complete-symbol');
  const textEl  = document.getElementById('mala-complete-text');
  const countEl = document.getElementById('mala-complete-count');
  if (!overlay) return;

  const script = App.S.settings.script;
  const isHindi = script === 'hindi';

  // Always show Radha Vallabh Sri Harivangsa
  symEl.textContent   = isHindi ? RV_COMPLETE_NAME.hi : RV_COMPLETE_NAME.bn;
  symEl.className     = 'mala-complete-symbol';
  symEl.style.fontFamily = isHindi ? 'var(--font-devanagari)' : 'var(--font-bengali)';

  textEl.textContent  = subtitleKey === 'mala'
    ? (isHindi ? 'माला पूर्ण! 🙏' : 'মালা সম্পূর্ণ! 🙏')
    : (isHindi ? 'चक्र पूर्ण! 🙏' : 'চক্র সম্পূর্ণ! 🙏');
  countEl.textContent = countText;

  overlay.classList.remove('show');
  void overlay.offsetWidth;
  overlay.classList.add('show');

  clearTimeout(overlay._timer);
  overlay._timer = setTimeout(() => overlay.classList.remove('show'), 2600);
}

function showMalaCompleteOverlay(mode, rec) {
  const ms    = App.S.settings.malaSize[mode] || 108;
  const malas = Math.floor((rec.count || 0) / ms);
  _showCompleteOverlay('mala', malas + (malas === 1 ? ' mala' : ' malas') + ' done today');
}

function onCycleComplete() {
  if (App.S.settings.sound) playBell();
  if (App.S.settings.vibration && navigator.vibrate) navigator.vibrate([40, 30, 40, 30, 80]);
  const cycles = App.todayRecord('names28').cycles || 0;
  _showCompleteOverlay('cycle', cycles + (cycles === 1 ? ' cycle' : ' cycles') + ' today');
}

function handleUndo() {
  if (currentMode === 'names28') {
    undoNames28();
  } else {
    undoJap(currentMode);
  }
}

function undoJap(mode) {
  const rec = App.todayRecord(mode);
  if (rec.count <= 0) return;
  rec.count--;
  if (App.S.settings.vibration && navigator.vibrate) navigator.vibrate(10);
  updateCountDisplay(false);
  updateProgressCards();
  updateBeads();
  App.save();
}

function undoNames28() {
  const rec = App.todayRecord('names28');
  if (rec.nameProgress > 0) {
    rec.nameProgress--;
  } else if (rec.cycles > 0) {
    rec.cycles--;
    rec.nameProgress = 27;
  } else return;
  if (App.S.settings.vibration && navigator.vibrate) navigator.vibrate(10);
  updateCountDisplay(false);
  updateProgressCards();
  updateBeads();
  App.save();
}

// ═══════════════════════════════════════════════
// UI UPDATES
// ═══════════════════════════════════════════════
function updateCountDisplay(tapped) {
  const mode = currentMode;
  const mainEl  = document.getElementById('count-main');
  const malasEl = document.getElementById('count-malas');
  const sesEl   = document.getElementById('count-session');

  // Session count = count/cycles since timer was started today
  const sessionCount = _getSessionCount(mode);

  if (mode === 'names28') {
    const rec      = App.todayRecord('names28');
    const cycles   = rec.cycles || 0;
    const progress = rec.nameProgress || 0;

    mainEl.textContent  = cycles.toLocaleString('en-IN');
    malasEl.textContent = cycles === 1 ? '1 cycle' : cycles + ' cycles';
    sesEl.textContent   = 'session: ' + sessionCount;

    // 28-names specific UI
    document.getElementById('names28-cycle-ui').classList.add('active');
    document.getElementById('names28-cycle-count').textContent =
      cycles === 0 ? 'No cycles yet' : cycles + (cycles === 1 ? ' cycle' : ' cycles') + ' complete';
    document.getElementById('names28-progress-label').textContent =
      'Name ' + progress + ' / 28';
    update28NameDots(progress);

    // Hide on non-28 modes
  } else {
    const rec = App.todayRecord(mode);
    const cnt = rec.count || 0;
    const ms  = App.S.settings.malaSize[mode] || 108;
    const mal = Math.floor(cnt / ms);
    const rem = cnt % ms;

    mainEl.textContent  = cnt.toLocaleString('en-IN');
    malasEl.textContent = mal === 0 ? '0 malas' : mal + (mal === 1 ? ' mala' : ' malas');
    sesEl.textContent   = 'session: ' + sessionCount.toLocaleString('en-IN');

    document.getElementById('names28-cycle-ui').classList.remove('active');
  }

  // Tap flash animation
  if (tapped) {
    mainEl.classList.remove('flash');
    void mainEl.offsetWidth;
    mainEl.classList.add('flash');
  }

  // Keep legacy center label in sync (used by beads logic)
  const legacyEl = document.getElementById('jap-count-center');
  if (legacyEl) legacyEl.textContent = mode === 'names28'
    ? (App.todayRecord('names28').cycles || 0)
    : (App.todayRecord(mode).count || 0);
}

// Track session start count for "session: N" sub-label
const _sessionStartCounts = { radha: null, rv: null, names28: null };

function _getSessionCount(mode) {
  const cur = mode === 'names28'
    ? (App.todayRecord('names28').cycles || 0)
    : (App.todayRecord(mode).count || 0);
  if (_sessionStartCounts[mode] === null) _sessionStartCounts[mode] = cur;
  return Math.max(0, cur - _sessionStartCounts[mode]);
}

function resetSessionCount(mode) {
  const cur = mode === 'names28'
    ? (App.todayRecord('names28').cycles || 0)
    : (App.todayRecord(mode).count || 0);
  _sessionStartCounts[mode] = cur;
}

// ── 28 Name Dots ──
function build28NameDots() {
  const container = document.getElementById('names28-names-row');
  if (!container) return;
  container.innerHTML = '';
  for (let i = 0; i < 28; i++) {
    const d = document.createElement('div');
    d.className = 'name-dot';
    d.id = 'name-dot-' + i;
    container.appendChild(d);
  }
}

function update28NameDots(progress) {
  for (let i = 0; i < 28; i++) {
    const d = document.getElementById('name-dot-' + i);
    if (!d) continue;
    d.classList.remove('filled', 'current');
    if (i < progress) {
      d.classList.add('filled');
    } else if (i === progress && progress < 28) {
      d.classList.add('current');
    }
  }
}

function updateTimerDisplay() {
  // timer-display shows live running time for current session chunk
  // timer-today-val shows total time accumulated today for this mode
  const liveSecs  = Timer.totalSecs();
  const savedSecs = Timer._todayTimeSecs(currentMode);
  // If running, live time IS today's time (accSecs is loaded from today's saved)
  // If paused/stopped, show saved today time
  const todaySecs = Timer.running ? liveSecs : savedSecs;

  document.getElementById('timer-display').textContent   = secsToHMS(liveSecs);
  document.getElementById('timer-today-val').textContent = secsToHMS(todaySecs);
}

function updatePauseBtn() {
  const btn   = document.getElementById('pause-btn');
  const icon  = document.getElementById('pause-icon');
  const label = document.getElementById('pause-label');
  if (!Timer.running || Timer.paused) {
    btn.classList.add('paused');
    icon.textContent  = '▶';
    label.textContent = 'Resume';
  } else {
    btn.classList.remove('paused');
    icon.textContent  = '⏸';
    label.textContent = 'Pause';
  }
}

function updateProgressCards() {
  const mode    = currentMode;
  const today   = mode === 'names28' ? (App.todayRecord('names28').cycles || 0) : (App.todayRecord(mode).count || 0);
  const life    = App.lifetimeTotal(mode);
  const malas   = App.lifetimeMalas(mode);
  const todayM  = mode !== 'names28' ? Math.floor((App.todayRecord(mode).count || 0) / (App.S.settings.malaSize[mode] || 108)) : 0;
  const dt      = App.S.settings.dailyTarget[mode]   || 0;
  const lt      = App.S.settings.lifetimeTarget[mode] || 0;

  // Daily
  const dpct = dt > 0 ? Math.min(100, Math.round(today / dt * 100)) : 0;
  document.getElementById('daily-pct').textContent      = dpct + '%';
  document.getElementById('daily-bar').style.width      = dpct + '%';
  document.getElementById('daily-fraction').textContent = formatCount(today) + ' / ' + (dt > 0 ? formatCount(dt) : '—');
  document.getElementById('daily-malas').textContent    = mode === 'names28' ? todayM + ' cycles' : todayM + ' malas done';

  // Lifetime
  const lpct = lt > 0 ? Math.min(100, Math.round(life / lt * 100)) : 0;
  document.getElementById('lifetime-pct').textContent      = lpct + '%';
  document.getElementById('lifetime-bar').style.width      = lpct + '%';
  document.getElementById('lifetime-fraction').textContent = formatCount(life) + ' / ' + (lt > 0 ? formatCount(lt) : '—');
  document.getElementById('lifetime-malas').textContent    = mode === 'names28' ? life + ' cycles' : malas + ' malas done';
}

// ── Mala Beads ──
function buildBeads() {
  const blueContainer = document.getElementById('beads-blue');
  const goldContainer = document.getElementById('beads-gold');
  blueContainer.innerHTML = '';
  goldContainer.innerHTML = '';
  for (let i = 0; i < 12; i++) {
    const b = document.createElement('div');
    b.className = 'bead bead-blue';
    b.id = 'bead-b-' + i;
    blueContainer.appendChild(b);
  }
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('div');
    b.className = 'bead bead-gold';
    b.id = 'bead-g-' + i;
    goldContainer.appendChild(b);
  }
}

function updateBeads() {
  const mode = currentMode;
  let position = 0;

  if (mode === 'names28') {
    const rec = App.todayRecord('names28');
    position  = (rec.nameProgress || 0) % 28;
    // Map 28 positions across 12+9=21 beads (scale proportionally)
    const filled = Math.round(position / 28 * 21);
    for (let i = 0; i < 12; i++) {
      document.getElementById('bead-b-' + i)?.classList.toggle('filled', i < Math.min(filled, 12));
    }
    for (let i = 0; i < 9; i++) {
      document.getElementById('bead-g-' + i)?.classList.toggle('filled', i < Math.max(0, filled - 12));
    }
  } else {
    const rec = App.todayRecord(mode);
    const ms  = App.S.settings.malaSize[mode] || 108;
    position  = (rec.count || 0) % ms;

    // Blue: each bead = ms/12 taps
    const blueStep = ms / 12;
    for (let i = 0; i < 12; i++) {
      document.getElementById('bead-b-' + i)?.classList.toggle('filled', position >= (i + 1) * blueStep);
    }
    // Gold: each bead = ms/9 taps
    const goldStep = ms / 9;
    for (let i = 0; i < 9; i++) {
      document.getElementById('bead-g-' + i)?.classList.toggle('filled', position >= (i + 1) * goldStep);
    }
  }
}

function flashBeads() {
  for (let i = 0; i < 12; i++) document.getElementById('bead-b-' + i)?.classList.add('filled');
  for (let i = 0; i < 9; i++)  document.getElementById('bead-g-' + i)?.classList.add('filled');
  setTimeout(() => {
    for (let i = 0; i < 12; i++) document.getElementById('bead-b-' + i)?.classList.remove('filled');
    for (let i = 0; i < 9; i++)  document.getElementById('bead-g-' + i)?.classList.remove('filled');
  }, 600);
}

// ═══════════════════════════════════════════════
// BRAHMA MUHURTA & SANDHYA KAL
// ═══════════════════════════════════════════════
async function initTimeWindows() {
  try {
    const pos = await getLocation();
    const { lat, lon } = pos;
    const { sunrise, sunset } = getSunTimes(lat, lon, new Date());
    updateTimeWindowDisplay(sunrise, sunset);
    // Refresh every minute to update active states
    setInterval(() => updateTimeWindowDisplay(sunrise, sunset), 60000);
  } catch {
    // Location not available — show dashes (already default)
  }
}

function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject('no geo');
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      e => reject(e),
      { timeout: 10000 }
    );
  });
}

function getSunTimes(lat, lon, date) {
  // Solar calculation (accurate to ~1 minute)
  const JD = dateToJD(date);
  const n  = JD - 2451545.0;
  const L  = (280.460 + 0.9856474 * n) % 360;
  const g  = ((357.528 + 0.9856003 * n) % 360) * Math.PI / 180;
  const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * Math.PI / 180;
  const sinDec = Math.sin(23.439 * Math.PI / 180) * Math.sin(lam);
  const cosDec = Math.sqrt(1 - sinDec * sinDec);
  const latR   = lat * Math.PI / 180;
  const cosH   = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(latR) * sinDec) / (Math.cos(latR) * cosDec);

  if (Math.abs(cosH) > 1) return { sunrise: null, sunset: null }; // polar

  const H   = Math.acos(cosH) * 180 / Math.PI;
  const RA  = Math.atan2(Math.cos(23.439 * Math.PI / 180) * Math.sin(lam), Math.cos(lam)) * 180 / Math.PI / 15;
  const EqT = L / 15 - ((RA + 24) % 24);
  const noon = 12 - EqT - lon / 15;

  const sunriseUTC = noon - H / 15;
  const sunsetUTC  = noon + H / 15;

  const tzOffset = -date.getTimezoneOffset() / 60;
  return {
    sunrise: sunriseUTC + tzOffset,
    sunset:  sunsetUTC  + tzOffset,
  };
}

function dateToJD(date) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  return 367 * y - Math.floor(7 * (y + Math.floor((m + 9) / 12)) / 4)
    + Math.floor(275 * m / 9) + d + 1721013.5;
}

function updateTimeWindowDisplay(sunrise, sunset) {
  if (!sunrise || !sunset) return;

  // Brahma Muhurta: starts 96 min before sunrise, ends 48 min before sunrise
  const brahmaStart  = sunrise - 96 / 60;
  const brahmaEnd    = sunrise - 48 / 60;

  // Sandhya Kal: starts 24 min before sunset, ends 24 min after sunset
  const sandhyaStart = sunset - 24 / 60;
  const sandhyaEnd   = sunset + 24 / 60;

  document.getElementById('brahma-start').textContent  = hoursToTime(brahmaStart);
  document.getElementById('brahma-end').textContent    = hoursToTime(brahmaEnd);
  document.getElementById('sunrise-time').textContent  = hoursToTime(sunrise);
  document.getElementById('sandhya-start').textContent = hoursToTime(sandhyaStart);
  document.getElementById('sunset-time').textContent   = hoursToTime(sunset);
  document.getElementById('sandhya-end').textContent   = hoursToTime(sandhyaEnd);

  // Active window highlighting
  const now = new Date();
  const nowH = now.getHours() + now.getMinutes() / 60;
  document.getElementById('brahma-window').classList.toggle('active-window', nowH >= brahmaStart && nowH <= brahmaEnd);
  document.getElementById('sandhya-window').classList.toggle('active-window', nowH >= sandhyaStart && nowH <= sandhyaEnd);
}

function hoursToTime(h) {
  h = ((h % 24) + 24) % 24;
  const hh  = Math.floor(h);
  const mm  = Math.floor((h - hh) * 60);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const hh12 = hh % 12 || 12;
  return hh12.toString().padStart(2, '0') + ':' + mm.toString().padStart(2, '0') + ' ' + ampm;
}

// ═══════════════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════════════
function setScript(script) {
  App.S.settings.script = script;
  document.querySelectorAll('.stoggle').forEach(b => b.classList.toggle('active', b.dataset.script === script));
  document.body.classList.toggle('script-hindi', script === 'hindi');
  // Refresh mode name and icon
  switchMode(currentMode);
  App.save();
}

function toggleScreenOn(val) {
  App.S.settings.keepScreenOn = val;
  if (val && 'wakeLock' in navigator) {
    navigator.wakeLock.request('screen').catch(() => {});
  }
  App.save();
}

function updateAutoPause(val) {
  App.S.settings.autoPauseSecs = parseInt(val);
  document.getElementById('autopause-val').textContent = val + 's';
  App.save();
}

function saveTarget(type, mode, val) {
  App.S.settings[type + 'Target'][mode] = parseInt(val) || 0;
  App.save();
  updateProgressCards();
}

function saveMalaSize(mode, val) {
  App.S.settings.malaSize[mode] = parseInt(val) || 108;
  App.save();
  updateBeads();
}

function togglePause() {
  Timer.togglePause();
}

function loadSettingsUI() {
  const s = App.S.settings;
  document.getElementById('toggle-vibration').checked = s.vibration;
  document.getElementById('toggle-sound').checked     = s.sound;
  document.getElementById('toggle-screen-on').checked = s.keepScreenOn;
  document.getElementById('autopause-slider').value   = s.autoPauseSecs;
  document.getElementById('autopause-val').textContent = s.autoPauseSecs + 's';
  document.getElementById('mala-radha').value = s.malaSize.radha;
  document.getElementById('mala-rv').value    = s.malaSize.rv;
  document.getElementById('target-daily-radha').value   = s.dailyTarget.radha   || '';
  document.getElementById('target-daily-rv').value      = s.dailyTarget.rv      || '';
  document.getElementById('target-daily-names28').value = s.dailyTarget.names28 || '';
  document.getElementById('target-lifetime-radha').value   = s.lifetimeTarget.radha   || '';
  document.getElementById('target-lifetime-rv').value      = s.lifetimeTarget.rv      || '';
  document.getElementById('target-lifetime-names28').value = s.lifetimeTarget.names28 || '';
  // Script
  document.querySelectorAll('.stoggle').forEach(b => b.classList.toggle('active', b.dataset.script === s.script));
  document.body.classList.toggle('script-hindi', s.script === 'hindi');
}

// ═══════════════════════════════════════════════
// FIREBASE AUTH + FIRESTORE SYNC — Session 5
// Full sync: push/pull, real-time listener,
// conflict resolution, offline queue
// ═══════════════════════════════════════════════
let fbApp  = null;
let fbAuth = null;
let fbDb   = null;
let fbUser = null;
let authUnsubscribe    = null;
let firestoreListener  = null;   // real-time onSnapshot unsubscribe
let _signingOut        = false;  // guard: ignore snapshot events during sign-out

// ── Init Firebase ──
function initFirebase() {
  try {
    if (!window.FIREBASE_CONFIG || window.FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY') {
      console.warn('Firebase config not set — running in local-only mode');
      return false;
    }
    fbApp  = firebase.initializeApp(window.FIREBASE_CONFIG);
    fbAuth = firebase.auth();
    fbDb   = firebase.firestore();

    // Enable offline persistence (Firestore offline queue)
    fbDb.enablePersistence({ synchronizeTabs: true }).catch(e => {
      // Persistence may fail in multi-tab or private browsing — non-fatal
      console.warn('Firestore persistence unavailable:', e.code);
    });

    return true;
  } catch (e) {
    console.warn('Firebase init failed:', e.message);
    return false;
  }
}

// ── Auth State Listener ──
function startAuthListener() {
  if (!fbAuth) return;
  authUnsubscribe = fbAuth.onAuthStateChanged(async user => {
    if (user) {
      await onSignIn(user);
    } else {
      onSignedOut();
    }
  });
}

// ═══════════════════════════════════════════════
// SIGN-IN FLOW
// Rule: cancel pending ops → wipe IDB → pull Firestore → write IDB → start listener
// ═══════════════════════════════════════════════
async function onSignIn(user) {
  if (_signingOut) return;
  fbUser = user;
  setSyncPill('syncing', 'Signing in…');

  // Step 1: cancel any pending push
  clearPendingFirestorePush();
  // Step 2: stop any existing listener
  _stopFirestoreListener();

  // Step 3: WIPE IndexedDB
  await App.wipe();

  // Step 4: pull from Firestore (master copy)
  try {
    const doc = await _userDoc().get();
    if (doc.exists) {
      const cloud = doc.data().state;
      if (cloud) {
        App.S = deepMerge(defaultState(), cloud);
      }
    }
    // Step 5: write pulled state to IDB
    await App.dbSet('state', App.S);
    setSyncPill('synced', 'Synced ✓');
  } catch (e) {
    console.warn('Firestore pull failed:', e.message);
    setSyncPill('synced', 'Offline — local only');
  }

  // Update account UI
  updateAccountUI(user);

  // Show app
  showApp();

  // Re-init UI with loaded state
  const mode = App.S.currentMode || 'radha';
  currentMode = mode;
  buildBeads();
  build28NameDots();
  calInit();
  resetSessionCount(mode);
  switchMode(mode);
  loadSettingsUI();

  // On fresh sign-in, load today's saved timer state (no sessionStorage restore)
  Timer.loadMode(mode);

  // Step 6: start real-time listener
  _startFirestoreListener();
}

// ═══════════════════════════════════════════════
// SIGN-OUT FLOW
// Rule: cancel pending ops → stop listener → WIPE IDB → Firebase signOut → clear memory
// ═══════════════════════════════════════════════
async function handleSignOut() {
  if (!confirm('Sign out? All local data will be cleared.\nYour sadhana data is safely saved in the cloud.')) return;

  _signingOut = true;
  setSyncPill('syncing', 'Signing out…');

  // Step 1: cancel pending push
  clearPendingFirestorePush();
  // Step 2: stop listener
  _stopFirestoreListener();
  // Step 3: WIPE IDB BEFORE signOut
  await App.wipe();

  // Step 4: Firebase signOut
  try {
    if (fbAuth) await fbAuth.signOut();
  } catch (e) {
    console.warn('Firebase signOut error:', e.message);
  }

  // Step 5: clear memory
  fbUser = null;
  _signingOut = false;

  showSignIn();
  setSyncPill('synced', 'Local only (sign in to sync)');
  toast('Signed out 🙏');
}

// ── Called when signed out (onAuthStateChanged fires null) ──
function onSignedOut() {
  if (_signingOut) return; // already handled above
  fbUser = null;
  updateAccountUI(null);
}

// ═══════════════════════════════════════════════
// REAL-TIME LISTENER — Firestore is master
// Only processes remote changes (not our own pushes)
// ═══════════════════════════════════════════════
function _startFirestoreListener() {
  if (!fbUser || !fbDb) return;
  _stopFirestoreListener();

  firestoreListener = _userDoc().onSnapshot(
    { includeMetadataChanges: false }, // skip local pending writes
    async (doc) => {
      if (_signingOut) return;
      if (!doc.exists) return;
      // Only merge if this came from the SERVER (not our own pending write)
      if (doc.metadata.hasPendingWrites) return;

      const remote = doc.data()?.state;
      if (!remote) return;

      // Merge remote into local using conflict resolution rules
      const merged = _conflictMerge(App.S, remote);
      App.S = merged;

      // Write merged to IDB quietly (no push back — avoids echo loop)
      try { await App.dbSet('state', App.S); } catch(e) {}

      // Refresh UI if we're on the jap tab
      if (currentTab === 'jap') {
        updateCountDisplay(false);
        updateProgressCards();
        updateTimerDisplay();
      }
      setSyncPill('synced', 'Synced ✓');
    },
    (err) => {
      console.warn('Firestore listener error:', err.message);
      setSyncPill('synced', 'Sync error');
    }
  );
}

function _stopFirestoreListener() {
  if (firestoreListener) {
    try { firestoreListener(); } catch(e) {}
    firestoreListener = null;
  }
}

// ═══════════════════════════════════════════════
// CONFLICT RESOLUTION
// counts = higher value wins
// timeSecs = sum (capped: don't sum if identical)
// settings = latest timestamp wins
// ═══════════════════════════════════════════════
function _conflictMerge(local, remote) {
  if (!remote) return local;
  if (!local)  return deepMerge(defaultState(), remote);

  const out = deepMerge(defaultState(), local);

  // ── Settings: latest lastModified wins ──
  const localTS  = (local.lastModified  && local.lastModified.settings)  || 0;
  const remoteTS = (remote.lastModified && remote.lastModified.settings) || 0;
  if (remoteTS > localTS) {
    out.settings       = deepMerge(out.settings, remote.settings || {});
    out.lastModified   = out.lastModified || {};
    out.lastModified.settings = remoteTS;
  }

  // ── Jap counts: merge per-mode per-day ──
  const modes = ['radha', 'rv', 'names28'];
  for (const mode of modes) {
    const localDays  = local.jap?.[mode]  || {};
    const remoteDays = remote.jap?.[mode] || {};
    const allDays    = new Set([...Object.keys(localDays), ...Object.keys(remoteDays)]);

    out.jap[mode] = out.jap[mode] || {};

    for (const day of allDays) {
      const L = localDays[day];
      const R = remoteDays[day];

      if (!L && R) { out.jap[mode][day] = { ...R }; continue; }
      if (L && !R) { out.jap[mode][day] = { ...L }; continue; }

      // Both exist — merge
      if (mode === 'names28') {
        out.jap[mode][day] = {
          cycles:       Math.max(L.cycles || 0, R.cycles || 0),
          nameProgress: Math.max(L.nameProgress || 0, R.nameProgress || 0),
          timeSecs:     _mergeTime(L.timeSecs, R.timeSecs),
        };
      } else {
        out.jap[mode][day] = {
          count:    Math.max(L.count || 0, R.count || 0),
          timeSecs: _mergeTime(L.timeSecs, R.timeSecs),
          malaLog:  _mergeMalaLog(L.malaLog, R.malaLog),
        };
      }
    }
  }

  // ── currentMode: keep local ──
  out.currentMode = local.currentMode || remote.currentMode || 'radha';

  return out;
}

// Time merge: sum only if significantly different (> 10s gap), else take max
// This prevents double-counting when both sides saved the same session
function _mergeTime(a, b) {
  a = a || 0;
  b = b || 0;
  if (Math.abs(a - b) < 10) return Math.max(a, b); // same session — take max
  return a + b;                                       // different sessions — sum
}

function _mergeMalaLog(a, b) {
  if (!a && !b) return [];
  if (!a) return b;
  if (!b) return a;
  // Deduplicate by timestamp (within 2s tolerance)
  const merged = [...a];
  for (const ts of b) {
    if (!merged.some(t => Math.abs(t - ts) < 2000)) merged.push(ts);
  }
  return merged.sort((x, y) => x - y);
}

// ── Shorthand for the user's Firestore doc ──
function _userDoc() {
  return fbDb.collection('users').doc(fbUser.uid);
}

// ═══════════════════════════════════════════════
// DEBOUNCED FIRESTORE PUSH
// Writes local state to Firestore with retry
// ═══════════════════════════════════════════════
let firestorePushTimer    = null;
let _pushRetryCount       = 0;
const PUSH_RETRY_DELAYS   = [3000, 5000, 10000, 30000]; // retry backoff

function clearPendingFirestorePush() {
  clearTimeout(firestorePushTimer);
  firestorePushTimer = null;
  _pushRetryCount    = 0;
}

// Called by App.save() — debounced 3s
function schedulePush() {
  if (!fbUser || !fbDb) return;
  clearTimeout(firestorePushTimer);
  firestorePushTimer = setTimeout(() => pushToFirestore(), 3000);
}

async function pushToFirestore() {
  if (!fbUser || !fbDb || _signingOut) return;
  firestorePushTimer = null;

  setSyncPill('syncing', 'Saving…');
  try {
    // Update lastModified timestamps
    App.S.lastModified = App.S.lastModified || {};
    App.S.lastModified.jap      = Date.now();
    App.S.lastModified.settings = App.S.lastModified.settings || Date.now();

    await _userDoc().set(
      { state: App.S, updatedAt: firebase.firestore.FieldValue.serverTimestamp() },
      { merge: false }  // full overwrite — we are the master after merge
    );
    setSyncPill('synced', 'Synced ✓');
    _pushRetryCount = 0;
  } catch (e) {
    console.warn('Firestore push failed:', e.message);
    // Retry with backoff
    const delay = PUSH_RETRY_DELAYS[Math.min(_pushRetryCount, PUSH_RETRY_DELAYS.length - 1)];
    _pushRetryCount++;
    setSyncPill('synced', 'Sync failed — retrying…');
    firestorePushTimer = setTimeout(() => pushToFirestore(), delay);
  }
}

// ── Force sync (Settings button) ──
async function forceSyncNow() {
  if (!fbUser || !fbDb) {
    toast('Not signed in — cannot sync');
    return;
  }
  clearPendingFirestorePush();
  setSyncPill('syncing', 'Syncing…');
  try {
    const doc = await _userDoc().get();
    if (doc.exists) {
      const remote = doc.data()?.state;
      if (remote) App.S = _conflictMerge(App.S, remote);
    }
    await App.dbSet('state', App.S);
    await pushToFirestore();
    updateCountDisplay(false);
    updateProgressCards();
    updateTimerDisplay();
    loadSettingsUI();
    toast('Sync complete ✓');
  } catch (e) {
    toast('Sync failed: ' + e.message);
    setSyncPill('synced', 'Sync failed');
  }
}

// ── Update account display in Settings ──
function updateAccountUI(user) {
  const nameEl   = document.getElementById('account-name');
  const emailEl  = document.getElementById('account-email');
  const avatarEl = document.getElementById('account-avatar');
  if (user) {
    nameEl.textContent  = user.displayName || 'Devotee';
    emailEl.textContent = user.email || '';
    const initials = (user.displayName || user.email || 'D').charAt(0).toUpperCase();
    avatarEl.textContent = initials;
    avatarEl.style.background = 'linear-gradient(135deg, var(--gold), var(--gold-dim))';
    avatarEl.style.color      = 'var(--card)';
    avatarEl.style.fontFamily = 'Inter, sans-serif';
    avatarEl.style.fontSize   = '1.2rem';
    avatarEl.style.fontWeight = '700';
  } else {
    nameEl.textContent   = 'Not signed in';
    emailEl.textContent  = '—';
    avatarEl.textContent = '🙏';
    avatarEl.style.background = '';
  }
}

// ═══════════════════════════════════════════════
// SIGN-IN METHODS
// ═══════════════════════════════════════════════

// ── Google Sign-In ──
async function signInGoogle() {
  if (!fbAuth) {
    toast('Firebase not configured — see index.html');
    return;
  }
  try {
    setSyncPill('syncing', 'Signing in…');
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await fbAuth.signInWithPopup(provider);
    // onAuthStateChanged handles the rest
  } catch (e) {
    setSyncPill('synced', 'Sign-in failed');
    if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      toast('Google sign-in failed: ' + e.message);
    }
  }
}

// ── Apple Sign-In ──
async function signInApple() {
  if (!fbAuth) {
    toast('Firebase not configured — see index.html');
    return;
  }
  try {
    setSyncPill('syncing', 'Signing in…');
    const provider = new firebase.auth.OAuthProvider('apple.com');
    provider.addScope('email');
    provider.addScope('name');
    await fbAuth.signInWithPopup(provider);
    // onAuthStateChanged handles the rest
  } catch (e) {
    setSyncPill('synced', 'Sign-in failed');
    if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      toast('Apple sign-in failed: ' + e.message);
    }
  }
}

// ── Zoho Sign-In ──
async function signInZoho() {
  if (!fbAuth) {
    toast('Firebase not configured — see index.html');
    return;
  }
  try {
    setSyncPill('syncing', 'Opening Zoho…');
    const provider = new firebase.auth.OAuthProvider('oidc.zoho');
    provider.setCustomParameters({
      client_id: window.ZOHO_CLIENT_ID,
      redirect_uri: window.ZOHO_REDIRECT_URI,
    });
    await fbAuth.signInWithPopup(provider);
  } catch (e) {
    setSyncPill('synced', 'Sign-in failed');
    if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      toast('Zoho sign-in: configure OIDC provider in Firebase console first');
    }
  }
}

// ── Screen helpers ──
function showApp() {
  document.getElementById('signin-screen').classList.remove('active');
  document.getElementById('app-screen').classList.add('active');
}
function showSignIn() {
  document.getElementById('app-screen').classList.remove('active');
  document.getElementById('signin-screen').classList.add('active');
}

// ═══════════════════════════════════════════════
// LOCAL JSON EXPORT / IMPORT
// ═══════════════════════════════════════════════
function exportLocalJSON() {
  try {
    const json = JSON.stringify(App.S, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'radha-naam-jap-backup-' + TODAY() + '.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Backup exported 💾');
  } catch (e) {
    toast('Export failed: ' + e.message);
  }
}

async function importLocalJSON(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const imported = JSON.parse(text);
    if (!imported || !imported.jap) {
      toast('Invalid backup file');
      return;
    }
    if (!confirm('Import this backup? Current data will be merged — counts take higher value, settings take imported values.')) {
      input.value = '';
      return;
    }
    App.S = _conflictMerge(App.S, imported);
    await App.dbSet('state', App.S);
    schedulePush();
    updateCountDisplay(false);
    updateProgressCards();
    loadSettingsUI();
    toast('Backup imported ✓');
  } catch (e) {
    toast('Import failed: ' + e.message);
  }
  input.value = '';
}


function shareApp() {
  const url  = window.location.href;
  const text = 'Radha Naam Jap — Sadhana Tracker';
  if (navigator.share) {
    navigator.share({ title: text, url }).catch(() => {});
  } else {
    navigator.clipboard.writeText(url).then(() => toast('Link copied! 🔗'));
  }
}

// ═══════════════════════════════════════════════
// SYNC PILL
// ═══════════════════════════════════════════════
function setSyncPill(state, text) {
  const pill = document.getElementById('sync-pill');
  pill.className = 'sync-pill ' + (state || 'synced');
  document.getElementById('sync-text').textContent = text || 'Synced ✓';
}

// ═══════════════════════════════════════════════
// SOUND — Bell on mala complete
// ═══════════════════════════════════════════════
let audioCtx = null;
function playBell() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc  = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 1.5);
    gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.5);
    osc.start();
    osc.stop(audioCtx.currentTime + 1.5);
  } catch (e) {}
}

// ═══════════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════════
let toastTimer;
function toast(msg, duration = 2500) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

// ═══════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════
function secsToHMS(s) {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600).toString().padStart(2, '0');
  const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
  const sec = (s % 60).toString().padStart(2, '0');
  return h + ':' + m + ':' + sec;
}

function formatCount(n) {
  if (!n) return '0';
  if (n >= 10000000) return (n / 10000000).toFixed(1).replace(/\.0$/, '') + 'Cr';
  if (n >= 100000)   return (n / 100000).toFixed(1).replace(/\.0$/, '') + 'L';
  if (n >= 1000)     return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return n.toLocaleString('en-IN');
}

function deepMerge(target, source) {
  const out = Object.assign({}, target);
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      out[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      out[key] = source[key];
    }
  }
  return out;
}

// ═══════════════════════════════════════════════
// TAP ZONE — click event with coordinates
// ═══════════════════════════════════════════════
document.getElementById('tap-zone').addEventListener('click', function(e) {
  handleTap(e);
});


// ═══════════════════════════════════════════════
// CALENDAR — Session 6
// Monthly heatmap, streaks, day detail sheet,
// manual day editor, audit log
// ═══════════════════════════════════════════════

let calMode  = 'radha';     // 'radha' | 'rv' | 'names28'
let calYear  = 0;
let calMonth = 0;           // 0-based (JS Date month)
let _sheetDate = null;      // 'YYYY-MM-DD' of currently open sheet

// ── Initialise calendar to current month ──
function calInit() {
  const now = new Date();
  calYear  = now.getFullYear();
  calMonth = now.getMonth();
  calRender();
}

function calSetMode(mode) {
  calMode = mode;
  document.querySelectorAll('.cal-mode-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.calmode === mode));
  calRender();
}

function calShiftMonth(delta) {
  calMonth += delta;
  if (calMonth < 0)  { calMonth = 11; calYear--; }
  if (calMonth > 11) { calMonth = 0;  calYear++; }
  calRender();
}

// ── Main render ──
function calRender() {
  _renderMonthLabel();
  _renderGrid();
  _renderStreaks();
}

function _renderMonthLabel() {
  const d = new Date(calYear, calMonth, 1);
  document.getElementById('cal-month-label').textContent =
    d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}

function _renderGrid() {
  const grid   = document.getElementById('cal-grid');
  grid.innerHTML = '';

  const today   = TODAY();
  const dayData = _buildDayData();     // { 'YYYY-MM-DD': value }
  const maxVal  = Math.max(1, ...Object.values(dayData));

  // Days in month, first weekday (0=Sun)
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDow    = new Date(calYear, calMonth, 1).getDay();

  // Empty leading cells
  for (let i = 0; i < firstDow; i++) {
    const cell = document.createElement('div');
    cell.className = 'cal-cell empty';
    grid.appendChild(cell);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = _dateStr(calYear, calMonth, d);
    const val     = dayData[dateStr] || 0;
    const heat    = val > 0 ? Math.min(6, Math.ceil(val / maxVal * 6)) : 0;
    const isFuture = dateStr > today;
    const isToday  = dateStr === today;

    const cell = document.createElement('div');
    cell.className = 'cal-cell' +
      (isFuture ? ' future' : '') +
      (isToday  ? ' today'  : '');
    if (heat > 0) cell.dataset.heat = heat;

    cell.innerHTML =
      `<span class="cal-day-num">${d}</span>` +
      `<div class="cal-dot"></div>`;

    if (!isFuture) {
      cell.addEventListener('click', () => openDaySheet(dateStr));
    }
    grid.appendChild(cell);
  }
}

// ── Build {dateStr: value} for heatmap ──
function _buildDayData() {
  const data  = {};
  const store = App.S.jap[calMode] || {};
  for (const [date, rec] of Object.entries(store)) {
    if (!date.startsWith(calYear + '-')) continue;
    const m = parseInt(date.slice(5, 7)) - 1;
    if (m !== calMonth) continue;
    const val = calMode === 'names28' ? (rec.cycles || 0) : (rec.count || 0);
    if (val > 0) data[date] = val;
  }
  return data;
}

// ── Streak calculation ──
function _renderStreaks() {
  const { current, best, activeDays } = _calcStreaks(calMode);
  document.getElementById('cal-streak-cur').textContent  = current;
  document.getElementById('cal-streak-best').textContent = best;
  document.getElementById('cal-active-days').textContent = activeDays;
}

function _calcStreaks(mode) {
  const store = App.S.jap[mode] || {};
  const today = TODAY();

  // Collect all active dates sorted descending
  const activeDates = Object.entries(store)
    .filter(([, rec]) => (mode === 'names28' ? rec.cycles : rec.count) > 0)
    .map(([date]) => date)
    .sort()
    .reverse();

  const activeDays = activeDates.length;

  if (activeDays === 0) return { current: 0, best: 0, activeDays: 0 };

  // Current streak — from today backwards
  let current = 0;
  let cursor  = today;
  for (const date of activeDates) {
    if (date === cursor) {
      current++;
      cursor = _prevDay(cursor);
    } else if (date < cursor) {
      break;
    }
  }
  // If today has no jap, check if yesterday started a streak
  if (current === 0) {
    const yesterday = _prevDay(today);
    cursor = yesterday;
    for (const date of activeDates) {
      if (date === cursor) {
        current++;
        cursor = _prevDay(cursor);
      } else if (date < cursor) {
        break;
      }
    }
  }

  // Best streak — scan ascending
  const asc    = [...activeDates].reverse();
  let best     = 0;
  let run      = 1;
  for (let i = 1; i < asc.length; i++) {
    if (asc[i] === _nextDay(asc[i - 1])) {
      run++;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  if (asc.length > 0 && best === 0) best = 1;
  best = Math.max(best, current);

  return { current, best, activeDays };
}

function _prevDay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}
function _nextDay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}
function _dateStr(y, m, d) {
  return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}

// ═══════════════════════════════════════════════
// DAY DETAIL SHEET
// ═══════════════════════════════════════════════
function openDaySheet(dateStr) {
  _sheetDate = dateStr;

  // Format display date
  const d = new Date(dateStr + 'T00:00:00');
  document.getElementById('sheet-date-title').textContent =
    d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Build body
  const body   = document.getElementById('sheet-body');
  const script = App.S.settings.script;
  const isHi   = script === 'hindi';

  const modeLabels = {
    radha:   isHi ? 'राधा नाम'               : 'রাধা নাম',
    rv:      isHi ? 'राधावल्लभ श्री हरिवंश'   : 'রাধাবল্লভ শ্রী হরিবংশ',
    names28: isHi ? 'अष्टाविंशति नाम'         : 'অষ্টাবিংশতি নাম',
  };

  let totalSecs = 0;
  let html = '';

  for (const mode of ['radha', 'rv', 'names28']) {
    const rec = App.S.jap[mode]?.[dateStr];
    const cnt = rec
      ? (mode === 'names28' ? (rec.cycles || 0) : (rec.count || 0))
      : 0;
    const secs = rec ? (rec.timeSecs || 0) : 0;
    totalSecs += secs;

    const unit  = mode === 'names28' ? 'cycles' : 'jap';
    const malaStr = mode !== 'names28' && cnt > 0
      ? ` · ${Math.floor(cnt / (App.S.settings.malaSize[mode] || 108))} malas`
      : '';

    html += `
      <div class="sheet-mode-row">
        <div class="sheet-mode-label">${modeLabels[mode]}</div>
        <div class="sheet-mode-vals">
          <div class="sheet-mode-count">${cnt.toLocaleString('en-IN')} ${unit}${malaStr}</div>
          <div class="sheet-mode-time">${secsToHMS(secs)}</div>
        </div>
      </div>`;
  }

  html += `
    <div class="sheet-total-row">
      <div class="sheet-total-label">Total Jap Time</div>
      <div class="sheet-total-time">${secsToHMS(totalSecs)}</div>
    </div>`;

  body.innerHTML = html;

  // Open sheet
  document.getElementById('day-sheet-overlay').classList.add('open');
  document.getElementById('day-sheet').classList.add('open');
}

function closeDaySheet() {
  document.getElementById('day-sheet-overlay').classList.remove('open');
  document.getElementById('day-sheet').classList.remove('open');
}

// ═══════════════════════════════════════════════
// DAY EDITOR SHEET
// ═══════════════════════════════════════════════
function openDayEditor() {
  if (!_sheetDate) return;
  closeDaySheet();

  const dateStr = _sheetDate;
  const d = new Date(dateStr + 'T00:00:00');
  document.getElementById('editor-date-title').textContent =
    'Edit: ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const body = document.getElementById('editor-body');
  const script = App.S.settings.script;
  const isHi   = script === 'hindi';

  const modeLabels = {
    radha:   isHi ? 'राधा नाम'  : 'রাধা নাম',
    rv:      isHi ? 'राधावल्लभ' : 'রাধাবল্লভ',
    names28: isHi ? '२८ नाम (cycles)' : '২৮ নাম (cycles)',
  };

  let html = '';
  for (const mode of ['radha', 'rv', 'names28']) {
    const rec = App.S.jap[mode]?.[dateStr];
    const cnt = rec
      ? (mode === 'names28' ? (rec.cycles || 0) : (rec.count || 0))
      : 0;
    const secs = rec ? (rec.timeSecs || 0) : 0;
    const hms  = _secsToHMSInput(secs);

    html += `
      <div class="editor-field-row">
        <div class="editor-field-label">${modeLabels[mode]} count</div>
        <input class="editor-field-input" type="number" min="0"
          id="edit-count-${mode}" value="${cnt}">
      </div>
      <div class="editor-field-row">
        <div class="editor-field-label">${modeLabels[mode]} time (h:mm:ss)</div>
        <input class="editor-field-input" type="text" pattern="\\d+:\\d{2}:\\d{2}"
          id="edit-time-${mode}" value="${hms}" placeholder="0:00:00">
      </div>`;
  }

  body.innerHTML = html;
  document.getElementById('editor-reason').value = '';

  document.getElementById('editor-sheet-overlay').classList.add('open');
  document.getElementById('editor-sheet').classList.add('open');
}

function closeDayEditor() {
  document.getElementById('editor-sheet-overlay').classList.remove('open');
  document.getElementById('editor-sheet').classList.remove('open');
}

async function saveDayEdit() {
  if (!_sheetDate) return;
  const dateStr = _sheetDate;
  const reason  = document.getElementById('editor-reason').value.trim();

  for (const mode of ['radha', 'rv', 'names28']) {
    const countEl = document.getElementById('edit-count-' + mode);
    const timeEl  = document.getElementById('edit-time-'  + mode);
    if (!countEl) continue;

    const newCount = parseInt(countEl.value) || 0;
    const newSecs  = _hmsSToSecs(timeEl.value);

    // Ensure record exists
    if (!App.S.jap[mode][dateStr]) {
      if (mode === 'names28') {
        App.S.jap[mode][dateStr] = { cycles: 0, nameProgress: 0, timeSecs: 0 };
      } else {
        App.S.jap[mode][dateStr] = { count: 0, timeSecs: 0, malaLog: [] };
      }
    }

    const rec     = App.S.jap[mode][dateStr];
    const oldCount = mode === 'names28' ? (rec.cycles || 0) : (rec.count || 0);
    const oldSecs  = rec.timeSecs || 0;

    // Write audit entry if anything changed
    if (newCount !== oldCount || newSecs !== oldSecs) {
      _auditWrite(dateStr, mode, oldCount, newCount, oldSecs, newSecs, reason);
    }

    // Apply edits
    if (mode === 'names28') {
      rec.cycles  = newCount;
    } else {
      rec.count   = newCount;
    }
    rec.timeSecs = newSecs;
  }

  App.S.lastModified.jap = Date.now();
  await App.dbSet('state', App.S);
  schedulePush();

  closeDayEditor();
  calRender();
  // Refresh jap tab if on it
  if (currentTab === 'jap' && _sheetDate === TODAY()) {
    updateCountDisplay(false);
    updateProgressCards();
    updateTimerDisplay();
  }
  toast('Day updated ✓');
}

// ── Audit log write ──
function _auditWrite(date, mode, oldCount, newCount, oldSecs, newSecs, reason) {
  if (!App.S.auditLog) App.S.auditLog = [];
  App.S.auditLog.push({
    ts:       Date.now(),
    date,
    mode,
    oldCount,
    newCount,
    oldSecs,
    newSecs,
    reason:   reason || '',
  });
  // Keep last 500 entries
  if (App.S.auditLog.length > 500) {
    App.S.auditLog = App.S.auditLog.slice(-500);
  }
}

// ── Time helpers for editor ──
function _secsToHMSInput(s) {
  s = Math.max(0, Math.floor(s || 0));
  const h  = Math.floor(s / 3600);
  const m  = Math.floor((s % 3600) / 60);
  const sc = s % 60;
  return h + ':' + String(m).padStart(2, '0') + ':' + String(sc).padStart(2, '0');
}

function _hmsSToSecs(str) {
  if (!str) return 0;
  const parts = String(str).split(':').map(Number);
  if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]);
  if (parts.length === 2) return (parts[0] * 60   + parts[1]);
  return parseInt(str) || 0;
}

// ── Re-render calendar when switching to it ──
// (hooked into switchTab below)

// ═══════════════════════════════════════════════
// SESSION 7 — STOTRAMS
// Library, sloka reader, swipe nav, font size,
// read tracking, custom stotrams add/edit/delete
// ═══════════════════════════════════════════════

// ── Built-in stotram data ──────────────────────
const BUILTIN_STOTRAMS = [
  {
    id: 'radha-ashtottara',
    title: 'রাধা অষ্টোত্তর শতনাম',
    titleHi: 'राधा अष्टोत्तर शतनाम',
    lang: 'bn',
    content: `শ্রীরাধা অষ্টোত্তর শতনামস্তোত্রম্

ওঁ রাধায়ৈ নমঃ।
ওঁ রাসেশ্বর্যৈ নমঃ।

ওঁ কৃষ্ণপ্রিয়ায়ৈ নমঃ।
ওঁ কৃষ্ণায়ৈ নমঃ।

ওঁ বৃন্দাবনবিহারিণ্যৈ নমঃ।
ওঁ বৃষভানুতনয়ায়ৈ নমঃ।

ওঁ দেব্যৈ নমঃ।
ওঁ পরমানন্দরূপিণ্যৈ নমঃ।

ওঁ কৃষ্ণচেতোহরিণ্যৈ নমঃ।
ওঁ কৃষ্ণপ্রাণাধিকায়ৈ নমঃ।

ওঁ শ্রীমত্যৈ নমঃ।
ওঁ বৃন্দাবনেশ্বর্যৈ নমঃ।

ওঁ কৃষ্ণবল্লভায়ৈ নমঃ।
ওঁ রাসমণ্ডলমধ্যস্থায়ৈ নমঃ।

ওঁ মাধব্যৈ নমঃ।
ওঁ মধুরপ্রিয়ায়ৈ নমঃ।

ওঁ নিত্যায়ৈ নমঃ।
ওঁ নিত্যনূতনায়ৈ নমঃ।

ওঁ গোপিকামানসেশ্বর্যৈ নমঃ।
ওঁ প্রেমস্বরূপায়ৈ নমঃ।

ইতি শ্রীরাধা অষ্টোত্তর শতনামাবলী সম্পূর্ণা।`,
  },
  {
    id: 'radha-stuti',
    title: 'রাধা স্তুতি',
    titleHi: 'राधा स्तुति',
    lang: 'bn',
    content: `রাধা স্তুতি

তপ্তকাঞ্চনগৌরাঙ্গী রাধে বৃন্দাবনেশ্বরি।
বৃষভানুসুতে দেবি প্রণমামি হরিপ্রিয়ে॥

তোমার চরণ-পঙ্কজ সদা মোর মনে জাগে।
প্রেমভক্তি দাও মোরে, এই মিনতি লাগে॥

রাধিকে রাধিকে রাধিকে রাধে।
বৃন্দাবন-বিহারিণী মোরে কৃপা সাধে॥

হে রাধে! তোমার কৃপা বিনা কী আশা।
তোমার প্রেমেই কৃষ্ণ-প্রাপ্তির ভরসা॥`,
  },
  {
    id: 'radha-vallabh-stuti',
    title: 'রাধাবল্লভ স্তুতি',
    titleHi: 'राधावल्लभ स्तुति',
    lang: 'bn',
    content: `রাধাবল্লভ স্তুতি

রাধাবল্লভ শ্রীহরিবংশ তোমায় প্রণাম।
ব্রজরাজকুমার তুমি, নিখিলের ধাম॥

তোমার চরণ-সেবায় জীবন যাপন হোক।
প্রেমভক্তি দাও প্রভু, এই মোর বাসনা হোক॥

হিতপ্রেমানন্দের দল তোমার সেবায় নিরত।
আমিও সেই দলে পাই ঠাঁই, এই প্রার্থনা অবিরত॥

রাধাবল্লভ লালা কুঞ্জবিহারী।
তোমার প্রেমরস পিয়াও মোরে, হে বনমালী॥`,
  },
  {
    id: 'hit-chaurasi',
    title: 'হিত চৌরাশী',
    titleHi: 'हित चौरासी',
    lang: 'bn',
    content: `হিত চৌরাশী — শ্রীহিত হরিবংশ মহাপ্রভু

(১)
রাধিকে তুমি অতি সুন্দরী।
ব্রজবনে বিহরো সখীসঙ্গে মিলি॥

রূপরাশি ঢালিছ চারিদিকে।
কৃষ্ণমনোহর লাগি সদা ব্যাকুল থাকে॥

(২)
শ্যামাশ্যামের যুগল-বিহার।
কুঞ্জবনে নিত্য নব প্রেম-সঞ্চার॥

রাধাবল্লভ হরিবংশের দান।
প্রেমভক্তি পথে করো নিজ উদ্ধার॥

(৩)
প্রেমরস-সাগরে ডুবে থাকো।
রাধারানীর চরণে মন রাখো॥

হিত হরিবংশ কহেন বারবার।
রাধানামে হবে ভবপার॥`,
  },
  {
    id: 'yugal-stuti',
    title: 'যুগল স্তুতি',
    titleHi: 'युगल स्तुति',
    lang: 'bn',
    content: `যুগল স্তুতি

রাধাকৃষ্ণ যুগল চরণে প্রণতি।
জীবনের প্রতিটি মুহূর্তে দাও গতি॥

রাধে কৃষ্ণ রাধে কৃষ্ণ রাধে রাধে কৃষ্ণ।
এই নামই মোর প্রাণের আশ্রয়, এই নামেই মুক্তি॥

বৃন্দাবনে যুগলকিশোর বিরাজেন নিত্য।
সেই লীলা-ধামে স্থান দাও মোরে, এই মোর চিত্ত॥

রাধাবল্লভ শ্রীহরিবংশের কৃপায়।
যুগলচরণ সেবা পাই যেন সদায়॥`,
  },
  {
    id: 'radha-naam-mahima',
    title: 'রাধানাম মহিমা',
    titleHi: 'राधानाम महिमा',
    lang: 'bn',
    content: `রাধানাম মহিমা

রাধানামের মহিমা অপার।
এই নামে হয় সকল দুঃখের নিবার॥

রাধা রাধা বলো মন, রাধা রাধা বলো।
রাধানামের সুধারসে হৃদয় ভরো॥

হরিনামের চেয়েও উচ্চে রাধার নাম।
রাধানামে কৃষ্ণ পাওয়া যায় অবিরাম॥

শ্রীহিত হরিবংশ প্রভু বলেন সার।
রাধানামই পার করে ভবের পার॥`,
  },
  {
    id: 'asht-sakhis',
    title: 'অষ্টসখী বন্দনা',
    titleHi: 'अष्टसखी वन्दना',
    lang: 'bn',
    content: `অষ্টসখী বন্দনা

ললিতা বিশাখা চম্পকলতা।
চিত্রা ইন্দুলেখা সুদেবী তুঙ্গবিদ্যা॥

রঙ্গদেবী এই আট সখী রাধার প্রিয়।
তাঁদের চরণে প্রণাম জানাই নিয়।॥

অষ্টসখীর সেবায় রাধারানী প্রসন্ন।
তাঁদের কৃপায় মিলে নিত্যলীলায় আসন॥

হে সখীগণ! কৃপা করো মোর প্রতি।
রাধাকুণ্ডের তীরে দাও প্রেমভক্তি॥`,
  },
  {
    id: 'vrindavan-mahima',
    title: 'বৃন্দাবন মহিমা',
    titleHi: 'वृन्दावन महिमा',
    lang: 'bn',
    content: `বৃন্দাবন মহিমা

বৃন্দাবন ধাম অতি পুণ্যময়।
এখানে প্রতিটি ধূলিকণা পূজনীয়॥

যমুনার জলে রাধাকৃষ্ণ স্নান করেন।
বংশীবটের তলে যুগল বিহার করেন॥

গোবর্ধন পর্বত ইন্দ্রের গর্ব খণ্ডন করে।
রাধাকুণ্ড শ্যামকুণ্ড প্রেমতীর্থ ধরে॥

নিধুবন সেবাকুঞ্জ নিত্যলীলার স্থান।
এই ধামে প্রবেশ করা পরম কল্যাণ॥`,
  },
];

// ── Stotram State ──────────────────────────────
let _stotramView = 'library';   // 'library' | 'reader'
let _stotramFilter = 'all';     // 'all' | 'fav' | 'custom'
let _activeStotram = null;      // full stotram object currently open
let _activeSlokas  = [];        // array of sloka strings
let _activeSlokaIdx = 0;        // 0-based
let _stotramInited = false;

// ── Init (called on tab switch) ────────────────
function stotramInit() {
  if (!App.S.stotrams) {
    App.S.stotrams = { custom: [], readLog: {}, favourites: [], fontSize: 18 };
  }
  if (!App.S.stotrams.custom)     App.S.stotrams.custom     = [];
  if (!App.S.stotrams.readLog)    App.S.stotrams.readLog    = {};
  if (!App.S.stotrams.favourites) App.S.stotrams.favourites = [];
  if (!App.S.stotrams.fontSize)   App.S.stotrams.fontSize   = 18;
  stotramRenderLibrary();
}

// ── All stotrams (builtin + custom) ────────────
function _allStotrams() {
  const script = App.S.settings?.script || 'bengali';
  const customs = (App.S.stotrams.custom || []).map(c => ({ ...c, isCustom: true }));
  return [...BUILTIN_STOTRAMS, ...customs];
}

// ── Render library ─────────────────────────────
function stotramRenderLibrary() {
  _stotramView = 'library';
  const container = document.getElementById('tab-stotram');

  const all  = _allStotrams();
  const favs = App.S.stotrams.favourites || [];
  const script = App.S.settings?.script || 'bengali';

  let items = all;
  if (_stotramFilter === 'fav')    items = all.filter(s => favs.includes(s.id));
  if (_stotramFilter === 'custom') items = all.filter(s => s.isCustom);

  container.innerHTML = `
    <div class="stotram-library">
      <!-- Header row -->
      <div class="stotram-lib-header">
        <h2 class="stotram-lib-title">স্তোত্রাম</h2>
        <button class="stotram-add-btn" onclick="stotramOpenAddModal()">+ যোগ করুন</button>
      </div>

      <!-- Filter pills -->
      <div class="stotram-filter-row">
        <button class="stotram-filter-pill ${_stotramFilter === 'all'    ? 'active' : ''}" onclick="stotramSetFilter('all')">সব</button>
        <button class="stotram-filter-pill ${_stotramFilter === 'fav'    ? 'active' : ''}" onclick="stotramSetFilter('fav')">★ প্রিয়</button>
        <button class="stotram-filter-pill ${_stotramFilter === 'custom' ? 'active' : ''}" onclick="stotramSetFilter('custom')">কাস্টম</button>
      </div>

      <!-- Stotram cards -->
      <div class="stotram-card-list">
        ${items.length === 0
          ? `<div class="stotram-empty">কোনো স্তোত্রাম পাওয়া যায়নি</div>`
          : items.map(s => _stotramCard(s, favs, script)).join('')}
      </div>
    </div>
  `;
}

function _stotramCard(s, favs, script) {
  const isFav    = favs.includes(s.id);
  const readDays = (App.S.stotrams.readLog[s.id] || []).length;
  const today    = TODAY();
  const readToday = (App.S.stotrams.readLog[s.id] || []).includes(today);
  const title    = (script === 'hindi' && s.titleHi) ? s.titleHi : s.title;
  return `
    <div class="stotram-card ${readToday ? 'read-today' : ''}" onclick="stotramOpen('${s.id}')">
      <div class="stotram-card-left">
        <div class="stotram-card-title">${title}</div>
        <div class="stotram-card-meta">
          ${s.isCustom ? '<span class="stotram-tag custom-tag">কাস্টম</span>' : ''}
          ${readToday  ? '<span class="stotram-tag read-tag">✓ আজ পড়া</span>' : ''}
          ${readDays > 0 ? `<span class="stotram-tag days-tag">${readDays} বার</span>` : ''}
        </div>
      </div>
      <div class="stotram-card-right">
        <button class="stotram-fav-btn ${isFav ? 'active' : ''}" onclick="event.stopPropagation(); stotramToggleFav('${s.id}')">${isFav ? '★' : '☆'}</button>
        ${s.isCustom ? `<button class="stotram-del-btn" onclick="event.stopPropagation(); stotramDeleteCustom('${s.id}')">✕</button>` : ''}
      </div>
    </div>
  `;
}

// ── Filter ─────────────────────────────────────
function stotramSetFilter(f) {
  _stotramFilter = f;
  stotramRenderLibrary();
}

// ── Toggle favourite ───────────────────────────
function stotramToggleFav(id) {
  const favs = App.S.stotrams.favourites;
  const idx  = favs.indexOf(id);
  if (idx >= 0) favs.splice(idx, 1);
  else          favs.push(id);
  App.save();
  stotramRenderLibrary();
}

// ── Open stotram reader ────────────────────────
function stotramOpen(id) {
  const all = _allStotrams();
  const s   = all.find(x => x.id === id);
  if (!s) return;

  _activeStotram  = s;
  // Split by blank lines
  _activeSlokas   = s.content.split(/\n\n+/).map(sl => sl.trim()).filter(Boolean);
  _activeSlokaIdx = 0;
  _stotramView    = 'reader';
  stotramRenderReader();
}

// ── Render reader ──────────────────────────────
function stotramRenderReader() {
  const container = document.getElementById('tab-stotram');
  const s         = _activeStotram;
  const total     = _activeSlokas.length;
  const idx       = _activeSlokaIdx;
  const sloka     = _activeSlokas[idx];
  const fs        = App.S.stotrams.fontSize || 18;
  const isLast    = idx === total - 1;
  const script    = App.S.settings?.script || 'bengali';
  const title     = (script === 'hindi' && s.titleHi) ? s.titleHi : s.title;
  const pct       = Math.round(((idx + 1) / total) * 100);
  const readToday = (App.S.stotrams.readLog[s.id] || []).includes(TODAY());

  container.innerHTML = `
    <div class="stotram-reader" id="stotram-reader-wrap">
      <!-- Topbar -->
      <div class="reader-topbar">
        <button class="reader-back-btn" onclick="stotramRenderLibrary()">← পিছে</button>
        <div class="reader-title">${title}</div>
        <div class="reader-font-controls">
          <button class="reader-font-btn" onclick="stotramFontSize(-1)">A−</button>
          <button class="reader-font-btn" onclick="stotramFontSize(+1)">A+</button>
        </div>
      </div>

      <!-- Sloka display -->
      <div class="reader-sloka-wrap" id="reader-sloka-wrap"
           ontouchstart="stotramTouchStart(event)"
           ontouchend="stotramTouchEnd(event)">
        <div class="reader-sloka-text" id="reader-sloka-text"
             style="font-size:${fs}px">${sloka.replace(/\n/g, '<br>')}</div>
      </div>

      <!-- Nav arrows -->
      <div class="reader-nav-row">
        <button class="reader-nav-btn prev-btn" onclick="stotramPrev()" ${idx === 0 ? 'disabled' : ''}>‹</button>
        <div class="reader-position">${idx + 1} / ${total}</div>
        <button class="reader-nav-btn next-btn" onclick="stotramNext()" ${isLast ? 'style="display:none"' : ''}>&gt;</button>
        ${isLast ? `<button class="reader-complete-btn ${readToday ? 'read' : ''}" onclick="stotramComplete()">${readToday ? '✓ পড়া হয়েছে' : 'সম্পূর্ণ 🙏'}</button>` : ''}
      </div>

      <!-- Progress bar -->
      <div class="reader-progress-bar">
        <div class="reader-progress-fill" style="width:${pct}%"></div>
      </div>
    </div>
  `;

  // Attach left/right tap zones
  const wrap = document.getElementById('reader-sloka-wrap');
  if (wrap) {
    wrap.addEventListener('click', (e) => {
      const rect = wrap.getBoundingClientRect();
      const x    = e.clientX - rect.left;
      if (x < rect.width * 0.35 && idx > 0)         stotramPrev();
      else if (x > rect.width * 0.65 && !isLast)    stotramNext();
    });
  }
}

// ── Touch swipe support ────────────────────────
let _touchStartX = 0;
function stotramTouchStart(e) { _touchStartX = e.touches[0].clientX; }
function stotramTouchEnd(e) {
  const dx = e.changedTouches[0].clientX - _touchStartX;
  if (Math.abs(dx) < 40) return;
  if (dx < 0) stotramNext(); // swipe left = next
  else        stotramPrev(); // swipe right = prev
}

// ── Nav ───────────────────────────────────────
function stotramPrev() {
  if (_activeSlokaIdx > 0) {
    _activeSlokaIdx--;
    stotramRenderReader();
  }
}
function stotramNext() {
  if (_activeSlokaIdx < _activeSlokas.length - 1) {
    _activeSlokaIdx++;
    stotramRenderReader();
  }
}

// ── Complete ───────────────────────────────────
function stotramComplete() {
  const id  = _activeStotram.id;
  const td  = TODAY();
  if (!App.S.stotrams.readLog[id]) App.S.stotrams.readLog[id] = [];
  if (!App.S.stotrams.readLog[id].includes(td)) {
    App.S.stotrams.readLog[id].push(td);
    App.save();
    toast('স্তোত্রাম পাঠ সম্পূর্ণ 🙏');
  }
  // Re-render to show read state
  stotramRenderReader();
}

// ── Font size ──────────────────────────────────
function stotramFontSize(delta) {
  const cur = App.S.stotrams.fontSize || 18;
  App.S.stotrams.fontSize = Math.min(32, Math.max(12, cur + delta));
  App.save();
  const el = document.getElementById('reader-sloka-text');
  if (el) el.style.fontSize = App.S.stotrams.fontSize + 'px';
}

// ── Delete custom stotram ──────────────────────
function stotramDeleteCustom(id) {
  if (!confirm('এই স্তোত্রামটি মুছে ফেলবেন?')) return;
  App.S.stotrams.custom = App.S.stotrams.custom.filter(s => s.id !== id);
  // Clean up readLog and favs too
  delete App.S.stotrams.readLog[id];
  const fi = App.S.stotrams.favourites.indexOf(id);
  if (fi >= 0) App.S.stotrams.favourites.splice(fi, 1);
  App.save();
  stotramRenderLibrary();
  toast('স্তোত্রাম মুছে ফেলা হয়েছে');
}

// ── Add custom stotram modal ───────────────────
function stotramOpenAddModal(editId) {
  const existing = editId ? App.S.stotrams.custom.find(s => s.id === editId) : null;
  const overlay  = document.createElement('div');
  overlay.className = 'sheet-overlay active';
  overlay.id        = 'stotram-modal-overlay';
  overlay.onclick   = () => stotramCloseModal();

  const modal = document.createElement('div');
  modal.className = 'bottom-sheet editor-sheet stotram-add-modal open';
  modal.id        = 'stotram-add-modal';
  modal.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <div class="sheet-title">${existing ? 'স্তোত্রাম সম্পাদনা' : 'নতুন স্তোত্রাম যোগ করুন'}</div>
      <button class="sheet-close-btn" onclick="stotramCloseModal()">✕</button>
    </div>
    <div class="sheet-body stotram-modal-body">
      <div class="stotram-form-row">
        <label class="editor-label">শিরোনাম (বাংলা)</label>
        <input type="text" class="editor-reason-input" id="sm-title" placeholder="যেমন: দুর্গা স্তুতি" value="${existing?.title || ''}">
      </div>
      <div class="stotram-form-row">
        <label class="editor-label">শিরোনাম (হিন্দি) — ঐচ্ছিক</label>
        <input type="text" class="editor-reason-input" id="sm-titlehi" placeholder="जैसे: दुर्गा स्तुति" value="${existing?.titleHi || ''}">
      </div>
      <div class="stotram-form-row">
        <label class="editor-label">স্তোত্রাম পাঠ (শ্লোক আলাদা করতে ফাঁকা লাইন দিন)</label>
        <textarea class="stotram-modal-textarea" id="sm-content" rows="12" placeholder="প্রথম শ্লোক এখানে লিখুন...\n\nদ্বিতীয় শ্লোক এখানে লিখুন...">${existing?.content || ''}</textarea>
      </div>
    </div>
    <div class="editor-actions">
      <button class="editor-save-btn" onclick="stotramSaveCustom('${editId || ''}')">সংরক্ষণ করুন</button>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
  setTimeout(() => modal.classList.add('open'), 10);
}

function stotramCloseModal() {
  const o = document.getElementById('stotram-modal-overlay');
  const m = document.getElementById('stotram-add-modal');
  if (o) o.remove();
  if (m) m.remove();
}

function stotramSaveCustom(editId) {
  const title   = document.getElementById('sm-title').value.trim();
  const titleHi = document.getElementById('sm-titlehi').value.trim();
  const content = document.getElementById('sm-content').value.trim();

  if (!title)   { toast('শিরোনাম দিন'); return; }
  if (!content) { toast('স্তোত্রাম পাঠ দিন'); return; }

  if (editId) {
    const idx = App.S.stotrams.custom.findIndex(s => s.id === editId);
    if (idx >= 0) {
      App.S.stotrams.custom[idx] = { ...App.S.stotrams.custom[idx], title, titleHi, content };
    }
  } else {
    const id = 'custom_' + Date.now();
    App.S.stotrams.custom.push({ id, title, titleHi, lang: 'bn', content, addedAt: Date.now(), isCustom: true });
  }

  App.save();
  stotramCloseModal();
  stotramRenderLibrary();
  toast(editId ? 'স্তোত্রাম আপডেট হয়েছে' : 'স্তোত্রাম যোগ হয়েছে 🙏');
}

// ══ END SESSION 7 — STOTRAMS ══

// ═══════════════════════════════════════════════
// SESSION 8 — SANKALPA
// ═══════════════════════════════════════════════

// ── Sub-tab switching ──────────────────────────
let _currentSadhanaTab = 'sankalpa';

function sadhanaSwitchTab(tab) {
  _currentSadhanaTab = tab;
  document.querySelectorAll('.sadhana-stab').forEach(b =>
    b.classList.toggle('active', b.dataset.stab === tab));
  document.querySelectorAll('.sadhana-panel').forEach(p =>
    p.classList.toggle('active', p.id === 'sadhana-panel-' + tab));
  if (tab === 'sankalpa') sankalpaNInit();
}

// ── Ensure state shape ─────────────────────────
function _ensureSankalpaState() {
  if (!App.S.sankalpas) App.S.sankalpas = { active: null, queue: [], archived: [] };
  if (!App.S.sankalpas.queue)    App.S.sankalpas.queue    = [];
  if (!App.S.sankalpas.archived) App.S.sankalpas.archived = [];
}

// ── Init (called on tab switch) ────────────────
function sankalpaNInit() {
  _ensureSankalpaState();
  sankalpaRender();
}

// ── Main render dispatcher ─────────────────────
function sankalpaRender() {
  _ensureSankalpaState();
  const panel = document.getElementById('sadhana-panel-sankalpa');
  if (!panel) return;
  const sk = App.S.sankalpas;

  panel.innerHTML = `
    <div class="sankalpa-wrap">

      <!-- Active sankalpa -->
      <div class="sankalpa-section-title">সক্রিয় সংকল্প</div>
      ${sk.active ? _renderActive(sk.active) : _renderNoActive()}

      <!-- Queue -->
      <div class="sankalpa-section-title" style="margin-top:20px">
        পরবর্তী সংকল্প
        <span class="sankalpa-queue-count">${sk.queue.length}</span>
      </div>
      ${sk.queue.length === 0
        ? `<div class="sankalpa-empty-small">কোনো সংকল্প নেই</div>`
        : `<div class="sankalpa-queue-list" id="sankalpa-queue-list">
             ${sk.queue.map((s, i) => _renderQueueItem(s, i)).join('')}
           </div>`}
      <button class="sankalpa-create-btn" onclick="sankalpaOpenCreate()">+ নতুন সংকল্প</button>

      <!-- Archive toggle -->
      ${sk.archived.length > 0 ? `
        <div class="sankalpa-archive-toggle" onclick="sankalpaToggleArchive()">
          <span id="archive-toggle-label">📁 সম্পূর্ণ সংকল্প দেখুন (${sk.archived.length})</span>
        </div>
        <div class="sankalpa-archive-list" id="sankalpa-archive-list" style="display:none">
          ${sk.archived.slice().reverse().map(s => _renderArchiveItem(s)).join('')}
        </div>
      ` : ''}

    </div>
  `;

  _initQueueDrag();
}

// ── Render active sankalpa card ────────────────
function _renderActive(s) {
  const done    = s.cyclesDone || 0;
  const target  = s.targetCycles || 1;
  const pct     = Math.min(100, Math.round((done / target) * 100));
  const pace    = _estimatePace(s);
  const started = _formatDate(s.startDate);

  return `
    <div class="sankalpa-active-card">
      <div class="sankalpa-active-header">
        <div class="sankalpa-wish-private">🔒 ইচ্ছা গোপনীয়</div>
        <div class="sankalpa-active-actions">
          <button class="sk-icon-btn" onclick="sankalpaOpenEdit('${s.id}')" title="সম্পাদনা">✏️</button>
          <button class="sk-icon-btn danger" onclick="sankalpaCancelActive()" title="বাতিল">✕</button>
        </div>
      </div>

      <div class="sankalpa-progress-row">
        <div class="sankalpa-count-big">${_fmtNum(done)}</div>
        <div class="sankalpa-count-sep">/</div>
        <div class="sankalpa-count-target">${_fmtNum(target)}</div>
        <div class="sankalpa-pct-badge">${pct}%</div>
      </div>

      <div class="sankalpa-bar-track">
        <div class="sankalpa-bar-fill" style="width:${pct}%"></div>
      </div>

      <div class="sankalpa-meta-row">
        <span class="sankalpa-meta">শুরু: ${started}</span>
        ${pace ? `<span class="sankalpa-meta">সম্পূর্ণ: ~${pace}</span>` : ''}
      </div>

      <!-- Add / Deduct cycles -->
      <div class="sankalpa-adj-row">
        <button class="sankalpa-adj-btn minus" onclick="sankalpaAdjModal('deduct')">− সাইকেল বাদ দিন</button>
        <button class="sankalpa-adj-btn plus"  onclick="sankalpaAdjModal('add')">+ সাইকেল যোগ করুন</button>
      </div>

      <!-- Recent log -->
      ${s.log && s.log.length > 0 ? `
        <div class="sankalpa-log-title">সাম্প্রতিক এন্ট্রি</div>
        <div class="sankalpa-log-list">
          ${s.log.slice(-5).reverse().map(e => `
            <div class="sankalpa-log-row">
              <span class="log-delta ${e.delta >= 0 ? 'pos' : 'neg'}">${e.delta >= 0 ? '+' : ''}${e.delta}</span>
              <span class="log-reason">${e.reason || '—'}</span>
              <span class="log-date">${_formatDate(e.date)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${pct >= 100 ? `
        <button class="sankalpa-complete-btn" onclick="sankalpaMarkComplete()">✓ সংকল্প পূর্ণ হয়েছে 🙏</button>
      ` : ''}
    </div>
  `;
}

function _renderNoActive() {
  const hasQueue = App.S.sankalpas.queue.length > 0;
  return `
    <div class="sankalpa-no-active">
      <div class="sankalpa-no-active-icon">🙏</div>
      <div class="sankalpa-no-active-text">কোনো সক্রিয় সংকল্প নেই</div>
      ${hasQueue
        ? `<button class="sankalpa-activate-btn" onclick="sankalpaActivateNext()">পরবর্তী সংকল্প শুরু করুন</button>`
        : `<button class="sankalpa-create-btn" onclick="sankalpaOpenCreate()">+ প্রথম সংকল্প তৈরি করুন</button>`}
    </div>
  `;
}

// ── Queue item ─────────────────────────────────
function _renderQueueItem(s, i) {
  return `
    <div class="sankalpa-queue-item" data-idx="${i}" draggable="true">
      <span class="queue-drag-handle">⠿</span>
      <div class="queue-item-info">
        <div class="queue-item-title">সংকল্প ${i + 1}</div>
        <div class="queue-item-meta">${_fmtNum(s.targetCycles)} সাইকেল · ${_formatDate(s.startDate)}</div>
      </div>
      <div class="queue-item-actions">
        <button class="sk-icon-btn" onclick="sankalpaOpenEdit('${s.id}')">✏️</button>
        <button class="sk-icon-btn danger" onclick="sankalpaRemoveQueue('${s.id}')">✕</button>
      </div>
    </div>
  `;
}

// ── Archive item ───────────────────────────────
function _renderArchiveItem(s) {
  const done   = s.cyclesDone || 0;
  const target = s.targetCycles || 1;
  const pct    = Math.min(100, Math.round((done / target) * 100));
  const status = s.completedAt ? '✓ পূর্ণ' : '✕ বাতিল';
  const date   = _formatDate(s.completedAt || s.cancelledAt || s.startDate);
  return `
    <div class="sankalpa-archive-item">
      <div class="archive-status ${s.completedAt ? 'complete' : 'cancelled'}">${status}</div>
      <div class="archive-meta">${_fmtNum(done)} / ${_fmtNum(target)} সাইকেল · ${pct}% · ${date}</div>
    </div>
  `;
}

// ── Archive toggle ─────────────────────────────
function sankalpaToggleArchive() {
  const list  = document.getElementById('sankalpa-archive-list');
  const label = document.getElementById('archive-toggle-label');
  if (!list) return;
  const open = list.style.display !== 'none';
  list.style.display  = open ? 'none' : 'block';
  const n = App.S.sankalpas.archived.length;
  label.textContent = open
    ? `📁 সম্পূর্ণ সংকল্প দেখুন (${n})`
    : `📁 লুকান`;
}

// ── Create / Edit modal ────────────────────────
function sankalpaOpenCreate() {
  _sankalpaOpenModal(null);
}
function sankalpaOpenEdit(id) {
  const sk = App.S.sankalpas;
  const s  = (sk.active?.id === id) ? sk.active : sk.queue.find(x => x.id === id);
  _sankalpaOpenModal(s || null);
}

function _sankalpaOpenModal(existing) {
  const overlay = document.createElement('div');
  overlay.className = 'sheet-overlay active';
  overlay.id        = 'sk-modal-overlay';
  overlay.onclick   = () => _sankalpaCloseModal();

  const modal = document.createElement('div');
  modal.className = 'bottom-sheet editor-sheet sk-modal open';
  modal.id        = 'sk-modal';
  modal.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <div class="sheet-title">${existing ? 'সংকল্প সম্পাদনা' : 'নতুন সংকল্প'}</div>
      <button class="sheet-close-btn" onclick="_sankalpaCloseModal()">✕</button>
    </div>
    <div class="sheet-body sk-modal-body">
      <div class="sk-form-row">
        <label class="editor-label">ইচ্ছা / মনোকামনা <span class="sk-private-note">(গোপনীয় — কোথাও পাঠানো হয় না)</span></label>
        <textarea class="sk-modal-textarea" id="sk-wish" rows="3" placeholder="আপনার হৃদয়ের ইচ্ছা লিখুন… এটি শুধু আপনার জন্য।">${existing?.wish || ''}</textarea>
      </div>
      <div class="sk-form-row">
        <label class="editor-label">লক্ষ্য সাইকেল সংখ্যা</label>
        <input type="number" class="editor-reason-input" id="sk-target" min="1" placeholder="যেমন: 108000" value="${existing?.targetCycles || ''}">
      </div>
      <div class="sk-form-row">
        <label class="editor-label">শুরুর তারিখ</label>
        <input type="date" class="editor-reason-input" id="sk-startdate" value="${existing?.startDate || TODAY()}">
      </div>
    </div>
    <div class="editor-actions">
      <button class="editor-save-btn" onclick="_sankalpaModalSave('${existing?.id || ''}')">সংরক্ষণ করুন</button>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
}

function _sankalpaCloseModal() {
  document.getElementById('sk-modal-overlay')?.remove();
  document.getElementById('sk-modal')?.remove();
}

function _sankalpaModalSave(editId) {
  const wish    = document.getElementById('sk-wish').value.trim();
  const target  = parseInt(document.getElementById('sk-target').value) || 0;
  const startDate = document.getElementById('sk-startdate').value || TODAY();

  if (!wish)        { toast('ইচ্ছা লিখুন'); return; }
  if (target < 1)   { toast('লক্ষ্য সাইকেল দিন'); return; }

  _ensureSankalpaState();
  const sk = App.S.sankalpas;

  if (editId) {
    // Update existing (active or queue)
    if (sk.active?.id === editId) {
      sk.active.wish        = wish;
      sk.active.targetCycles = target;
      sk.active.startDate   = startDate;
    } else {
      const q = sk.queue.find(x => x.id === editId);
      if (q) { q.wish = wish; q.targetCycles = target; q.startDate = startDate; }
    }
  } else {
    const newSk = {
      id:           'sk_' + Date.now(),
      wish,
      targetCycles: target,
      startDate,
      cyclesDone:   0,
      log:          [],
      createdAt:    Date.now(),
    };
    // If no active, make it active; else add to queue
    if (!sk.active) {
      sk.active = newSk;
    } else {
      sk.queue.push(newSk);
    }
  }

  App.S.lastModified.sankalpas = Date.now();
  App.save();
  _sankalpaCloseModal();
  sankalpaRender();
  toast(editId ? 'সংকল্প আপডেট হয়েছে' : 'সংকল্প তৈরি হয়েছে 🙏');
}

// ── Add / Deduct cycles modal ──────────────────
function sankalpaAdjModal(type) {
  const overlay = document.createElement('div');
  overlay.className = 'sheet-overlay active';
  overlay.id        = 'sk-adj-overlay';
  overlay.onclick   = () => _sankalpaCloseAdj();

  const modal = document.createElement('div');
  modal.className = 'bottom-sheet editor-sheet sk-modal open';
  modal.id        = 'sk-adj-modal';
  modal.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-header">
      <div class="sheet-title">${type === 'add' ? '+ সাইকেল যোগ করুন' : '− সাইকেল বাদ দিন'}</div>
      <button class="sheet-close-btn" onclick="_sankalpaCloseAdj()">✕</button>
    </div>
    <div class="sheet-body sk-modal-body">
      <div class="sk-form-row">
        <label class="editor-label">সাইকেল সংখ্যা</label>
        <input type="number" class="editor-reason-input" id="sk-adj-count" min="1" placeholder="সংখ্যা দিন" autofocus>
      </div>
      <div class="sk-form-row">
        <label class="editor-label">কারণ / নোট</label>
        <input type="text" class="editor-reason-input" id="sk-adj-reason" placeholder="যেমন: আজকের জপ যোগ করলাম">
      </div>
    </div>
    <div class="editor-actions">
      <button class="editor-save-btn" onclick="_sankalpaApplyAdj('${type}')">প্রয়োগ করুন</button>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(modal);
}

function _sankalpaCloseAdj() {
  document.getElementById('sk-adj-overlay')?.remove();
  document.getElementById('sk-adj-modal')?.remove();
}

function _sankalpaApplyAdj(type) {
  const n      = parseInt(document.getElementById('sk-adj-count').value) || 0;
  const reason = document.getElementById('sk-adj-reason').value.trim();
  if (n < 1) { toast('সংখ্যা দিন'); return; }

  _ensureSankalpaState();
  const sk = App.S.sankalpas;
  if (!sk.active) { toast('কোনো সক্রিয় সংকল্প নেই'); return; }

  const delta = type === 'add' ? n : -n;
  sk.active.cyclesDone = Math.max(0, (sk.active.cyclesDone || 0) + delta);
  if (!sk.active.log) sk.active.log = [];
  sk.active.log.push({ delta, reason, date: TODAY(), ts: Date.now() });

  App.S.lastModified.sankalpas = Date.now();
  App.save();
  _sankalpaCloseAdj();
  sankalpaRender();
  toast(type === 'add' ? `+${n} সাইকেল যোগ হয়েছে` : `−${n} সাইকেল বাদ গেছে`);
}

// ── Mark complete ──────────────────────────────
function sankalpaMarkComplete() {
  if (!confirm('সংকল্প পূর্ণ হিসেবে চিহ্নিত করবেন? 🙏')) return;
  _ensureSankalpaState();
  const sk = App.S.sankalpas;
  if (!sk.active) return;

  sk.active.completedAt = TODAY();
  sk.archived.push({ ...sk.active });
  sk.active = sk.queue.shift() || null;   // promote next from queue

  App.S.lastModified.sankalpas = Date.now();
  App.save();
  sankalpaRender();
  toast('🙏 সংকল্প পূর্ণ হয়েছে! পরবর্তী শুরু হয়েছে।');
}

// ── Cancel active ──────────────────────────────
function sankalpaCancelActive() {
  if (!confirm('সক্রিয় সংকল্প বাতিল করবেন? অগ্রগতি সংরক্ষিত থাকবে।')) return;
  _ensureSankalpaState();
  const sk = App.S.sankalpas;
  if (!sk.active) return;

  sk.active.cancelledAt = TODAY();
  sk.archived.push({ ...sk.active });
  sk.active = sk.queue.shift() || null;

  App.S.lastModified.sankalpas = Date.now();
  App.save();
  sankalpaRender();
  toast('সংকল্প বাতিল হয়েছে');
}

// ── Activate next from queue ───────────────────
function sankalpaActivateNext() {
  _ensureSankalpaState();
  const sk = App.S.sankalpas;
  if (sk.active || sk.queue.length === 0) return;
  sk.active = sk.queue.shift();
  App.S.lastModified.sankalpas = Date.now();
  App.save();
  sankalpaRender();
  toast('সংকল্প শুরু হয়েছে 🙏');
}

// ── Remove from queue ──────────────────────────
function sankalpaRemoveQueue(id) {
  if (!confirm('এই সংকল্পটি মুছে ফেলবেন?')) return;
  _ensureSankalpaState();
  App.S.sankalpas.queue = App.S.sankalpas.queue.filter(s => s.id !== id);
  App.S.lastModified.sankalpas = Date.now();
  App.save();
  sankalpaRender();
  toast('সংকল্প মুছে ফেলা হয়েছে');
}

// ── Drag-to-reorder queue ──────────────────────
function _initQueueDrag() {
  const list = document.getElementById('sankalpa-queue-list');
  if (!list) return;

  let dragSrc = null;

  list.querySelectorAll('.sankalpa-queue-item').forEach(item => {
    item.addEventListener('dragstart', (e) => {
      dragSrc = item;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      list.querySelectorAll('.sankalpa-queue-item').forEach(i => i.classList.remove('drag-over'));
    });
    item.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      list.querySelectorAll('.sankalpa-queue-item').forEach(i => i.classList.remove('drag-over'));
      item.classList.add('drag-over');
    });
    item.addEventListener('drop', (e) => {
      e.preventDefault();
      if (dragSrc === item) return;
      const fromIdx = parseInt(dragSrc.dataset.idx);
      const toIdx   = parseInt(item.dataset.idx);
      const q = App.S.sankalpas.queue;
      const [moved] = q.splice(fromIdx, 1);
      q.splice(toIdx, 0, moved);
      App.S.lastModified.sankalpas = Date.now();
      App.save();
      sankalpaRender();
    });
  });
}

// ── Helpers ────────────────────────────────────
function _estimatePace(s) {
  if (!s.log || s.log.length === 0) return null;
  const done    = s.cyclesDone || 0;
  const target  = s.targetCycles || 1;
  const remaining = target - done;
  if (remaining <= 0) return null;

  // Average daily cycles from log entries
  const start    = new Date(s.startDate).getTime();
  const now      = Date.now();
  const daysSince = Math.max(1, Math.round((now - start) / 86400000));
  const avgPerDay = done / daysSince;
  if (avgPerDay <= 0) return null;

  const daysLeft = Math.ceil(remaining / avgPerDay);
  if (daysLeft > 3650) return null;
  if (daysLeft < 30)   return `${daysLeft} দিনে`;
  if (daysLeft < 365)  return `~${Math.round(daysLeft / 30)} মাসে`;
  return `~${(daysLeft / 365).toFixed(1)} বছরে`;
}

function _formatDate(d) {
  if (!d) return '—';
  try {
    const dt = new Date(d);
    return dt.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return d; }
}

function _fmtNum(n) {
  if (!n && n !== 0) return '—';
  if (n >= 10000000) return (n / 10000000).toFixed(2) + ' কোটি';
  if (n >= 100000)   return (n / 100000).toFixed(2)   + ' লক্ষ';
  return n.toLocaleString('en-IN');
}

// ══ END SESSION 8 — SANKALPA ══

// ══════════════════════════════════════════════════════════
// SESSION 9 — BRAHMACHARYA ENGINE
// ══════════════════════════════════════════════════════════

// ── Milestones definition ──────────────────────────────
const BC_MILESTONES = [
  { days:   7, label: '৭ দিন',   labelHi: '७ दिन',   icon: '🌱' },
  { days:  21, label: '২১ দিন',  labelHi: '२१ दिन',  icon: '🌿' },
  { days:  40, label: '৪০ দিন',  labelHi: '४० दिन',  icon: '🌳' },
  { days:  90, label: '৯০ দিন',  labelHi: '९० दिन',  icon: '🔥' },
  { days: 180, label: '১৮০ দিন', labelHi: '१८० दिन', icon: '⭐' },
  { days: 365, label: '৩৬৫ দিন', labelHi: '३६५ दिन', icon: '👑' },
];

// ── Ensure brahmacharya state exists ──────────────────
function _ensureBC() {
  if (!App.S.brahmacharya) {
    App.S.brahmacharya = { currentStart: null, target: null, history: [] };
  }
  if (!Array.isArray(App.S.brahmacharya.history)) {
    App.S.brahmacharya.history = [];
  }
}

// ── Calculate current days count ──────────────────────
function bcDaysCount() {
  _ensureBC();
  const bc = App.S.brahmacharya;
  if (!bc.currentStart) return 0;
  const start = new Date(bc.currentStart);
  const now   = new Date();
  // Start of today minus start date, in whole days
  const msPerDay = 86400000;
  const startMidnight = new Date(bc.currentStart + 'T00:00:00');
  const todayMidnight = new Date(TODAY() + 'T00:00:00');
  return Math.floor((todayMidnight - startMidnight) / msPerDay);
}

// ── Main render ────────────────────────────────────────
function brahmaRender() {
  _ensureBC();
  const panel = document.getElementById('sadhana-panel-brahmacharya');
  if (!panel) return;

  const bc      = App.S.brahmacharya;
  const days    = bcDaysCount();
  const script  = App.S.settings.script || 'bengali';
  const isHindi = script === 'hindi';

  const weeks  = Math.floor(days / 7);
  const months = (days / 30.44).toFixed(1);

  // Next milestone
  const nextM = BC_MILESTONES.find(m => m.days > days);
  const daysToNext = nextM ? nextM.days - days : null;

  // Progress toward target
  const target = bc.target;
  const pct    = target && days > 0 ? Math.min(100, Math.round((days / target) * 100)) : 0;

  panel.innerHTML = `
    <div class="bc-wrap">

      <!-- ── Header card ── -->
      <div class="bc-hero-card">
        <div class="bc-hero-top">
          <div class="bc-days-big">${days}</div>
          <div class="bc-days-unit">${isHindi ? 'दिन' : 'দিন'}</div>
        </div>
        <div class="bc-sub-row">
          <span class="bc-sub-item">${isHindi ? 'सप्ताह' : 'সপ্তাহ'} <strong>${weeks}</strong></span>
          <span class="bc-sub-sep">·</span>
          <span class="bc-sub-item">${isHindi ? 'माह' : 'মাস'} <strong>${months}</strong></span>
        </div>
        ${bc.currentStart ? `<div class="bc-start-date">${isHindi ? 'शुरू:' : 'শুরু:'} ${_bcFmtDate(bc.currentStart)}</div>` : `<div class="bc-no-streak">${isHindi ? 'कोई सक्रिय ब्रह्मचर्य नहीं' : 'কোনো সক্রিয় ব্রহ্মচর্য নেই'}</div>`}
      </div>

      <!-- ── Target & progress ── -->
      <div class="bc-target-card">
        <div class="bc-target-row">
          <span class="bc-target-label">${isHindi ? 'लक्ष्य' : 'লক্ষ্য'}</span>
          <span class="bc-target-val" id="bc-target-display">${target ? `${_bcFmtNum(target)} ${isHindi ? 'दिन' : 'দিন'}` : (isHindi ? 'कोई लक्ष्य नहीं' : 'কোনো লক্ষ্য নেই')}</span>
          <button class="bc-edit-target-btn" onclick="bcEditTarget()">✏️</button>
        </div>
        ${target ? `
        <div class="bc-progress-bar-wrap">
          <div class="bc-progress-bar" style="width:${pct}%"></div>
        </div>
        <div class="bc-progress-pct">${pct}%${daysToNext && nextM ? ` · ${isHindi ? `${nextM.labelHi} तक ${daysToNext} दिन` : `${nextM.label} পর্যন্ত ${daysToNext} দিন`}` : ''}</div>
        ` : (nextM ? `<div class="bc-next-milestone-hint">${isHindi ? `अगला: ${nextM.icon} ${nextM.labelHi} (${daysToNext} दिन और)` : `পরবর্তী: ${nextM.icon} ${nextM.label} (${daysToNext} দিন বাকি)`}</div>` : '')}
      </div>

      <!-- ── Calendar strip (last 60 days) ── -->
      <div class="bc-section-title">${isHindi ? 'पिछले ६० दिन' : 'গত ৬০ দিন'}</div>
      <div class="bc-cal-strip" id="bc-cal-strip">
        ${_bcBuildCalStrip(bc)}
      </div>

      <!-- ── Milestones ── -->
      <div class="bc-section-title">${isHindi ? 'मील के पत्थर' : 'মাইলস্টোন'}</div>
      <div class="bc-milestones-grid">
        ${BC_MILESTONES.map(m => {
          const earned = days >= m.days;
          return `<div class="bc-milestone ${earned ? 'earned' : 'locked'}">
            <div class="bc-ms-icon">${m.icon}</div>
            <div class="bc-ms-label">${isHindi ? m.labelHi : m.label}</div>
            ${earned ? `<div class="bc-ms-check">✓</div>` : `<div class="bc-ms-remain">${m.days - days} ${isHindi ? 'और' : 'বাকি'}</div>`}
          </div>`;
        }).join('')}
      </div>

      <!-- ── Action buttons ── -->
      <div class="bc-actions">
        ${!bc.currentStart
          ? `<button class="bc-start-btn" onclick="bcStartStreak()">${isHindi ? '🌱 ब्रह्मचर्य शुरू करें' : '🌱 ব্রহ্মচর্য শুরু করুন'}</button>`
          : `<button class="bc-reset-btn" onclick="bcConfirmReset()">${isHindi ? '🔄 रिसेट करें' : '🔄 রিসেট করুন'}</button>`
        }
      </div>

      <!-- ── History ── -->
      ${bc.history.length > 0 ? `
      <div class="bc-history-toggle" onclick="bcToggleHistory(this)">
        ▶ ${isHindi ? 'पिछली धाराएं' : 'পুরনো ধারা'} (${bc.history.length})
      </div>
      <div class="bc-history-list" id="bc-history-list" style="display:none">
        ${[...bc.history].reverse().map(h => `
          <div class="bc-history-item">
            <div class="bc-hist-days">${h.days} ${isHindi ? 'दिन' : 'দিন'}</div>
            <div class="bc-hist-meta">${_bcFmtDate(h.start)} → ${_bcFmtDate(h.end)}</div>
            ${h.reason ? `<div class="bc-hist-reason">${h.reason}</div>` : ''}
          </div>
        `).join('')}
      </div>
      ` : ''}

    </div>
  `;
}

// ── Build 60-day calendar strip ────────────────────────
function _bcBuildCalStrip(bc) {
  if (!bc.currentStart) {
    return '<div class="bc-cal-empty">—</div>';
  }
  const startDate = new Date(bc.currentStart + 'T00:00:00');
  const todayDate = new Date(TODAY() + 'T00:00:00');
  const days      = [];
  for (let i = 59; i >= 0; i--) {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - i);
    const iso    = d.toISOString().slice(0, 10);
    const active = d >= startDate && d <= todayDate;
    const isToday = iso === TODAY();
    days.push(`<div class="bc-cal-dot ${active ? 'active' : 'inactive'} ${isToday ? 'today' : ''}" title="${iso}"></div>`);
  }
  return days.join('');
}

// ── Format helpers ─────────────────────────────────────
function _bcFmtDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return iso; }
}
function _bcFmtNum(n) { return Number(n).toLocaleString('en-IN'); }

// ── Start streak ───────────────────────────────────────
function bcStartStreak() {
  _ensureBC();
  App.S.brahmacharya.currentStart = TODAY();
  App.S.lastModified.brahmacharya = Date.now();
  App.save();
  brahmaRender();
  toast('ব্রহ্মচর্য শুরু হয়েছে 🙏');
}

// ── Edit target ────────────────────────────────────────
function bcEditTarget() {
  _ensureBC();
  const current = App.S.brahmacharya.target || '';
  const val = prompt('লক্ষ্য দিনের সংখ্যা দিন (খালি রাখলে সরানো হবে):', current);
  if (val === null) return; // cancelled
  const num = parseInt(val.trim());
  App.S.brahmacharya.target = (val.trim() === '' || isNaN(num) || num <= 0) ? null : num;
  App.S.lastModified.brahmacharya = Date.now();
  App.save();
  brahmaRender();
}

// ── Reset confirmation ─────────────────────────────────
function bcConfirmReset() {
  _ensureBC();
  const bc     = App.S.brahmacharya;
  const days   = bcDaysCount();
  const script = App.S.settings.script || 'bengali';
  const isHindi = script === 'hindi';

  // Build modal
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'bc-reset-modal';
  modal.innerHTML = `
    <div class="modal-sheet bc-reset-sheet">
      <div class="modal-header">
        <span class="modal-title">${isHindi ? 'रिसेट करें?' : 'রিসেট করবেন?'}</span>
        <button class="modal-close" onclick="document.getElementById('bc-reset-modal').remove()">✕</button>
      </div>
      <div class="bc-reset-body">
        <p class="bc-reset-desc">
          ${isHindi
            ? `आप ${days} दिन की धारा रिसेट करने वाले हैं। यह इतिहास में सहेजी जाएगी।`
            : `আপনি ${days} দিনের ধারা রিসেট করতে যাচ্ছেন। এটি ইতিহাসে সংরক্ষিত হবে।`}
        </p>
        <div class="bc-reset-field">
          <label class="sk-label">${isHindi ? 'কারণ (ঐচ্ছিক)' : 'কারণ (ঐচ্ছিক)'}</label>
          <input id="bc-reset-reason" class="modal-input" type="text"
            placeholder="${isHindi ? 'कारण लिखें…' : 'কারণ লিখুন…'}">
        </div>
        <div class="bc-reset-confirm-row">
          <label class="bc-reset-confirm-label">${isHindi ? 'नीचे "RESET" टाइप करें:' : 'নিচে "RESET" টাইপ করুন:'}</label>
          <input id="bc-reset-typed" class="modal-input bc-reset-typed-input" type="text"
            placeholder="RESET" oninput="bcResetTyped(this)">
        </div>
        <button class="bc-reset-confirm-btn" id="bc-reset-confirm-btn"
          disabled onclick="bcExecuteReset()">
          ${isHindi ? '🔄 रिसेट करें' : '🔄 রিসেট করুন'}
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

function bcResetTyped(input) {
  const btn = document.getElementById('bc-reset-confirm-btn');
  if (btn) btn.disabled = input.value.trim() !== 'RESET';
}

function bcExecuteReset() {
  _ensureBC();
  const bc     = App.S.brahmacharya;
  const days   = bcDaysCount();
  const reason = (document.getElementById('bc-reset-reason')?.value || '').trim();

  // Archive current streak
  if (bc.currentStart) {
    bc.history.push({
      start:   bc.currentStart,
      end:     TODAY(),
      days:    days,
      resetAt: Date.now(),
      reason:  reason || null,
    });
  }

  bc.currentStart = null;
  App.S.lastModified.brahmacharya = Date.now();
  App.save();
  document.getElementById('bc-reset-modal')?.remove();
  brahmaRender();
  toast('রিসেট হয়েছে — ধারা ইতিহাসে সংরক্ষিত');
}

// ── Toggle history list ────────────────────────────────
function bcToggleHistory(btn) {
  const list = document.getElementById('bc-history-list');
  if (!list) return;
  const isOpen = list.style.display !== 'none';
  list.style.display = isOpen ? 'none' : 'block';
  btn.textContent = btn.textContent.replace(isOpen ? '▼' : '▶', isOpen ? '▶' : '▼');
}

// ── Also re-render brahmacharya when tab is switched to ──
const _origSadhanaSwitchTab = typeof sadhanaSwitchTab === 'function' ? sadhanaSwitchTab : null;
function sadhanaSwitchTab(tab) {
  _currentSadhanaTab = tab;
  document.querySelectorAll('.sadhana-stab').forEach(b => b.classList.toggle('active', b.dataset.stab === tab));
  document.querySelectorAll('.sadhana-panel').forEach(p => p.classList.toggle('active', p.id === 'sadhana-panel-' + tab));
  if (tab === 'brahmacharya') brahmaRender();
  if (tab === 'sankalpa') { sankalpaRender(); sankalpaNInit(); }
}

// ══ END SESSION 9 — BRAHMACHARYA ══

// ═══════════════════════════════════════════════

// ═══════════════════════════════════════════════
async function boot() {
  await App.initDB();

  // Init Firebase — if config provided, auth listener handles everything
  const firebaseReady = initFirebase();

  if (firebaseReady) {
    // Show sign-in screen while Firebase resolves auth state
    showSignIn();
    setSyncPill('syncing', 'Checking sign-in…');
    startAuthListener();
    // Safety: if no auth state fires in 5s, show sign-in screen
    setTimeout(() => {
      if (!fbUser) {
        showSignIn();
        setSyncPill('synced', 'Sign in to sync');
      }
    }, 5000);
  } else {
    // No Firebase config — load local state and go straight to app
    await App.load();
    showApp();
    setSyncPill('synced', 'Local only (add Firebase config to sync)');
    _initAppUI();
  }

  // Time windows (GPS-based, works regardless of auth)
  initTimeWindows();

  // Periodic UI refresh
  setInterval(() => {
    updateTimerDisplay();
    updateBeads();
  }, 1000);
}

function _initAppUI() {
  buildBeads();
  build28NameDots();
  calInit();
  const mode = App.S.currentMode || 'radha';
  currentMode = mode;
  switchMode(mode);
  loadSettingsUI();
  brahmaRender();

  // Try to restore timer state from sessionStorage (page reload / bfcache)
  // If restore fails, fall back to loadMode (loads today's saved time)
  const restored = Timer.restore();
  if (!restored) {
    Timer.loadMode(mode);
  } else {
    updateTimerDisplay();
    updatePauseBtn();
  }
}

// ═══════════════════════════════════════════════
// BACKGROUND / FOREGROUND HANDLING — Session 4
// ═══════════════════════════════════════════════

// Page Visibility API — fires when user switches apps, locks screen, etc.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    // Going to background — persist timer state and save time
    Timer.persist();
    if (Timer.running && !Timer.paused) {
      Timer._saveTime();
    }
  } else {
    // Returning to foreground
    Timer.onForeground();
    updateTimerDisplay();
    updatePauseBtn();
  }
});

// pageshow fires on bfcache restore (iOS Safari back-forward)
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    // Page was restored from bfcache — timer timestamps still valid
    Timer.onForeground();
    updateTimerDisplay();
    updatePauseBtn();
  }
});

// Persist timer state every 10s as insurance
setInterval(() => {
  if (Timer.running) {
    Timer.persist();
    Timer._saveTime();
  }
}, 10000);

boot();
// SW Registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(r => console.log('SW registered:', r.scope))
      .catch(e => console.warn('SW failed:', e.message));
  });
}
