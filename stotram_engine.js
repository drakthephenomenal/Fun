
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
