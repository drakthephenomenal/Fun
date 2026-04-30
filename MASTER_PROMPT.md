# RADHA NAAM JAP — Master Prompt
# Paste this at the start of every new session. Then say "Build Session X".

---

## APP OVERVIEW
**App name:** Radha Naam Jap  
**Purpose:** Personal sadhana tracker for chanting Radha Naam, Radha Vallabh Sri Harivangsa, and 28 Names jap. Includes stotram reader, sankalpa tracker, brahmacharya tracker, milestones, stats, and Claude AI analysis.  
**Platform:** PWA (installable on Android, iOS, iPad, Desktop). Play Store via TWA later.  
**Existing Firebase project:** Yes — use existing project (user will add config).

---

## TECH STACK
- Plain HTML + CSS + Vanilla JS (no framework, no build tools)
- IndexedDB — single store `sadhana`, single key `state`
- Firebase Auth (Google + Apple + Zoho OAuth)
- Firestore (cloud sync)
- Claude API (Anthropic) for AI analysis
- Service Worker for offline PWA

---

## DESIGN SYSTEM (DO NOT CHANGE)
```
--bg:           #0D1B3E   dark navy blue (main background)
--surface:      #0D2137
--card:         #0A1628
--gold:         #C8922A   warm gold (primary accent)
--gold-light:   #E8B84B   highlight gold / yellow
--gold-dim:     #7A5A1A   muted gold
--cream:        #F5ECD7   text primary
--muted:        #9A8A70   text secondary
--blue-accent:  #4A90D9
--blue-bead:    #3A7BD5   mala dot blue
--red-mode:     #8B1A1A   RV mode icon
--blue-mode:    #1A3A8B   28 Names mode icon
--border:       #1A3A5C
--red:          #C0392B
--green:        #27AE60

Fonts:
  Counter:     Cinzel Decorative
  Hindi:       Tiro Devanagari Hindi
  Bengali:     Hind Siliguri (DEFAULT script)
  UI:          Inter
  Stotrams:    EB Garamond
```

---

## NAVIGATION (5 tabs)
Mobile/iPad: bottom tab bar  
Desktop: left sidebar  
Tabs: Jap · Calendar · Stotram · Sadhana · Settings

---

## JAP MODES
1. **Radha Naam** — Hindi: राधा नाम / Bengali: রাধা নাম — Gold circle icon "রা"/"रा"
2. **Radha Vallabh Sri Harivangsa (RV)** — Hindi: राधावल्लभ श्री हरिवंश / Bengali: রাধাবল্লভ শ্রী হরিবংশ — Maroon circle icon "হ"/"ह"
3. **28 Names** — Hindi: अष्टाविंशति नाम / Bengali: অষ্টাবিংশতি নাম — Blue circle icon "২৮"/"२८" — 28 names = 1 cycle (NO mala size)

---

## JAP COUNTER SCREEN (top to bottom)
1. **Brahma Muhurta block** (left) + **Sandhya Kal block** (right) — GPS-based
   - Brahma Muhurta: starts 96 min before sunrise, ends 48 min before sunrise (48 min window)
   - Sandhya Kal: starts 24 min before sunset, ends 24 min after sunset (48 min window)
   - Active window glows gold
2. **Mode switcher pills** — Radha Naam · RV · 28 Names
3. **Mode name** — Large Bengali/Hindi text in gold
4. **Timer row** — Mode icon circle + timer 00:00:00 + Pause button
5. **Mala beads** — Single horizontal line: 12 blue dots LEFT + 9 gold dots RIGHT (small, compact)
   - Blue beads: each = malaSize/12 taps. Gold beads: each = malaSize/9 taps. Together = 108 full mala
   - All flash on mala complete, then reset
6. **Progress cards** (2 side by side):
   - DAILY: progress bar, count/target, malas done
   - LIFETIME: progress bar, count/target, total malas
7. **Tap zone** — large invisible tap area, gold ripple on tap
8. **Undo button** — always visible, bottom right, never disappears

---

## TIMER ENGINE (critical — must be exact)
- Single instance per mode. Modes have independent time accumulation per day.
- Uses TIMESTAMPS not intervals — zero drift on background/screen off
- Auto-start: first tap starts timer for current mode
- Auto-pause: no tap for N seconds (default 6, user-adjustable 3–15s) → auto-pause
- Background: on return, check `now - lastTap`. If < autoPauseSecs → resume. If >= → paused at lastTap+autoPauseSecs
- Manual pause button always available
- Switching mode → pauses current mode timer, loads new mode's today time
- Time stored per day per mode: `jap.radha['YYYY-MM-DD'].timeSecs` etc.

---

## DATA MODEL (IndexedDB `state` key + Firestore mirror)
```json
{
  "settings": {
    "script": "bengali",
    "vibration": true,
    "sound": true,
    "autoPauseSecs": 6,
    "keepScreenOn": false,
    "malaSize": { "radha": 108, "rv": 108 },
    "dailyTarget": { "radha": 0, "rv": 0, "names28": 0 },
    "lifetimeTarget": { "radha": 0, "rv": 0, "names28": 0 }
  },
  "jap": {
    "radha":   { "YYYY-MM-DD": { "count": 0, "timeSecs": 0, "malaLog": [] } },
    "rv":      { "YYYY-MM-DD": { "count": 0, "timeSecs": 0, "malaLog": [] } },
    "names28": { "YYYY-MM-DD": { "cycles": 0, "nameProgress": 0, "timeSecs": 0 } }
  },
  "sankalpas": [],
  "brahmacharya": { "currentStart": null, "target": null, "history": [], "dailyLog": { "YYYY-MM-DD": { "broken": true, "count": N } } },
  "stotrams": { "custom": [], "readLog": {} },
  "currentMode": "radha",
  "lastModified": {}
}
```

---

## SYNC ARCHITECTURE (critical)
- **Firestore = master. IndexedDB = cache only.**
- **On sign-in:** (1) cancel pending ops (2) WIPE IndexedDB (3) pull from Firestore (4) write to IDB (5) start listener
- **On sign-out:** (1) cancel all pending pushes (2) stop listener (3) WIPE IndexedDB (4) clear memory (5) show sign-in
- **On change:** write IDB immediately → debounced Firestore push (3s) with retry
- **Conflict resolution:** counts = higher value wins. time = sum. settings = latest timestamp.
- **Offline:** full functionality. Queue changes. Push on reconnect.

---

## BACKUP SYSTEM (3 layers)
1. **Firestore** — live real-time sync (always on)
2. **Google Drive** — auto-backup at 12:00 AM daily + manual backup/pull buttons. Keeps 7 rolling daily files.
3. **Local JSON** — manual export to device / import from device

---

## AUTH
- Apple Sign-In (Firebase) — white button, MUST appear first per Apple guidelines
- Google Sign-In (Firebase)
- Zoho Sign-In (Firebase custom OAuth)

---

## CALENDAR TAB
- Monthly heatmap (intensity by count, gold colours)
- Mode toggle: Radha · RV · 28 Names
- Streak display: current + best
- Tap any date → bottom sheet: all counts + all times per mode + combined total time + Edit button
- Manual day editor: edit any day's count/time + reason field → stored in audit log

---

## STOTRAM TAB
- Library: cards with title, language tag, favourite star. Filter: All/Favourites/Custom
- **Sloka-by-sloka reader** — slokas split by blank line (`\n\n`). One sloka at a time.
- Navigation: swipe left/right OR tap right/left half OR arrow buttons
- Progress bar at bottom showing position (e.g. 3/12)
- Last sloka: "Complete 🙏" button → marks as read today
- Scripture aesthetic: EB Garamond, dark bg, cream text — no yellow/blue styling
- Font size adjustable (persists)
- Default script: Bengali (user can switch in Settings)
- Custom stotrams: add/edit/delete with blank-line sloka separation

---

## SADHANA TAB (4 sub-tabs)

### Sankalpa
- Create: wish description (private, never sent to Firestore/Claude), target cycles, start date
- Active sankalpa: progress bar, cycles done/target, % , estimated completion at current pace
- Add/deduct cycles with reason field
- Queue (drag to reorder), archive of completed sankalpas

### Brahmacharya
- Days count (large gold), weeks/months, progress bar toward target
- Calendar strip (last 60 days)
- Milestones: 7/21/40/90/180/365 days
- Reset: requires typed "RESET" confirmation, archives old streak

### Milestones
- Jap milestones (per mode): 1K/5K/10K/25K/50K/1L/5L/10L/1Cr/2Cr...13Cr
- **For 1Cr–13Cr: include Gurudev Sri Hit Premanand Govind Sharan Ji Maharaj's exact descriptions of the fruits of that jap (from existing app)**
- **Language switch: Hindi/Bengali on milestone descriptions (same as existing app)**
- Streak: 7/21/30/100/365 days. Time: 10h/50h/100h/500h/1000h. Brahmacharya: 7/21/40/90/180/365 days. Sankalpa: 1/3/5/10 fulfilled.
- Earned: gold border + date. Unearned: dimmed + "X more to go"

### Stats
- Mode toggle: Radha · RV · 28 Names · All Combined
- Cards: lifetime total, lifetime time, best day, streak, this week, this month, daily avg
- Charts: last 7 days (bar), last 30 days (bar), last 12 months (bar), time split (pie)
- **Claude AI button** → bottom sheet chat. Context sent: counts, times, streaks, brahmacharya days, sankalpa progress %. Sankalpa wish text NEVER sent.

---

## SETTINGS TAB
- Account: Google/Apple/Zoho, sign out with warning
- Display: Script (Bengali/Hindi), stotram font size, keep screen on
- Counter: mala size (Radha/RV), daily targets, lifetime targets, vibration, sound, auto-pause slider
- Notifications: daily reminder time, milestone alerts
- Backup: Google Drive status/backup now/pull, local export/import, force Firestore sync, audit log
- **Share App:** Web Share API button (copy link on desktop)
- Claude API key input (local only, never synced)
- About: version

---

## RESPONSIVE BREAKPOINTS
- Mobile < 768px: bottom tab bar
- iPad/Tablet 768–1200px: left rail nav (80px wide)
- Desktop > 1200px: full left sidebar (200px wide)

---

## SESSION BUILD ORDER
- **Session 1** ✅ DONE — Foundation: design system, IndexedDB, navigation, counter UI skeleton, timer engine, Brahma Muhurta/Sandhya Kal, mala beads, progress cards, settings UI
- **Session 2** — Firebase Auth: Google + Apple + Zoho sign-in, sign-out with wipe, account display
- **Session 3** — Counter polish: count display improvements, mala completion animation, 28-names cycle UI
- **Session 4** ✅ DONE — Timer polish: background handling, session state persistence, mode time loading
- **Session 5** ✅ DONE — Firestore sync: push/pull, account isolation, real-time listener, conflict resolution, offline queue, local JSON export/import
- **Session 6** ✅ DONE — Calendar: heatmap, day detail sheet, manual editor, audit log
- **Session 7** ✅ DONE — Stotrams: library, sloka reader, swipe nav, font size, read tracking, custom add
- **Session 8** ✅ DONE — Sankalpa: create/edit, progress, add/deduct cycles, queue, archive
- **Session 9** ✅ DONE — Brahmacharya: display, milestones, reset with history
- **Session 10** ✅ DONE — Milestones: Jap (1K→13Cr with Gurudev descriptions), Streak/Time/BC/Sankalpa badges; Stats: lifetime cards, 7d/30d/12mo bar charts, time-split. Brahmacharya daily tracking: mark break + count, auto-maintained days (session10_engine.js)
- **Session 11** — Claude AI integration: context builder, API call, chat UI
- **Session 12** — Backup: Google Drive midnight + manual, local JSON, audit log viewer
- **Session 13** — Notifications, keep-screen-on, offline banner, PWA polish
- **Session 14** — Play Store: Bubblewrap TWA, assetlinks.json

---

## IMPORTANT RULES (never break these)
1. One IndexedDB store, one `state` key — never create additional stores
2. Sign-out ALWAYS wipes IndexedDB before Firebase signOut()
3. Sign-in ALWAYS wipes IndexedDB before loading from Firestore
4. Never push to Firestore during sign-out or before sign-in is confirmed
5. Timer uses timestamps, never setInterval for time accumulation
6. Sankalpa wish descriptions NEVER go to Firestore or Claude API
7. 28 Names has NO mala size — 28 names = 1 cycle, always
8. Default script is Bengali
9. Apple Sign-In button MUST appear first in auth UI
10. Do not change the colour scheme — navy + gold is intentional and fixed
