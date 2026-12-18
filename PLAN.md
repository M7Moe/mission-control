# Mission Control: technical plan

Single-user, local-first PWA. Vanilla HTML/CSS/JS, native ES modules, no build step.

## Run
- `node tools/serve.mjs` → http://localhost:5173
- `node --test tests/` → unit tests (pure logic in `js/core/` is DOM-free and runs in Node)
- `node tools/shoot.mjs` → Playwright screenshots into `screenshots/`

## File tree
```
index.html                 app shell (sidebar / tab bar, quick-add, screen root, fx layer)
manifest.webmanifest
sw.js                      offline cache (cache-first app shell, versioned)
icons/                     icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
css/
  tokens.css               design tokens (see DESIGN.md), stat colors, themes
  base.css                 reset, layout shell, typography, starfield
  components.css           panels, buttons, rings, chips, bars, modals, toasts
  screens.css              per-screen layout
js/
  app.js                   boot: store.init → day rollover → router → render
  router.js                hash router (#/today, #/habits, …), unlock-gated
  store.js                 THE data interface (UI only talks to this)
  db.js                    IndexedDB adapter (swap for Supabase adapter later)
  clock.js                 now()/today() with dev time-travel offset
  events.js                tiny pub/sub bus for fx ("xp", "levelup", "unlock", …)
  core/                    PURE logic, no DOM, unit tested
    dates.js  xp.js  habits.js  quit.js  quests.js  parser.js
    unlocks.js  loot.js  chapters.js  rng.js
  actions.js               user intents → store writes + xpEvents + fx events
  ui/
    h.js                   DOM helper h(tag, props, ...children)
    fx.js                  particles, xp fly-to-bar, screen shake, full-screen moments
    sound.js               Web Audio synth (tick, chime, levelup, boom), mute aware
    widgets.js             ring, bar, heatmap, radar, sparkline, modal, toast, sheet
  screens/
    today.js habits.js habit-edit.js quit.js urge.js tasks.js focus.js
    character.js review.js halloffame.js inventory.js goals.js settings.js
  dev.js                   ?dev=1 panel: unlock all, add XP, time travel, simulate history
tests/*.test.js            node:test
tools/serve.mjs shoot.mjs make-icons.mjs
```

## Data model (IndexedDB `mission-control`, one object store per collection, keyPath `id`)
All records: `id` (string uid), `createdAt` (ms). Day keys are local `YYYY-MM-DD`.

| Collection | Shape |
|---|---|
| habits | `{id,title,stat,difficulty:1-3,schedule:{type:'daily'}\|{type:'days',days:[0-6]}\|{type:'weekly',times:n},plan:{after,will,where},startDay,status:'active'\|'archived'\|'graduated',graduatedDay?,order}` |
| habitLogs | `{id:"<habitId>:<day>",habitId,day,ts}` (existence = done) |
| quitHabits | `{id,title,stat,startTs,status}` |
| relapses | `{id,quitId,ts,note}` |
| urgeLogs | `{id,quitId,ts,day,intensity,rodeOut:bool,tags:[],place,feeling}` |
| tasks | `{id,title,stat,priority:1-3,due?,done,doneTs?,subtasks:[{id,title,done,doneTs}],boss?:{hp,maxHp,defeatedTs?}}` (subtasks embedded; boss = flag on task) |
| quests | `{id:<day>,day,items:[{id,type,target,xp,label,claimed}],bonusClaimed,welcomeBack?}` |
| focusSessions | `{id,ts,day,minutes,taskId?,stat,completed}` |
| xpEvents | append-only ledger `{id,ts,day,amount,stat?,source,refId?,key?,voids?}`; level, stats, season XP all DERIVED |
| unlocks | `{id:<featureKey>,seenTs}` (which unlock cinematics were shown; availability derived from level) |
| inventory | `{id:<lootId>,ts,equipped?}` |
| chapters | `{id:<mondayDay>,focusHabitIds:[],reviewedTs}` |
| seasons | `{id:'YYYY-MM',name,accent}` (deterministic from month, stored when first seen) |
| journal | `{id:<day>,day,text,mood:1-5}` |
| goals | `{id,title,stat,target,linkedHabitIds,linkedTaskIds,done}` |
| achievements | `{id:<achKey>,ts}` |
| settings | key/value records `{id:key,value}` |

`store.js` loads every collection into memory at boot (single user, small data) and writes through to IDB. Reads are synchronous from the cache, writes are async. `store.subscribe(fn)` notifies after writes. A future Supabase adapter only has to implement `db.js`'s `loadAll / put / remove / clear`.

## Core rules (see js/core)
- **Level curve**: XP from level L→L+1 = `round(100·L^1.5)`. L2=100, L3=383, L4=903, L5=1.7k, L10≈11k cumulative.
- **Habit Strength**: per due unit, done → `s += 0.0444·(1−s)` (≈95% after 66 dones); miss → `s *= 0.96`; shielded → unchanged. Graduation at s ≥ 0.95.
- **Never miss twice**: miss 1 (unshielded) → cracked; consecutive miss 2 → broken (streak 0). Today is pending, never a miss.
- **Shields**: +1 every 7 consecutive dones in a run, max 3, auto-consumed on a miss.
- **Weekly habits**: units are weeks; a short week counts as a miss.
- **XP is never removed.** Undoing an accidental tap the same day voids that one event.

## Phases
0 docs · 1 shell+design+store+PWA · 2 engine+habits · 3 Today · 4 quit+urge · 5 tasks+bosses+quests · 6 focus · 7 unlocks+levelups+dev · 8 chapter review · 9 SHOULD · 10 test+screenshots+checklist · 11 deploy
