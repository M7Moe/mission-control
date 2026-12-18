# Checklist against the brief

Status: ✅ done · 🟡 partial · ❌ not done. "Verified" means it was exercised by an automated test or script (see "How it was verified" at the bottom).

## Stack
| Item | Status | Notes |
|---|---|---|
| Vanilla HTML/CSS/JS, ES modules, no framework/build/Tailwind | ✅ | Runs from any static server |
| IndexedDB local-first + `navigator.storage.persist()` | ✅ | `js/db.js`, called in `store.init()` |
| Export / Import JSON backup + 14-day nudge | ✅ | Settings; the nudge is a toast in `app.js`. Round-trip tested by the Settings builder |
| One `store.js` interface (Supabase-ready) | ✅ | UI never touches IDB; an adapter only needs `loadAll/put/putMany/remove/clear` |
| PWA: manifest, SW offline cache, apple-touch-icon, standalone, safe areas, 100dvh, 16px inputs, no rubber-band | ✅ | Verified offline boot (`tools/verify-offline.mjs`) |
| Mobile-first + real desktop layout | ✅ | Sidebar + 3-column dashboard at ≥900px. Screenshots in `screenshots/` |
| Web Audio synth sounds + mute; no external fonts/CDNs | ✅ | `js/ui/sound.js`. System font stack (see DECISIONS #1) |

## Research mechanics
| Item | Status | Notes |
|---|---|---|
| Habit Strength % on an automaticity curve, misses lower it but don't reset it | ✅ | Unit tested (66 dones → 95%) |
| Graduation ~95% → ceremony → Hall of Fame | ✅ | Verified with simulated history |
| If-then plan on creation, shown on the card | ✅ | Habit editor + card. Verified in e2e |
| Forgiving streaks: never miss twice (cracked → broken) | ✅ | Unit tested (daily, specific days, weekly) |
| Shields: 1 per 7-day run, max 3, auto-protect | ✅ | Unit tested |
| Never take XP away | ✅ | Append-only ledger. Same-day undo voids that tap only (DECISIONS #5) |
| "Welcome back" quest with bonus XP after a gap | ✅ | Verified with a simulated 5-day absence |
| Progressive unlocks with unlock cinematic | ✅ | L1→L10 table in `core/unlocks.js`. Locked modules are teased with their level |
| Variable-reward loot (cosmetic only) | ✅ | Unlocks at L8. Accents, skins, backgrounds, titles, sound packs |
| Fresh starts: Monday Chapter + monthly Season | ✅ | Season name + accent every month. The season XP track unlocks at L10 |
| One-tap check, no confirmations | ✅ | |
| Quick add natural text parser | ✅ | `quit:`, `task:`, `boss:`, `#stat`, `!high`, `tmrw`, weekdays, `3x/week`, `every mon wed`. Unit tested |
| Today opens instantly with nothing to set up | ✅ | Onboarding lives inside Today |
| Quit: live clean timer, best run, days free this season | ✅ | |
| "I have an urge" → ~90 s Urge Surf with wave + breathing → "Did you ride it out?" → XP | ✅ | Verified in e2e |
| Trigger logging + top triggers in the weekly review | ✅ | |
| Relapse resets the counter but keeps history/best/total, with neutral copy | ✅ | |
| Life Stats (renameable/addable), XP feeds level + stat, radar character sheet, "who I'm becoming" feedback | ✅ | Character sheet at L6. Rename in Settings and on the Character sheet |

## MUST features
| Item | Status | Notes |
|---|---|---|
| Today / Command Center HUD | ✅ | Greeting, level/XP bar, habits, tasks, quit timers, quests, chapter/season |
| Habits: create/edit/archive, daily / X per week / specific days, plan, stat, difficulty, strength, streak + shields, year heatmap, graduation + Hall of Fame | ✅ | |
| Quit habits (section 5) | ✅ | |
| Tasks: quick add, priority, due, subtasks, Boss (HP bar, hits, defeat animation, big XP) | ✅ | Verified in e2e |
| Daily quests: 3/day from your own data, bonus for all 3 | ✅ | Deterministic per day. Unit tested |
| Focus timer: customizable, XP per session, linked to a task/stat | ✅ | Survives navigation and reloads |
| XP / levels / stats: curve, full-screen level-up, radar | ✅ | |
| Progressive unlock system | ✅ | |
| Weekly Chapter review | ✅ | Recap, best habit, strength changes, triggers, journal, pick focus. Verified |
| Settings: rename stats, sound, reduced motion, export/import, reset | ✅ | Plus themes (L5) and the dev panel |
| `?dev=1` dev toggle: unlock all + simulate past days | ✅ | Unlock all, +XP, time travel, simulate 45/90 days or a 5-day absence |

## SHOULD features
| Item | Status | Notes |
|---|---|---|
| Loot drops + cosmetics inventory | ✅ | |
| Monthly Seasons + season track | ✅ | |
| Goals linked to habits/tasks with progress | ✅ | Unlocks at L9 |
| Quick journal + mood, shown in the review | ✅ | Unlocks at L3 |
| Achievements (meaningful) | ✅ | 14 commendations, retroactive, no spam |
| Local notifications structure | 🟡 | `js/notify.js` (permission, notify, in-session reminders). No server push, as the brief asked. Not wired to a settings toggle yet |

## Constraints
| Item | Status | Notes |
|---|---|---|
| No login/backend/analytics/external calls | ✅ | |
| No guilt: no XP loss, no red FAILED, missed = calm grey | ✅ | Overdue tasks are amber, relapses are grey |
| No nagging modals / fake urgency | ✅ | Only toasts. The chapter prompt is a card, not a modal |
| Fast: first paint < 1s, 60fps, prefers-reduced-motion | 🟡 | Measured on the live site in desktop Chrome with mobile emulation. Repeat launch (from the SW cache, which is how a home-screen app opens): **FCP 24 ms, interactive in ~0.45 s**. The very first visit over the network: FCP ~2.3 s. Animation is transform/opacity only and reduced motion is handled. Not measured on a physical iPhone |

## How it was verified
- `npm test`: 33 unit tests, all passing (engine, parser, quests, dates across 5 time zones and DST).
- `node tools/e2e.mjs`: fresh install → habit with plan → one tap → XP fly → level up + unlock → quit → urge surf → boss → defeat. Passing, no page errors.
- `node tools/verify-history.mjs`: graduation ceremony, Hall of Fame, heatmap, Chapter review, welcome back. Passing.
- `node tools/verify-offline.mjs`: manifest, icons, SW install, offline boot + navigation. Passing.
- `node tools/shoot.mjs`: every screen at 390×844 and 1440×900, no page errors. Images in `screenshots/`.

## Known gaps
- The app hasn't been tested on a physical iPhone, only in Chrome's mobile emulation.
- A focus block that finishes while you're on another screen is logged when you next open Focus.
- The quit/urge and focus screens use the full desktop width (`narrow:false`) on purpose.
