// ═══════════════════════════════════════════════════════════════════════════════
// SESSION 10 — MILESTONES · STATS · BRAHMACHARYA DAILY TRACKING
// ═══════════════════════════════════════════════════════════════════════════════
// Adds:
//   1. Brahmacharya daily tracking — mark break + count, auto-maintained days
//   2. Milestones tab — Jap (1K→13Cr), Streak, Time, BC, Sankalpa badges
//   3. Stats tab — lifetime cards + bar charts (7d / 30d / 12mo) + pie
// ═══════════════════════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 1 — BRAHMACHARYA DAILY TRACKING
// Users mark the day if they broke brahmacharya, with optional count.
// Unmarked days are automatically "maintained".
// ─────────────────────────────────────────────────────────────────────────────

// Extend default BC state to include daily log
(function _ensureBCDailyLog() {
  // Called after App is loaded — ensures the daily log field exists
  const _origLoad = App.load.bind(App);
  App.load = async function() {
    const result = await _origLoad();
    if (!App.S.brahmacharya.dailyLog) {
      App.S.brahmacharya.dailyLog = {};
      // { 'YYYY-MM-DD': { broken: true, count: N } }
    }
    return result;
  };
})();

function _ensureBCDailyLog() {
  if (!App.S.brahmacharya) App.S.brahmacharya = { currentStart: null, target: null, history: [] };
  if (!App.S.brahmacharya.dailyLog) App.S.brahmacharya.dailyLog = {};
}

// Mark today as broken
function bcMarkBreak(count) {
  _ensureBCDailyLog();
  const today = TODAY();
  const log = App.S.brahmacharya.dailyLog;
  if (!log[today]) log[today] = { broken: true, count: 0 };
  log[today].broken = true;
  log[today].count = (log[today].count || 0) + (count || 1);
  App.S.lastModified.brahmacharya = Date.now();
  App.save();
  brahmaRender();
  schedulePush();
}

// Unmark today (maintained)
function bcUnmarkBreak(dateStr) {
  _ensureBCDailyLog();
  const d = dateStr || TODAY();
  if (App.S.brahmacharya.dailyLog[d]) {
    delete App.S.brahmacharya.dailyLog[d];
    App.S.lastModified.brahmacharya = Date.now();
    App.save();
    brahmaRender();
    schedulePush();
  }
}

// Check if a date is broken
function bcIsBroken(dateStr) {
  _ensureBCDailyLog();
  return !!(App.S.brahmacharya.dailyLog[dateStr] && App.S.brahmacharya.dailyLog[dateStr].broken);
}

// Get break count for a date
function bcBreakCount(dateStr) {
  _ensureBCDailyLog();
  const entry = App.S.brahmacharya.dailyLog[dateStr];
  return (entry && entry.broken) ? (entry.count || 1) : 0;
}

// Show the mark-break modal for today
function bcShowMarkModal() {
  const today = TODAY();
  const alreadyBroken = bcIsBroken(today);
  const currentCount = bcBreakCount(today);
  const script = App.S.settings.script || 'bengali';
  const isHindi = script === 'hindi';

  const existing = document.getElementById('bc-mark-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'bc-mark-modal';
  modal.className = 'bc-mark-modal-overlay';
  modal.innerHTML = `
    <div class="bc-mark-modal">
      <div class="bc-mark-modal-title">
        ${isHindi ? '📅 आज का विवरण' : '📅 আজকের বিবরণ'}
      </div>
      <div class="bc-mark-date">${_bcFmtDate(today)}</div>

      ${alreadyBroken ? `
        <div class="bc-mark-current">
          <span class="bc-mark-broken-badge">⚠️ ${isHindi ? 'ब्रह्मचर्य टूटा' : 'ব্রহ্মচর্য ভঙ্গ'}</span>
          <span class="bc-mark-count-display">${isHindi ? `${currentCount} बार` : `${currentCount} বার`}</span>
        </div>
        <div class="bc-mark-actions">
          <button class="bc-mark-add-btn" onclick="bcAddCount()">
            +1 ${isHindi ? 'जोड़ें' : 'যোগ করুন'}
          </button>
          <button class="bc-mark-undo-btn" onclick="bcUnmarkBreak('${today}'); document.getElementById('bc-mark-modal').remove();">
            ✕ ${isHindi ? 'हटाएं' : 'মুছে দিন'}
          </button>
        </div>
      ` : `
        <div class="bc-mark-maintained">
          <span class="bc-mark-ok-badge">✅ ${isHindi ? 'ब्रह्मचर्य पालन हुआ' : 'ব্রহ্মচর্য রক্ষিত'}</span>
        </div>
        <p class="bc-mark-prompt">
          ${isHindi ? 'क्या आज ब्रह्मचर्य टूटा?' : 'আজ কি ব্রহ্মচর্য ভঙ্গ হয়েছে?'}
        </p>
        <div class="bc-mark-actions">
          <button class="bc-mark-break-btn" onclick="bcMarkBreak(1); document.getElementById('bc-mark-modal').remove();">
            ⚠️ ${isHindi ? 'हाँ, टूटा' : 'হ্যাঁ, ভেঙেছে'}
          </button>
        </div>
      `}

      <button class="bc-mark-close-btn" onclick="document.getElementById('bc-mark-modal').remove()">
        ${isHindi ? 'बंद करें' : 'বন্ধ করুন'}
      </button>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

function bcAddCount() {
  bcMarkBreak(1);
  const modal = document.getElementById('bc-mark-modal');
  if (modal) modal.remove();
  bcShowMarkModal();
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 2 — PATCH brahmaRender to show today's status button
// ─────────────────────────────────────────────────────────────────────────────

const _s9BrahmaRender = brahmaRender;
brahmaRender = function() {
  _s9BrahmaRender();
  // Inject daily tracking card after the calendar strip
  _bcInjectDailyCard();
};

function _bcInjectDailyCard() {
  _ensureBCDailyLog();
  const panel = document.getElementById('sadhana-panel-brahmacharya');
  if (!panel) return;

  const today = TODAY();
  const isBroken = bcIsBroken(today);
  const count = bcBreakCount(today);
  const script = App.S.settings.script || 'bengali';
  const isHindi = script === 'hindi';

  // Remove old card if present
  const old = panel.querySelector('.bc-daily-card');
  if (old) old.remove();

  // Build card HTML
  const card = document.createElement('div');
  card.className = 'bc-daily-card';
  card.innerHTML = `
    <div class="bc-daily-title">${isHindi ? '🗓️ आज' : '🗓️ আজ'}</div>
    <div class="bc-daily-status ${isBroken ? 'broken' : 'maintained'}">
      ${isBroken
        ? `<span class="bc-daily-broken-label">⚠️ ${isHindi ? 'ब्रह्मचर्य टूटा' : 'ব্রহ্মচর্য ভঙ্গ'}</span>
           <span class="bc-daily-count">${count} ${isHindi ? 'बार' : 'বার'}</span>`
        : `<span class="bc-daily-ok-label">✅ ${isHindi ? 'ब्रह्मचर्य पालन हुआ' : 'ব্রহ্মচর্য রক্ষিত'}</span>`
      }
    </div>
    <button class="bc-daily-mark-btn" onclick="bcShowMarkModal()">
      ${isBroken ? (isHindi ? '✏️ संपादित करें' : '✏️ সম্পাদনা') : (isHindi ? '⚠️ चिह्नित करें' : '⚠️ চিহ্নিত করুন')}
    </button>
  `;

  // Insert after section title of calendar strip
  const calStrip = panel.querySelector('.bc-cal-strip');
  if (calStrip) {
    calStrip.parentNode.insertBefore(card, calStrip);
  } else {
    const bcWrap = panel.querySelector('.bc-wrap');
    if (bcWrap) bcWrap.prepend(card);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 3 — JAP MILESTONES DATA
// ─────────────────────────────────────────────────────────────────────────────

const JAP_MILESTONES = [
  { key: 'jap_1k',   count: 1_000,       icon: '🌱', label: '১ হাজার',    labelHi: '१ हज़ार'    },
  { key: 'jap_5k',   count: 5_000,       icon: '🌿', label: '৫ হাজার',    labelHi: '५ हज़ार'    },
  { key: 'jap_10k',  count: 10_000,      icon: '🪷', label: '১০ হাজার',   labelHi: '१० हज़ार'   },
  { key: 'jap_25k',  count: 25_000,      icon: '🌸', label: '২৫ হাজার',   labelHi: '२५ हज़ार'   },
  { key: 'jap_50k',  count: 50_000,      icon: '🔱', label: '৫০ হাজার',   labelHi: '५० हज़ार'   },
  { key: 'jap_1l',   count: 100_000,     icon: '⭐', label: '১ লক্ষ',     labelHi: '१ लाख'      },
  { key: 'jap_5l',   count: 500_000,     icon: '🌟', label: '৫ লক্ষ',     labelHi: '५ लाख'      },
  { key: 'jap_10l',  count: 1_000_000,   icon: '💫', label: '১০ লক্ষ',    labelHi: '१० लाख'     },
  { key: 'jap_1cr',  count: 10_000_000,  icon: '🏆', label: '১ কোটি',     labelHi: '१ करोड़'    },
  { key: 'jap_2cr',  count: 20_000_000,  icon: '🥇', label: '২ কোটি',     labelHi: '२ करोड़'    },
  { key: 'jap_3cr',  count: 30_000_000,  icon: '🥇', label: '৩ কোটি',     labelHi: '३ करोड़'    },
  { key: 'jap_4cr',  count: 40_000_000,  icon: '🥇', label: '৪ কোটি',     labelHi: '४ करोड़'    },
  { key: 'jap_5cr',  count: 50_000_000,  icon: '🥇', label: '৫ কোটি',     labelHi: '५ करोड़'    },
  { key: 'jap_6cr',  count: 60_000_000,  icon: '🥇', label: '৬ কোটি',     labelHi: '६ करोड़'    },
  { key: 'jap_7cr',  count: 70_000_000,  icon: '🥇', label: '৭ কোটি',     labelHi: '७ करोड़'    },
  { key: 'jap_8cr',  count: 80_000_000,  icon: '🥇', label: '৮ কোটি',     labelHi: '८ करोड़'    },
  { key: 'jap_9cr',  count: 90_000_000,  icon: '🥇', label: '৯ কোটি',     labelHi: '९ करोड़'    },
  { key: 'jap_10cr', count: 100_000_000, icon: '🌺', label: '১০ কোটি',    labelHi: '१० करोड़'   },
  { key: 'jap_11cr', count: 110_000_000, icon: '🌺', label: '১১ কোটি',    labelHi: '११ करोड़'   },
  { key: 'jap_12cr', count: 120_000_000, icon: '🌺', label: '১২ কোটি',    labelHi: '१२ करोड़'   },
  { key: 'jap_13cr', count: 130_000_000, icon: '✨', label: '১৩ কোটি',    labelHi: '१३ करोड़'   },
];

// Gurudev's descriptions for 1 Crore onwards
const CRORE_DESC = {
  jap_1cr: {
    hi: `तनु शुद्धि: शरीर पूरी तरह निष्पाप और पवित्र हो जाता है। रजोगुण और तमोगुण का नाश होता है, और हर समय शुद्ध सत्त्वगुण बना रहता है। बीमारियों के 'पाप बीज' खत्म हो जाते हैं। सपने में देवता, ऋषि-मुनि, संत-भक्त आकर बातें करते हैं।`,
    bn: `তনু শুদ্ধি: শরীর পুরোপুরি নিষ্পাপ ও পবিত্র হয়ে যায়। রজোগুণ ও তমোগুণ নাশ হয়। রোগের 'পাপ বীজ' খতম হয়ে যায়। স্বপ্নে দেবতা, ঋষি-মুনি এবং সন্ত-ভক্তরা এসে কথা বলেন।`,
  },
  jap_2cr: {
    hi: `धन का अभाव खत्म हो जाता है। सबसे बड़ी बात: अमीर बनने की चाह ही मिट जाती है। भगवान दो तरह से मदद करते हैं — या तो इच्छा हटा देते हैं, या बिना माँगे इतना धन देते हैं कि चाह खत्म हो जाए। जैसे नदियाँ स्वयं समुद्र में मिलती हैं, सारा वैभव साधक को घेर लेता है।`,
    bn: `ধনের অভাব খতম হয়। ধনী হওয়ার তৃষ্ণা মিটে যায়। ভগবান হয় ইচ্ছা সরিয়ে দেন, না হয় না চাইতেই এত ধন দেন। যেমন নদী সমুদ্রে মেশে, তেমনই সমস্ত বৈভব সাধককে ঘিরে ধরে। বিদেশ থেকে স্বদেশে প্রত্যাবর্তন।`,
  },
  jap_3cr: {
    hi: `अंतःकरण परम पवित्र होता है। जो बुरी आदतें (काम, क्रोध) पहले 'असाध्य' लगती थीं, वो आसान हो जाती हैं। पूरा संसार साधक को सगे भाई की तरह प्यार करने लगता है।`,
    bn: `অন্তঃকরণ পরম পবিত্র হয়। কাম, ক্রোধের মতো 'অসাধ্য' অভ্যাসগুলো সহজ হয়ে যায়। সারা পৃথিবী সাধককে নিজের আপন ভাইয়ের মতো ভালোবাসতে শুরু করে।`,
  },
  jap_4cr: {
    hi: `हृदय में भगवदानंद (दिव्य आनंद) प्रकट होता है। मान-अपमान या दुःख-सुख का हृदय पर कोई असर नहीं पड़ता। बिना शास्त्र पढ़े ही 'नित्यत्व बोध' हो जाता है — 'मैं नित्य हूँ, यह शरीर अनित्य है।'`,
    bn: `হৃদয়ে ভগবদানন্দ (দিব্য আনন্দ) প্রকট হয়। মান-অপমান বা সুখ-দুঃখের হৃদয়ের ওপর কোনো প্রভাব পড়ে না। শাস্ত্র না পড়েই 'নিত্যত্ব বোধ' হয় — 'আমি নিত্য, এই শরীর অনিত্য।'`,
  },
  jap_5cr: {
    hi: `विद्या का प्रकाश होता है। साधक की वाणी से शास्त्र निकलने लगते हैं। अगर कोई सांसारिक वस्तु चाहिए (पुत्र, लंबी आयु, दुश्मन पर विजय), वो तुरंत मिल जाती है।`,
    bn: `বিদ্যার প্রকাশ ঘটে। সাধকের বাণী থেকে শাস্ত্র নির্গত হতে থাকে। পার্থিব বস্তু (পুত্র, দীর্ঘ আয়ু, শত্রুর ওপর বিজয়) তৎক্ষণাৎ মিলে যায়।`,
  },
  jap_6cr: {
    hi: `काम, क्रोध, लोभ, मोह, मद और मत्सर्य पर पूरी विजय। 'दुसाध्य' (असाध्य) रोग भी संकल्प से समूल विनाश हो जाते हैं।`,
    bn: `কাম, ক্রোধ, লোভ, মোহ, মদ এবং মাৎসর্যের ওপর পূর্ণ বিজয়। 'দুসাধ্য' (অসাধ্য) রোগও সংকল্পের মাধ্যমে সমূলে বিনাশ হয়ে যায়।`,
  },
  jap_7cr: {
    hi: `दुनिया की कोई भी अप्सरा या कामिनी उसे मोहित नहीं कर सकती। नारद जी और सनकादि जैसे महाभागवत प्रकट में मिलकर बातें करते हैं।`,
    bn: `দুনিয়ার কোনো অপ্সরা বা কামিনী তাকে মোহিত করতে পারে না। নারদ জী এবং সনকাদির মতো মহাভাগবতরা সশরীরে এসে কথা বলেন।`,
  },
  jap_8cr: {
    hi: `मृत्यु का भय खत्म। साधक हमेशा 'आत्म-सिंहासन' पर विराजमान रहता है।`,
    bn: `মৃত্যুর ভয় শেষ হয়ে যায়। সাধক সর্বদা 'আত্ম-সিংহাসনে' বিরাজমান থাকেন।`,
  },
  jap_9cr: {
    hi: `सगुण साक्षात्कार: जिसका नाम जपा (राम, राधा, शिव), उनका साक्षात दर्शन होता है। सत्यवक्ता: साधक जो बोलेगा वही होगा।`,
    bn: `সগুণ সাক্ষাৎকার: যাঁর নাম জপ করা হয় (রাম, রাধা, শিব), তাঁর সাক্ষাৎ দর্শন মেলে। সত্যবক্তা: সাধক যা বলবেন তাই হবে।`,
  },
  jap_10cr: {
    hi: `सारे संचित और प्रारब्ध कर्म भस्म हो जाते हैं। अब दुबारा जन्म नहीं लेना पड़ेगा। हृदय में इतना आनंद होता है कि उसका वर्णन नहीं हो सकता।`,
    bn: `সমস্ত সঞ্চিত ও প্রারব্ধ কর্ম ভস্ম হয়ে যায়। আর দ্বিতীয়বার জন্ম নিতে হবে না। হৃদয়ে এত আনন্দ হয় যে তার বর্ণনা করা সম্ভব নয়।`,
  },
  jap_11cr: {
    hi: `ज्ञान, भक्ति और योग की सारी भूमिकाएं और सिद्धियाँ हाज़िर हो जाती हैं। गोकुल, अयोध्या, काशी की लीलाओं में प्रवेश मिलता है।`,
    bn: `জ্ঞান, ভক্তি ও যোগের সমস্ত ভূমিকা ও সিদ্ধি উপস্থিত হয়। গোকুল, অযোধ্যা, কাশীর লীলায় প্রবেশাধিকার মেলে।`,
  },
  jap_12cr: {
    hi: `भगवान भक्त के अधीन हो जाते हैं और उसके पीछे-पीछे डोलते हैं।`,
    bn: `ভগবান ভক্তের অধীন হয়ে যান এবং তার পিছু পিছু ঘোরেন।`,
  },
  jap_13cr: {
    hi: `साधक किसी भी पापी इंसान को 'मोक्ष' दिला सकता है।`,
    bn: `সাধক যেকোনো পাপী মানুষকেও 'মোক্ষ' পাইয়ে দিতে পারেন।`,
  },
};

const STREAK_MILESTONES = [
  { days: 7,   icon: '🔥', label: '৭ দিন',   labelHi: '७ दिन'  },
  { days: 21,  icon: '🔥', label: '২১ দিন',  labelHi: '२१ दिन' },
  { days: 30,  icon: '⚡', label: '১ মাস',   labelHi: '१ महीना' },
  { days: 100, icon: '💎', label: '১০০ দিন', labelHi: '१०० दिन'},
  { days: 365, icon: '👑', label: '১ বছর',   labelHi: '१ साल'  },
];

const TIME_MILESTONES = [
  { secs: 36_000,     icon: '⏱️', label: '১০ ঘণ্টা',   labelHi: '१० घंटे'   },
  { secs: 180_000,    icon: '⏱️', label: '৫০ ঘণ্টা',   labelHi: '५० घंटे'   },
  { secs: 360_000,    icon: '⌛', label: '১০০ ঘণ্টা',  labelHi: '१०० घंटे'  },
  { secs: 1_800_000,  icon: '⌛', label: '৫০০ ঘণ্টা',  labelHi: '५०० घंटे'  },
  { secs: 3_600_000,  icon: '🏅', label: '১০০০ ঘণ্টা', labelHi: '१००० घंटे' },
];

const SANKALPA_MILESTONES = [
  { count: 1,  icon: '🌱', label: '১ সংকল্প',  labelHi: '१ संकल्प'  },
  { count: 3,  icon: '🌿', label: '৩ সংকল্প',  labelHi: '३ संकल्प'  },
  { count: 5,  icon: '🌸', label: '৫ সংকল্প',  labelHi: '५ संकल्प'  },
  { count: 10, icon: '🏆', label: '১০ সংকল্প', labelHi: '१० संकल्प' },
];

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 4 — MILESTONES RENDER
// ─────────────────────────────────────────────────────────────────────────────

let _milestonesMode = 'radha'; // radha | rv | names28

function milestonesInit() {
  milestonesRender();
}

function milestonesSetMode(mode) {
  _milestonesMode = mode;
  document.querySelectorAll('.ms-mode-pill').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === mode));
  milestonesRender();
}

function milestonesRender() {
  const panel = document.getElementById('sadhana-panel-milestones');
  if (!panel) return;

  const script = App.S.settings.script || 'bengali';
  const isHindi = script === 'hindi';
  const mode = _milestonesMode;

  // Calculate stats for current mode
  const store = App.S.jap[mode] || {};
  const lifetimeCount = Object.values(store).reduce((s, r) =>
    s + (mode === 'names28' ? (r.cycles || 0) : (r.count || 0)), 0);
  const lifetimeSecs = Object.values(store).reduce((s, r) => s + (r.timeSecs || 0), 0);
  const streakData = _calcStreaks(mode);
  const currentStreak = streakData.current;
  const bestStreak = streakData.best;
  const bcDays = bcDaysCount();

  // Sankalpa fulfilled count
  const sankFulfilled = (App.S.sankalpas.archived || []).length;

  // Mode label
  const modeLabels = {
    radha:   { bn: 'রাধা নাম', hi: 'राधा नाम' },
    rv:      { bn: 'রাধাবল্লভ শ্রী হরিবংশ', hi: 'राधावल्लभ श्री हरिवंश' },
    names28: { bn: '২৮ নাম', hi: '२८ नाम' },
  };

  panel.innerHTML = `
    <div class="ms-wrap">

      <!-- Mode selector -->
      <div class="ms-mode-bar">
        <button class="ms-mode-pill ${mode==='radha'?'active':''}" data-mode="radha" onclick="milestonesSetMode('radha')">
          ${isHindi ? 'राधा' : 'রাধা'}
        </button>
        <button class="ms-mode-pill ${mode==='rv'?'active':''}" data-mode="rv" onclick="milestonesSetMode('rv')">
          RV
        </button>
        <button class="ms-mode-pill ${mode==='names28'?'active':''}" data-mode="names28" onclick="milestonesSetMode('names28')">
          ${isHindi ? '२८' : '২৮'}
        </button>
      </div>

      <!-- Jap milestones -->
      <div class="ms-section-title">
        ${isHindi ? `${modeLabels[mode].hi} — जप मील के पत्थर` : `${modeLabels[mode].bn} — জপ মাইলস্টোন`}
      </div>
      <div class="ms-grid">
        ${JAP_MILESTONES.map(m => _renderJapMilestone(m, lifetimeCount, isHindi)).join('')}
      </div>

      <!-- Streak milestones -->
      <div class="ms-section-title">
        ${isHindi ? '🔥 स्ट्रीक मील के पत्थर' : '🔥 ধারাবাহিকতা মাইলস্টোন'}
        <span class="ms-section-sub">${isHindi ? `वर्तमान: ${currentStreak} दिन` : `বর্তমান: ${currentStreak} দিন`}</span>
      </div>
      <div class="ms-grid ms-grid-sm">
        ${STREAK_MILESTONES.map(m => {
          const earned = bestStreak >= m.days;
          return `<div class="ms-badge ${earned ? 'earned' : 'locked'}">
            <div class="ms-badge-icon">${m.icon}</div>
            <div class="ms-badge-label">${isHindi ? m.labelHi : m.label}</div>
            ${earned ? '<div class="ms-check">✓</div>' : `<div class="ms-remain">${m.days - bestStreak} ${isHindi ? 'और' : 'বাকি'}</div>`}
          </div>`;
        }).join('')}
      </div>

      <!-- Time milestones -->
      <div class="ms-section-title">
        ${isHindi ? '⏱️ समय मील के पत्थर' : '⏱️ সময় মাইলস্টোন'}
        <span class="ms-section-sub">${secsToHMS(lifetimeSecs)}</span>
      </div>
      <div class="ms-grid ms-grid-sm">
        ${TIME_MILESTONES.map(m => {
          const earned = lifetimeSecs >= m.secs;
          const hrsLeft = Math.ceil((m.secs - lifetimeSecs) / 3600);
          return `<div class="ms-badge ${earned ? 'earned' : 'locked'}">
            <div class="ms-badge-icon">${m.icon}</div>
            <div class="ms-badge-label">${isHindi ? m.labelHi : m.label}</div>
            ${earned ? '<div class="ms-check">✓</div>' : `<div class="ms-remain">${hrsLeft}h ${isHindi ? 'और' : 'বাকি'}</div>`}
          </div>`;
        }).join('')}
      </div>

      <!-- Brahmacharya milestones -->
      <div class="ms-section-title">
        ${isHindi ? '🧘 ब्रह्मचर्य मील के पत्थर' : '🧘 ব্রহ্মচর্য মাইলস্টোন'}
        <span class="ms-section-sub">${isHindi ? `${bcDays} दिन` : `${bcDays} দিন`}</span>
      </div>
      <div class="ms-grid ms-grid-sm">
        ${BC_MILESTONES.map(m => {
          const earned = bcDays >= m.days;
          return `<div class="ms-badge ${earned ? 'earned' : 'locked'}">
            <div class="ms-badge-icon">${m.icon}</div>
            <div class="ms-badge-label">${isHindi ? m.labelHi : m.label}</div>
            ${earned ? '<div class="ms-check">✓</div>' : `<div class="ms-remain">${m.days - bcDays} ${isHindi ? 'और' : 'বাকি'}</div>`}
          </div>`;
        }).join('')}
      </div>

      <!-- Sankalpa milestones -->
      <div class="ms-section-title">
        ${isHindi ? '🙏 संकल्प मील के पत्थर' : '🙏 সংকল্প মাইলস্টোন'}
        <span class="ms-section-sub">${isHindi ? `${sankFulfilled} पूर्ण` : `${sankFulfilled} পূর্ণ`}</span>
      </div>
      <div class="ms-grid ms-grid-sm">
        ${SANKALPA_MILESTONES.map(m => {
          const earned = sankFulfilled >= m.count;
          return `<div class="ms-badge ${earned ? 'earned' : 'locked'}">
            <div class="ms-badge-icon">${m.icon}</div>
            <div class="ms-badge-label">${isHindi ? m.labelHi : m.label}</div>
            ${earned ? '<div class="ms-check">✓</div>' : `<div class="ms-remain">${m.count - sankFulfilled} ${isHindi ? 'और' : 'বাকি'}</div>`}
          </div>`;
        }).join('')}
      </div>

    </div>
  `;
}

function _renderJapMilestone(m, lifetimeCount, isHindi) {
  const earned = lifetimeCount >= m.count;
  const desc = CRORE_DESC[m.key];
  const hasDesc = !!desc;
  const pct = Math.min(100, Math.round((lifetimeCount / m.count) * 100));
  const remaining = m.count - lifetimeCount;

  const remainStr = remaining > 0 ? _fmtCountBig(remaining) : '';

  return `
    <div class="ms-jap-card ${earned ? 'earned' : 'locked'}" ${hasDesc ? `onclick="msToggleDesc('${m.key}')"` : ''}>
      <div class="ms-jap-top">
        <span class="ms-jap-icon">${m.icon}</span>
        <span class="ms-jap-label">${isHindi ? m.labelHi : m.label}</span>
        ${earned
          ? `<span class="ms-jap-earned-badge">✓ ${isHindi ? 'अर्जित' : 'অর্জিত'}</span>`
          : `<span class="ms-jap-remain">${isHindi ? `${remainStr} और` : `${remainStr} বাকি`}</span>`
        }
        ${hasDesc ? `<span class="ms-jap-arrow" id="ms-arr-${m.key}">▼</span>` : ''}
      </div>
      ${!earned ? `
        <div class="ms-jap-bar-wrap">
          <div class="ms-jap-bar" style="width:${pct}%"></div>
        </div>
        <div class="ms-jap-pct">${pct}%</div>
      ` : ''}
      ${hasDesc ? `
        <div class="ms-jap-desc" id="ms-desc-${m.key}" style="display:none">
          <p>${isHindi ? desc.hi : desc.bn}</p>
          <div class="ms-desc-credit">— ${isHindi ? 'गुरुदेव श्री हित प्रेमानंद गोविंद शरण जी महाराज' : 'গুরুদেব শ্রী হিত প্রেমানন্দ গোবিন্দ শরণ জী মহারাজ'}</div>
        </div>
      ` : ''}
    </div>
  `;
}

function msToggleDesc(key) {
  const desc = document.getElementById('ms-desc-' + key);
  const arr  = document.getElementById('ms-arr-' + key);
  if (!desc) return;
  const open = desc.style.display !== 'none';
  desc.style.display = open ? 'none' : 'block';
  if (arr) arr.textContent = open ? '▼' : '▲';
}

function _fmtCountBig(n) {
  if (n >= 10_000_000) return (n / 10_000_000).toFixed(1).replace(/\.0$/, '') + ' কোটি';
  if (n >= 100_000)    return (n / 100_000).toFixed(1).replace(/\.0$/, '') + ' লক্ষ';
  if (n >= 1_000)      return (n / 1_000).toFixed(1).replace(/\.0$/, '') + ' হাজার';
  return n.toLocaleString('en-IN');
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 5 — STATS RENDER
// ─────────────────────────────────────────────────────────────────────────────

let _statsMode = 'radha';

function statsInit() {
  statsRender();
}

function statsSetMode(mode) {
  _statsMode = mode;
  document.querySelectorAll('.st-mode-pill').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === mode));
  statsRender();
}

function statsRender() {
  const panel = document.getElementById('sadhana-panel-stats');
  if (!panel) return;

  const script = App.S.settings.script || 'bengali';
  const isHindi = script === 'hindi';
  const mode = _statsMode;

  // Build combined or single mode stats
  const modes = mode === 'all' ? ['radha', 'rv', 'names28'] : [mode];

  // ── Aggregate counts per date ──
  const allDates = new Set();
  modes.forEach(m => Object.keys(App.S.jap[m] || {}).forEach(d => allDates.add(d)));
  const datesSorted = [...allDates].sort();

  function getCount(d) {
    return modes.reduce((s, m) => {
      const r = (App.S.jap[m] || {})[d];
      return s + (r ? (m === 'names28' ? (r.cycles || 0) : (r.count || 0)) : 0);
    }, 0);
  }
  function getSecs(d) {
    return modes.reduce((s, m) => {
      const r = (App.S.jap[m] || {})[d];
      return s + (r ? (r.timeSecs || 0) : 0);
    }, 0);
  }

  const lifetimeCount = datesSorted.reduce((s, d) => s + getCount(d), 0);
  const lifetimeSecs  = datesSorted.reduce((s, d) => s + getSecs(d), 0);

  const today = TODAY();
  const todayCount = getCount(today);
  const todaySecs  = getSecs(today);

  // Best day
  let bestDay = 0, bestDayDate = null;
  datesSorted.forEach(d => {
    const c = getCount(d);
    if (c > bestDay) { bestDay = c; bestDayDate = d; }
  });

  // This week (last 7 days)
  const weekDates = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today + 'T00:00:00');
    d.setDate(d.getDate() - i);
    weekDates.push(d.toISOString().slice(0, 10));
  }
  const thisWeek = weekDates.reduce((s, d) => s + getCount(d), 0);

  // This month
  const ym = today.slice(0, 7);
  const monthDates = datesSorted.filter(d => d.startsWith(ym));
  const thisMonth = monthDates.reduce((s, d) => s + getCount(d), 0);

  // Daily average (over active days)
  const activeDays = datesSorted.filter(d => getCount(d) > 0).length;
  const dailyAvg = activeDays > 0 ? Math.round(lifetimeCount / activeDays) : 0;

  // Streak
  let currentStreak = 0, bestStreak = 0;
  if (mode === 'all') {
    // Use Radha for streak display in "all" mode
    const s = _calcStreaks('radha');
    currentStreak = s.current; bestStreak = s.best;
  } else {
    const s = _calcStreaks(mode);
    currentStreak = s.current; bestStreak = s.best;
  }

  // ── Last 7 days data ──
  const last7 = weekDates.map(d => ({ date: d, count: getCount(d), secs: getSecs(d) }));

  // ── Last 30 days data ──
  const last30 = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today + 'T00:00:00');
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    last30.push({ date: iso, count: getCount(iso), secs: getSecs(iso) });
  }

  // ── Last 12 months ──
  const last12 = [];
  const todayObj = new Date(today + 'T00:00:00');
  for (let i = 11; i >= 0; i--) {
    const d = new Date(todayObj);
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const ym2 = d.toISOString().slice(0, 7);
    const count = datesSorted.filter(dd => dd.startsWith(ym2)).reduce((s, dd) => s + getCount(dd), 0);
    const secs  = datesSorted.filter(dd => dd.startsWith(ym2)).reduce((s, dd) => s + getSecs(dd), 0);
    last12.push({ month: ym2, count, secs });
  }

  // ── Mode time breakdown (for pie-like) ──
  const modeSecs = {
    radha:   Object.values(App.S.jap.radha   || {}).reduce((s, r) => s + (r.timeSecs || 0), 0),
    rv:      Object.values(App.S.jap.rv      || {}).reduce((s, r) => s + (r.timeSecs || 0), 0),
    names28: Object.values(App.S.jap.names28 || {}).reduce((s, r) => s + (r.timeSecs || 0), 0),
  };
  const totalSecs = modeSecs.radha + modeSecs.rv + modeSecs.names28;

  const modeLabels = {
    radha:   { bn: 'রাধা', hi: 'राधा' },
    rv:      { bn: 'RV', hi: 'RV' },
    names28: { bn: '২৮ নাম', hi: '२८ नाम' },
  };

  panel.innerHTML = `
    <div class="st-wrap">

      <!-- Mode bar -->
      <div class="st-mode-bar">
        ${['radha','rv','names28','all'].map(m => `
          <button class="st-mode-pill ${_statsMode===m?'active':''}" data-mode="${m}" onclick="statsSetMode('${m}')">
            ${m === 'all' ? (isHindi ? 'सभी' : 'সব') : (isHindi ? modeLabels[m]?.hi : modeLabels[m]?.bn) || m}
          </button>
        `).join('')}
      </div>

      <!-- Stat cards -->
      <div class="st-cards">
        <div class="st-card">
          <div class="st-card-val">${_fmtCountBig(lifetimeCount)}</div>
          <div class="st-card-key">${isHindi ? 'जीवनकाल कुल' : 'সর্বকালীন মোট'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${secsToHMS(lifetimeSecs)}</div>
          <div class="st-card-key">${isHindi ? 'कुल समय' : 'মোট সময়'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${_fmtCountBig(todayCount)}</div>
          <div class="st-card-key">${isHindi ? 'आज' : 'আজ'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${secsToHMS(todaySecs)}</div>
          <div class="st-card-key">${isHindi ? 'आज का समय' : 'আজকের সময়'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${_fmtCountBig(bestDay)}</div>
          <div class="st-card-key">${isHindi ? 'सर्वश्रेष्ठ दिन' : 'সেরা দিন'}${bestDayDate ? `<br><span class="st-card-sub">${bestDayDate}</span>` : ''}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${currentStreak}<span class="st-card-unit">${isHindi ? 'दिन' : 'দিন'}</span></div>
          <div class="st-card-key">${isHindi ? 'वर्तमान स्ट्रीक' : 'বর্তমান ধারা'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${bestStreak}<span class="st-card-unit">${isHindi ? 'दिन' : 'দিন'}</span></div>
          <div class="st-card-key">${isHindi ? 'सर्वश्रेष्ठ स्ट्रीक' : 'সেরা ধারা'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${_fmtCountBig(thisWeek)}</div>
          <div class="st-card-key">${isHindi ? 'इस सप्ताह' : 'এই সপ্তাহ'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${_fmtCountBig(thisMonth)}</div>
          <div class="st-card-key">${isHindi ? 'इस माह' : 'এই মাস'}</div>
        </div>
        <div class="st-card">
          <div class="st-card-val">${_fmtCountBig(dailyAvg)}</div>
          <div class="st-card-key">${isHindi ? 'दैनिक औसत' : 'দৈনিক গড়'}</div>
        </div>
      </div>

      <!-- Chart: Last 7 days -->
      <div class="st-chart-title">${isHindi ? 'पिछले ७ दिन' : 'গত ৭ দিন'}</div>
      <div class="st-chart-wrap">
        ${_renderBarChart(last7.map(d => ({ label: d.date.slice(5), value: d.count })), 'chart-7d')}
      </div>

      <!-- Chart: Last 30 days -->
      <div class="st-chart-title">${isHindi ? 'पिछले ३० दिन' : 'গত ৩০ দিন'}</div>
      <div class="st-chart-wrap">
        ${_renderBarChart(last30.map(d => ({ label: d.date.slice(8), value: d.count })), 'chart-30d', true)}
      </div>

      <!-- Chart: Last 12 months -->
      <div class="st-chart-title">${isHindi ? 'पिछले १२ महीने' : 'গত ১২ মাস'}</div>
      <div class="st-chart-wrap">
        ${_renderBarChart(last12.map(d => ({ label: d.month.slice(5), value: d.count })), 'chart-12mo')}
      </div>

      <!-- Time split -->
      <div class="st-chart-title">${isHindi ? '⏱️ समय विभाजन' : '⏱️ সময় বিভাজন'}</div>
      <div class="st-time-split">
        ${['radha','rv','names28'].map(m => {
          const pct = totalSecs > 0 ? Math.round((modeSecs[m] / totalSecs) * 100) : 0;
          const colors = { radha: '#C8922A', rv: '#8B1A1A', names28: '#3A7BD5' };
          return `
            <div class="st-split-row">
              <div class="st-split-label">${isHindi ? modeLabels[m].hi : modeLabels[m].bn}</div>
              <div class="st-split-bar-wrap">
                <div class="st-split-bar" style="width:${pct}%;background:${colors[m]}"></div>
              </div>
              <div class="st-split-pct">${pct}%</div>
              <div class="st-split-time">${secsToHMS(modeSecs[m])}</div>
            </div>
          `;
        }).join('')}
      </div>

    </div>
  `;
}

function _renderBarChart(items, id, compact = false) {
  const maxVal = Math.max(...items.map(i => i.value), 1);
  const bars = items.map(item => {
    const pct = Math.round((item.value / maxVal) * 100);
    const formatted = item.value > 0 ? _fmtCountBig(item.value) : '';
    return `
      <div class="st-bar-col ${compact ? 'compact' : ''}">
        <div class="st-bar-tooltip">${formatted || '0'}</div>
        <div class="st-bar-body" style="height:${pct}%"></div>
        <div class="st-bar-label">${item.label}</div>
      </div>
    `;
  }).join('');
  return `<div class="st-bar-chart" id="${id}">${bars}</div>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 6 — WIRE INTO sadhanaSwitchTab
// ─────────────────────────────────────────────────────────────────────────────

const _s9SadhanaSwitchTab = sadhanaSwitchTab;
sadhanaSwitchTab = function(tab) {
  _s9SadhanaSwitchTab(tab);
  if (tab === 'milestones') milestonesRender();
  if (tab === 'stats')      statsRender();
};

// Also init in _initAppUI patch
const _s9InitAppUI = typeof _initAppUI === 'function' ? _initAppUI : null;
// Wire into the existing boot flow by patching after DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => {
  // Already booted — just init if sadhana tab is active
  setTimeout(() => {
    milestonesInit();
    statsInit();
    // Patch brahmaRender call to include daily card
    brahmaRender();
  }, 500);
});

// ═══════════════════════════════════════════════════════════════════════════════
// SESSION 10 CSS INJECTED INLINE
// ═══════════════════════════════════════════════════════════════════════════════

(function injectS10CSS() {
  const style = document.createElement('style');
  style.id = 'session10-styles';
  style.textContent = `

  /* ─── BRAHMACHARYA DAILY TRACKING ─── */
  .bc-daily-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 16px;
    margin: 0 0 12px 0;
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .bc-daily-title {
    font-size: 13px;
    color: var(--muted);
    font-weight: 600;
    letter-spacing: .05em;
    white-space: nowrap;
  }
  .bc-daily-status {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .bc-daily-ok-label {
    color: var(--green);
    font-size: 14px;
    font-weight: 600;
  }
  .bc-daily-broken-label {
    color: #E8B84B;
    font-size: 14px;
    font-weight: 600;
  }
  .bc-daily-count {
    background: rgba(232,184,75,.15);
    color: var(--gold-light);
    border-radius: 20px;
    padding: 2px 10px;
    font-size: 13px;
    font-weight: 700;
  }
  .bc-daily-mark-btn {
    background: var(--card);
    border: 1px solid var(--border);
    color: var(--cream);
    border-radius: 8px;
    padding: 6px 14px;
    font-size: 13px;
    cursor: pointer;
    white-space: nowrap;
    transition: background .2s;
  }
  .bc-daily-mark-btn:hover { background: var(--border); }

  /* Mark modal */
  .bc-mark-modal-overlay {
    position: fixed; inset: 0;
    background: rgba(0,0,0,.7);
    z-index: 1000;
    display: flex; align-items: flex-end; justify-content: center;
    padding-bottom: env(safe-area-inset-bottom, 0);
  }
  .bc-mark-modal {
    background: var(--surface);
    border-radius: 20px 20px 0 0;
    padding: 24px 20px 32px;
    width: 100%; max-width: 480px;
    border-top: 2px solid var(--border);
  }
  .bc-mark-modal-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--gold-light);
    margin-bottom: 8px;
    text-align: center;
  }
  .bc-mark-date {
    text-align: center;
    color: var(--muted);
    font-size: 13px;
    margin-bottom: 20px;
  }
  .bc-mark-current, .bc-mark-maintained {
    display: flex; align-items: center; gap: 12px;
    justify-content: center;
    margin-bottom: 16px;
  }
  .bc-mark-broken-badge {
    background: rgba(232,184,75,.15);
    color: var(--gold-light);
    border-radius: 20px;
    padding: 6px 14px;
    font-weight: 700;
    font-size: 15px;
  }
  .bc-mark-ok-badge {
    background: rgba(39,174,96,.15);
    color: var(--green);
    border-radius: 20px;
    padding: 6px 14px;
    font-weight: 700;
    font-size: 15px;
  }
  .bc-mark-count-display {
    font-size: 24px;
    font-weight: 800;
    color: var(--cream);
    font-family: 'Cinzel Decorative', serif;
  }
  .bc-mark-prompt {
    text-align: center;
    color: var(--muted);
    font-size: 15px;
    margin-bottom: 16px;
  }
  .bc-mark-actions {
    display: flex; gap: 10px; justify-content: center; margin-bottom: 16px;
  }
  .bc-mark-break-btn {
    background: rgba(192,57,43,.2);
    border: 1px solid rgba(192,57,43,.5);
    color: #E74C3C;
    border-radius: 10px;
    padding: 10px 24px;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
  }
  .bc-mark-add-btn {
    background: rgba(232,184,75,.15);
    border: 1px solid rgba(232,184,75,.3);
    color: var(--gold-light);
    border-radius: 10px;
    padding: 10px 20px;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
  }
  .bc-mark-undo-btn {
    background: rgba(255,255,255,.05);
    border: 1px solid var(--border);
    color: var(--muted);
    border-radius: 10px;
    padding: 10px 20px;
    font-size: 15px;
    cursor: pointer;
  }
  .bc-mark-close-btn {
    width: 100%;
    background: var(--card);
    border: 1px solid var(--border);
    color: var(--muted);
    border-radius: 10px;
    padding: 12px;
    font-size: 15px;
    cursor: pointer;
  }

  /* ─── MILESTONES ─── */
  .ms-wrap { padding: 8px 0 80px; }
  .ms-mode-bar {
    display: flex; gap: 8px;
    padding: 0 16px;
    margin-bottom: 16px;
    overflow-x: auto;
  }
  .ms-mode-pill {
    background: var(--card);
    border: 1px solid var(--border);
    color: var(--muted);
    border-radius: 20px;
    padding: 7px 16px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: all .2s;
  }
  .ms-mode-pill.active {
    background: var(--gold);
    border-color: var(--gold);
    color: #fff;
  }
  .ms-section-title {
    font-size: 13px;
    font-weight: 700;
    color: var(--muted);
    letter-spacing: .1em;
    text-transform: uppercase;
    padding: 12px 16px 8px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .ms-section-sub {
    background: rgba(200,146,42,.15);
    color: var(--gold-light);
    border-radius: 20px;
    padding: 2px 10px;
    font-size: 12px;
    font-weight: 600;
    text-transform: none;
    letter-spacing: 0;
  }
  .ms-grid {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 0 16px;
  }
  .ms-grid-sm {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
    gap: 8px;
  }
  /* Jap milestone cards (larger, expandable) */
  .ms-jap-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
    cursor: pointer;
    transition: border-color .2s, background .2s;
  }
  .ms-jap-card.earned {
    border-color: var(--gold-dim);
    background: rgba(200,146,42,.07);
  }
  .ms-jap-card.locked { opacity: .75; }
  .ms-jap-top {
    display: flex; align-items: center; gap: 8px;
  }
  .ms-jap-icon { font-size: 20px; }
  .ms-jap-label {
    font-size: 15px;
    font-weight: 700;
    color: var(--cream);
    flex: 1;
  }
  .ms-jap-earned-badge {
    background: rgba(200,146,42,.2);
    color: var(--gold-light);
    border-radius: 20px;
    padding: 2px 10px;
    font-size: 12px;
    font-weight: 700;
  }
  .ms-jap-remain {
    font-size: 12px;
    color: var(--muted);
  }
  .ms-jap-arrow {
    font-size: 11px;
    color: var(--muted);
    margin-left: 4px;
  }
  .ms-jap-bar-wrap {
    background: rgba(255,255,255,.07);
    border-radius: 4px;
    height: 4px;
    margin: 8px 0 4px;
    overflow: hidden;
  }
  .ms-jap-bar {
    background: var(--gold);
    height: 100%;
    border-radius: 4px;
    transition: width .5s ease;
  }
  .ms-jap-pct {
    font-size: 11px;
    color: var(--muted);
    text-align: right;
  }
  .ms-jap-desc {
    margin-top: 10px;
    padding: 10px;
    background: rgba(255,255,255,.04);
    border-radius: 8px;
    border-left: 3px solid var(--gold-dim);
  }
  .ms-jap-desc p {
    font-size: 13px;
    color: var(--cream);
    line-height: 1.6;
    margin: 0 0 6px;
    font-family: 'Hind Siliguri', sans-serif;
  }
  .ms-desc-credit {
    font-size: 11px;
    color: var(--gold-dim);
    font-style: italic;
  }
  /* Small badges (streak/time/bc/sankalpa) */
  .ms-badge {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 8px;
    text-align: center;
    transition: all .2s;
  }
  .ms-badge.earned {
    border-color: var(--gold-dim);
    background: rgba(200,146,42,.1);
  }
  .ms-badge.locked { opacity: .6; }
  .ms-badge-icon { font-size: 20px; margin-bottom: 4px; }
  .ms-badge-label { font-size: 11px; color: var(--cream); font-weight: 600; }
  .ms-check { color: var(--gold-light); font-size: 13px; font-weight: 800; margin-top: 4px; }
  .ms-remain { color: var(--muted); font-size: 10px; margin-top: 4px; }

  /* ─── STATS ─── */
  .st-wrap { padding: 8px 0 100px; }
  .st-mode-bar {
    display: flex; gap: 6px;
    padding: 0 16px;
    margin-bottom: 16px;
    overflow-x: auto;
  }
  .st-mode-pill {
    background: var(--card);
    border: 1px solid var(--border);
    color: var(--muted);
    border-radius: 20px;
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: all .2s;
  }
  .st-mode-pill.active {
    background: var(--gold);
    border-color: var(--gold);
    color: #fff;
  }
  .st-cards {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 0 16px;
    margin-bottom: 16px;
  }
  @media (min-width: 480px) { .st-cards { grid-template-columns: repeat(3, 1fr); } }
  @media (min-width: 768px) { .st-cards { grid-template-columns: repeat(4, 1fr); } }
  .st-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 12px 10px;
    text-align: center;
  }
  .st-card-val {
    font-size: 20px;
    font-weight: 800;
    color: var(--gold-light);
    font-family: 'Cinzel Decorative', serif;
    line-height: 1.1;
    word-break: break-word;
  }
  .st-card-unit {
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
    margin-left: 3px;
  }
  .st-card-key {
    font-size: 11px;
    color: var(--muted);
    margin-top: 4px;
    font-weight: 600;
    line-height: 1.3;
  }
  .st-card-sub {
    font-size: 10px;
    color: var(--gold-dim);
  }

  /* Bar charts */
  .st-chart-title {
    font-size: 13px;
    font-weight: 700;
    color: var(--muted);
    letter-spacing: .08em;
    text-transform: uppercase;
    padding: 12px 16px 6px;
  }
  .st-chart-wrap {
    padding: 0 16px;
    margin-bottom: 16px;
    overflow-x: auto;
  }
  .st-bar-chart {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 120px;
    padding-bottom: 20px;
    position: relative;
    min-width: 100%;
  }
  .st-bar-col {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    height: 100%;
    position: relative;
    min-width: 18px;
  }
  .st-bar-col.compact { min-width: 8px; }
  .st-bar-tooltip {
    position: absolute;
    top: -2px;
    font-size: 8px;
    color: var(--gold-light);
    white-space: nowrap;
    opacity: 0;
    transition: opacity .2s;
    pointer-events: none;
    z-index: 2;
  }
  .st-bar-col:hover .st-bar-tooltip { opacity: 1; }
  .st-bar-body {
    width: 100%;
    background: linear-gradient(to top, var(--gold), var(--gold-light));
    border-radius: 3px 3px 0 0;
    min-height: 2px;
    transition: height .4s ease;
  }
  .st-bar-label {
    position: absolute;
    bottom: -18px;
    font-size: 8px;
    color: var(--muted);
    white-space: nowrap;
    transform: rotate(-45deg);
    transform-origin: top left;
  }
  .st-bar-col.compact .st-bar-label { display: none; }

  /* Time split */
  .st-time-split {
    padding: 0 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 16px;
  }
  .st-split-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .st-split-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--cream);
    width: 70px;
    flex-shrink: 0;
  }
  .st-split-bar-wrap {
    flex: 1;
    background: rgba(255,255,255,.07);
    border-radius: 4px;
    height: 8px;
    overflow: hidden;
  }
  .st-split-bar {
    height: 100%;
    border-radius: 4px;
    transition: width .5s ease;
  }
  .st-split-pct {
    font-size: 12px;
    color: var(--muted);
    width: 36px;
    text-align: right;
  }
  .st-split-time {
    font-size: 12px;
    color: var(--gold-dim);
    width: 56px;
    text-align: right;
  }
  `;
  document.head.appendChild(style);
})();

// ═══════════════════════════════════════════════════════════════════════════════
// END SESSION 10
// ═══════════════════════════════════════════════════════════════════════════════
