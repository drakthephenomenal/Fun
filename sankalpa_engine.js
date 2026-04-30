
// ═══════════════════════════════════════════════
// SESSION 8 — SANKALPA
// ═══════════════════════════════════════════════

// ── Sub-tab switching ──────────────────────────
let _currentSadhanaTab = 'sankalpa';

// sadhanaSwitchTab is defined in app.js (Session 9) to also handle brahmacharya tab.
// This stub is kept for backward compatibility but deferred to app.js version at runtime.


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
