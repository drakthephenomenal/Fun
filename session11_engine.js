// ═══════════════════════════════════════════════════════════════════════════════
// SESSION 11 — CLAUDE AI INTEGRATION
// ═══════════════════════════════════════════════════════════════════════════════
// Adds:
//   1. Claude API key management in Settings (local-only, never synced)
//   2. Sadhana context builder (counts, times, streaks, BC days, sankalpa %)
//      — NEVER includes sankalpa wish text
//   3. "AI Analysis" button at top of Stats panel
//   4. Bottom-sheet chat UI (navy/gold aesthetic, Bengali/Hindi aware)
//   5. Streaming-free Claude API call via fetch (anthropic-version 2023-06-01,
//      anthropic-dangerous-direct-browser-access enabled — required for
//      browser/PWA usage as documented by Anthropic)
// ═══════════════════════════════════════════════════════════════════════════════

(function() {
  'use strict';

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 1 — KEY STORAGE (local only — never enters App.S, never synced)
  // ─────────────────────────────────────────────────────────────────────────────
  const KEY_LS = 'rnj.claudeApiKey';
  const MODEL_LS = 'rnj.claudeModel';
  const HISTORY_LS = 'rnj.claudeHistory';
  const DEFAULT_MODEL = 'claude-3-5-sonnet-20241022';

  function getApiKey() { return localStorage.getItem(KEY_LS) || ''; }
  function setApiKey(k) {
    if (k && k.trim()) localStorage.setItem(KEY_LS, k.trim());
    else localStorage.removeItem(KEY_LS);
  }
  function getModel() { return localStorage.getItem(MODEL_LS) || DEFAULT_MODEL; }
  function setModel(m) { localStorage.setItem(MODEL_LS, m || DEFAULT_MODEL); }

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_LS) || '[]'); }
    catch { return []; }
  }
  function saveHistory(msgs) {
    // Keep last 40 turns max to stay under context limits
    const trimmed = msgs.slice(-40);
    localStorage.setItem(HISTORY_LS, JSON.stringify(trimmed));
  }
  function clearHistory() { localStorage.removeItem(HISTORY_LS); }

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 2 — CONTEXT BUILDER
  // Builds a compact JSON snapshot of the user's sadhana for Claude.
  // CRITICAL: Sankalpa `wish` / `description` text MUST NEVER be included.
  // ─────────────────────────────────────────────────────────────────────────────
  function _safeStreak(mode) {
    try {
      if (typeof _calcStreaks === 'function') return _calcStreaks(mode);
    } catch { }
    return { current: 0, best: 0 };
  }

  function _aggCount(mode) {
    const days = App.S.jap?.[mode] || {};
    return Object.values(days).reduce((s, r) => {
      if (!r) return s;
      return s + (mode === 'names28' ? (r.cycles || 0) : (r.count || 0));
    }, 0);
  }
  function _aggSecs(mode) {
    const days = App.S.jap?.[mode] || {};
    return Object.values(days).reduce((s, r) => s + (r?.timeSecs || 0), 0);
  }
  function _todayCount(mode) {
    const r = App.S.jap?.[mode]?.[TODAY()];
    if (!r) return 0;
    return mode === 'names28' ? (r.cycles || 0) : (r.count || 0);
  }
  function _todaySecs(mode) {
    return App.S.jap?.[mode]?.[TODAY()]?.timeSecs || 0;
  }
  function _last7Total(mode) {
    let total = 0;
    const today = new Date(TODAY() + 'T00:00:00');
    for (let i = 0; i < 7; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const r = App.S.jap?.[mode]?.[iso];
      if (r) total += (mode === 'names28' ? (r.cycles || 0) : (r.count || 0));
    }
    return total;
  }
  function _bcDays() {
    const start = App.S.brahmacharya?.currentStart;
    if (!start) return 0;
    const ms = Date.now() - new Date(start + 'T00:00:00').getTime();
    return Math.max(0, Math.floor(ms / 86400000));
  }
  function _bcBreaksLast30() {
    const log = App.S.brahmacharya?.dailyLog || {};
    const today = new Date(TODAY() + 'T00:00:00');
    let breaks = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      if (log[iso]?.broken) breaks++;
    }
    return breaks;
  }

  function buildContext() {
    const ctx = {
      date: TODAY(),
      jap: {},
      brahmacharya: {
        currentDays: _bcDays(),
        target: App.S.brahmacharya?.target || null,
        breaksLast30Days: _bcBreaksLast30(),
        completedStreaks: (App.S.brahmacharya?.history || []).length,
      },
      sankalpa: { active: null, completedCount: 0, queuedCount: 0 },
    };

    ['radha', 'rv', 'names28'].forEach(m => {
      const s = _safeStreak(m);
      ctx.jap[m] = {
        lifetime: _aggCount(m),
        lifetimeSecs: _aggSecs(m),
        today: _todayCount(m),
        todaySecs: _todaySecs(m),
        last7Days: _last7Total(m),
        currentStreak: s.current,
        bestStreak: s.best,
      };
    });

    // Sankalpa — PROGRESS % ONLY. NEVER include wish/description text.
    const sk = App.S.sankalpas;
    if (sk) {
      if (sk.active) {
        const target = sk.active.target || 0;
        const done = sk.active.cyclesDone || 0;
        ctx.sankalpa.active = {
          targetCycles: target,
          cyclesDone: done,
          progressPct: target > 0 ? Math.round((done / target) * 100) : 0,
          startDate: sk.active.startDate || null,
        };
      }
      if (Array.isArray(sk.archive)) ctx.sankalpa.completedCount = sk.archive.length;
      if (Array.isArray(sk.queue)) ctx.sankalpa.queuedCount = sk.queue.length;
    }

    return ctx;
  }

  function _systemPrompt(script) {
    const langLine = script === 'hindi'
      ? 'Respond primarily in Hindi (Devanagari) when the user writes in Hindi or Devanagari, otherwise English.'
      : 'Respond primarily in Bengali (Bangla script) when the user writes in Bengali, otherwise English.';
    return [
      "You are a compassionate sadhana mentor for a devotee of Sri Radha, in the lineage of Sri Hit Premanand Govind Sharan Ji Maharaj.",
      "You analyze the devotee's chanting (jap) practice — Radha Naam, Radha Vallabh Sri Harivangsa (RV), and 28 Names — alongside brahmacharya streaks and sankalpa (vow) progress.",
      "You speak with warmth, devotion, and practical encouragement. Quote Gurudev or scripture only when clearly appropriate.",
      langLine,
      "When given a sadhana snapshot (JSON), interpret it kindly. Celebrate progress, gently note areas to deepen, and suggest 1–2 concrete next steps.",
      "Never invent numbers; only refer to what is in the snapshot. Do not lecture. Keep replies focused and under ~250 words unless asked.",
      "You will never see the private text of the devotee's sankalpa — only its progress percentage. Respect that privacy."
    ].join('\n');
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 3 — CLAUDE API CALL
  // ─────────────────────────────────────────────────────────────────────────────
  async function callClaude(userMessage, history) {
    const key = getApiKey();
    if (!key) throw new Error('NO_KEY');

    const script = App.S.settings?.script || 'bengali';
    const ctx = buildContext();

    // Anthropic Messages API expects alternating user/assistant turns.
    // We prepend a fresh "snapshot" user message + assistant ack so the
    // model always has up-to-date context without bloating history.
    const snapshotTurn = [
      {
        role: 'user',
        content: 'Here is my current sadhana snapshot (JSON):\n```json\n'
          + JSON.stringify(ctx, null, 2) + '\n```'
      },
      {
        role: 'assistant',
        content: 'রাধে রাধে 🙏 I have your snapshot. How may I help you reflect on your sadhana?'
      }
    ];

    const messages = [...snapshotTurn, ...history, { role: 'user', content: userMessage }];

    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: getModel(),
        max_tokens: 1024,
        system: _systemPrompt(script),
        messages,
      }),
    });

    if (!resp.ok) {
      const errTxt = await resp.text().catch(() => '');
      let msg = `HTTP ${resp.status}`;
      try {
        const j = JSON.parse(errTxt);
        if (j?.error?.message) msg = j.error.message;
      } catch { if (errTxt) msg = errTxt.slice(0, 200); }
      const err = new Error(msg);
      err.status = resp.status;
      throw err;
    }

    const data = await resp.json();
    const text = (data.content || [])
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('\n')
      .trim();
    return text || '(empty response)';
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 4 — BOTTOM SHEET CHAT UI
  // ─────────────────────────────────────────────────────────────────────────────
  let _sheetEl = null;
  let _isSending = false;

  function openAiSheet() {
    closeAiSheet();
    const script = App.S.settings?.script || 'bengali';
    const isHindi = script === 'hindi';
    const t = isHindi ? {
      title: 'AI विश्लेषण',
      sub: 'आपकी साधना का सहायक',
      placeholder: 'अपनी साधना के बारे में पूछें…',
      send: 'भेजें',
      clear: 'साफ़ करें',
      close: 'बंद करें',
      noKey: 'पहले Settings में Claude API key जोड़ें।',
      welcome: 'राधे राधे 🙏 अपनी साधना के बारे में कुछ भी पूछें — आज के जप, अपनी प्रगति, या आगे बढ़ने का सुझाव।',
    } : {
      title: 'AI বিশ্লেষণ',
      sub: 'আপনার সাধনার সহায়ক',
      placeholder: 'আপনার সাধনা সম্পর্কে জিজ্ঞাসা করুন…',
      send: 'পাঠান',
      clear: 'মুছুন',
      close: 'বন্ধ',
      noKey: 'প্রথমে Settings-এ Claude API key যোগ করুন।',
      welcome: 'রাধে রাধে 🙏 আপনার সাধনা সম্পর্কে যা ইচ্ছা জিজ্ঞাসা করুন — আজকের জপ, আপনার অগ্রগতি, বা পরবর্তী পদক্ষেপের পরামর্শ।',
    };

    const sheet = document.createElement('div');
    sheet.className = 'ai-sheet-overlay';
    sheet.innerHTML = `
      <div class="ai-sheet" role="dialog" aria-label="${t.title}">
        <div class="ai-sheet-handle"></div>
        <div class="ai-sheet-header">
          <div>
            <div class="ai-sheet-title">✨ ${t.title}</div>
            <div class="ai-sheet-sub">${t.sub}</div>
          </div>
          <button class="ai-sheet-close" aria-label="${t.close}">✕</button>
        </div>
        <div class="ai-chat-log" id="ai-chat-log"></div>
        <div class="ai-input-row">
          <button class="ai-clear-btn" title="${t.clear}" aria-label="${t.clear}">🗑</button>
          <input type="text" class="ai-input" id="ai-input" placeholder="${t.placeholder}" autocomplete="off" />
          <button class="ai-send-btn" id="ai-send-btn">${t.send}</button>
        </div>
      </div>
    `;
    document.body.appendChild(sheet);
    _sheetEl = sheet;
    document.body.classList.add('ai-sheet-open');

    sheet.querySelector('.ai-sheet-close').addEventListener('click', closeAiSheet);
    sheet.addEventListener('click', (e) => { if (e.target === sheet) closeAiSheet(); });
    sheet.querySelector('.ai-clear-btn').addEventListener('click', () => {
      clearHistory();
      _renderLog([], t.welcome);
    });
    const input = sheet.querySelector('#ai-input');
    const sendBtn = sheet.querySelector('#ai-send-btn');
    sendBtn.addEventListener('click', () => _handleSend(input, t));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _handleSend(input, t); }
    });

    // Initial render
    if (!getApiKey()) {
      _renderLog([], t.noKey + ' ⚙️');
    } else {
      _renderLog(loadHistory(), t.welcome);
    }
    setTimeout(() => input.focus(), 50);
  }

  function closeAiSheet() {
    if (_sheetEl && _sheetEl.parentNode) _sheetEl.parentNode.removeChild(_sheetEl);
    _sheetEl = null;
    document.body.classList.remove('ai-sheet-open');
  }

  function _escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }
  function _formatBody(text) {
    // Minimal markdown: **bold**, line breaks, code fences
    let html = _escapeHtml(text);
    html = html.replace(/```([\s\S]*?)```/g, (_, c) => `<pre>${c}</pre>`);
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  function _renderLog(history, welcome) {
    const log = document.getElementById('ai-chat-log');
    if (!log) return;
    const parts = [];
    if (welcome) {
      parts.push(`<div class="ai-msg ai-msg-assistant ai-msg-welcome">${_formatBody(welcome)}</div>`);
    }
    history.forEach(m => {
      const cls = m.role === 'user' ? 'ai-msg-user' : 'ai-msg-assistant';
      parts.push(`<div class="ai-msg ${cls}">${_formatBody(m.content)}</div>`);
    });
    log.innerHTML = parts.join('');
    log.scrollTop = log.scrollHeight;
  }

  async function _handleSend(input, t) {
    if (_isSending) return;
    const text = (input.value || '').trim();
    if (!text) return;

    if (!getApiKey()) {
      const log = document.getElementById('ai-chat-log');
      if (log) log.insertAdjacentHTML('beforeend',
        `<div class="ai-msg ai-msg-error">⚠ ${_escapeHtml(t.noKey)}</div>`);
      return;
    }

    _isSending = true;
    input.value = '';
    const sendBtn = document.getElementById('ai-send-btn');
    sendBtn.disabled = true;

    const history = loadHistory();
    history.push({ role: 'user', content: text });
    saveHistory(history);
    _renderLog(history);

    // Typing indicator
    const log = document.getElementById('ai-chat-log');
    log.insertAdjacentHTML('beforeend',
      `<div class="ai-msg ai-msg-assistant ai-typing" id="ai-typing"><span></span><span></span><span></span></div>`);
    log.scrollTop = log.scrollHeight;

    try {
      const reply = await callClaude(text, history.slice(0, -1).concat([{ role: 'user', content: text }]));
      const updated = loadHistory();
      updated.push({ role: 'assistant', content: reply });
      saveHistory(updated);
      const typing = document.getElementById('ai-typing');
      if (typing) typing.remove();
      _renderLog(updated);
    } catch (e) {
      const typing = document.getElementById('ai-typing');
      if (typing) typing.remove();
      let msg = e?.message || 'Unknown error';
      if (e?.status === 401) msg = '🔑 Invalid API key. Check Settings → Claude API key.';
      else if (e?.status === 429) msg = '⏳ Rate limited by Anthropic. Please wait a moment.';
      else if (e?.status === 529) msg = '🌐 Anthropic is overloaded. Try again shortly.';
      log.insertAdjacentHTML('beforeend',
        `<div class="ai-msg ai-msg-error">⚠ ${_escapeHtml(msg)}</div>`);
      log.scrollTop = log.scrollHeight;
    } finally {
      _isSending = false;
      sendBtn.disabled = false;
      input.focus();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 5 — INJECT "AI ANALYSIS" BUTTON INTO STATS PANEL
  // ─────────────────────────────────────────────────────────────────────────────
  function _injectAiButton() {
    const panel = document.getElementById('sadhana-panel-stats');
    if (!panel) return;
    const wrap = panel.querySelector('.st-wrap');
    if (!wrap || wrap.querySelector('.ai-analyze-btn')) return;

    const script = App.S.settings?.script || 'bengali';
    const isHindi = script === 'hindi';
    const label = isHindi ? '✨ AI विश्लेषण' : '✨ AI বিশ্লেষণ';
    const sub = isHindi ? 'अपनी साधना के बारे में पूछें' : 'আপনার সাধনা সম্পর্কে জিজ্ঞাসা করুন';

    const btnHost = document.createElement('div');
    btnHost.className = 'ai-analyze-host';
    btnHost.innerHTML = `
      <button class="ai-analyze-btn" type="button">
        <span class="ai-analyze-label">${label}</span>
        <span class="ai-analyze-sub">${sub}</span>
      </button>
    `;
    wrap.insertBefore(btnHost, wrap.firstChild.nextSibling);
    btnHost.querySelector('.ai-analyze-btn').addEventListener('click', openAiSheet);
  }

  if (typeof window.statsRender === 'function') {
    const _origStats = window.statsRender;
    window.statsRender = function() {
      _origStats.apply(this, arguments);
      try { _injectAiButton(); } catch (e) { console.warn('AI button inject failed', e); }
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 6 — SETTINGS UI: API KEY INPUT
  // ─────────────────────────────────────────────────────────────────────────────
  function _injectSettingsSection() {
    const settingsTab = document.getElementById('tab-settings');
    if (!settingsTab) return;
    if (document.getElementById('settings-claude-section')) return;

    const section = document.createElement('div');
    section.className = 'settings-section';
    section.id = 'settings-claude-section';
    section.innerHTML = `
      <div class="settings-section-title">Claude AI</div>
      <div class="settings-row settings-row-stack">
        <span class="settings-label">API Key</span>
        <span class="settings-hint">Stored locally on this device only — never synced.</span>
        <div class="claude-key-row">
          <input type="password" id="claude-key-input" class="claude-key-input"
            placeholder="sk-ant-..." autocomplete="off" spellcheck="false" />
          <button id="claude-key-toggle" class="claude-key-toggle" type="button" aria-label="Show/hide">👁</button>
        </div>
        <div class="claude-key-actions">
          <button id="claude-key-save" class="claude-key-btn save">Save</button>
          <button id="claude-key-clear" class="claude-key-btn clear">Remove</button>
          <span id="claude-key-status" class="claude-key-status"></span>
        </div>
      </div>
      <div class="settings-row settings-row-stack">
        <span class="settings-label">Model</span>
        <select id="claude-model-select" class="claude-model-select">
          <option value="claude-3-5-sonnet-20241022">Claude 3.5 Sonnet (recommended)</option>
          <option value="claude-3-5-haiku-20241022">Claude 3.5 Haiku (faster, cheaper)</option>
          <option value="claude-3-opus-20240229">Claude 3 Opus</option>
        </select>
      </div>
    `;
    settingsTab.appendChild(section);

    const input = section.querySelector('#claude-key-input');
    const status = section.querySelector('#claude-key-status');
    const sel = section.querySelector('#claude-model-select');
    const setStatus = (msg, kind) => {
      status.textContent = msg || '';
      status.className = 'claude-key-status' + (kind ? ' ' + kind : '');
      if (msg) setTimeout(() => { status.textContent = ''; status.className = 'claude-key-status'; }, 3000);
    };

    if (getApiKey()) input.value = getApiKey();
    sel.value = getModel();

    section.querySelector('#claude-key-toggle').addEventListener('click', () => {
      input.type = input.type === 'password' ? 'text' : 'password';
    });
    section.querySelector('#claude-key-save').addEventListener('click', () => {
      const v = input.value.trim();
      if (!v) { setStatus('Empty key', 'err'); return; }
      if (!v.startsWith('sk-ant-')) { setStatus('Should start with sk-ant-', 'err'); return; }
      setApiKey(v);
      setStatus('Saved ✓', 'ok');
    });
    section.querySelector('#claude-key-clear').addEventListener('click', () => {
      setApiKey('');
      input.value = '';
      clearHistory();
      setStatus('Removed', 'ok');
    });
    sel.addEventListener('change', () => {
      setModel(sel.value);
      setStatus('Model updated', 'ok');
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 7 — BOOT
  // ─────────────────────────────────────────────────────────────────────────────
  function boot() {
    if (typeof App === 'undefined' || !App.S) {
      return setTimeout(boot, 200);
    }
    _injectSettingsSection();
    _injectAiButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.RNJ_AI = {
    openAiSheet, closeAiSheet, buildContext,
    getApiKey, setApiKey, getModel, setModel,
    clearHistory,
  };
})();
