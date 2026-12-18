# MISSION CONTROL — overnight build brief

You are building this unattended overnight. Do NOT stop to ask me questions. When something is ambiguous, pick the option that best serves the Goal below, write the choice + reason in `DECISIONS.md`, and keep going. Commit to git after every phase.

---

## Goal
Build **Mission Control**: my personal, single-user life command center — habits, quit-habits, tasks, focus, goals, XP and levels all packed into ONE place. It runs as a web app that I add to my iPhone home screen (PWA), and also works on my MacBook browser.

The real problem it must solve: **I've built many productivity apps and deleted almost all of them.** The pattern is always the same: days 1–7 are exciting, then the novelty dies, I miss a few days, feel guilty, and stop opening it. Every design decision should fight that curve. "Looks cool on day 1" is not enough; it must still feel alive on day 40.

## Context
- Only user: me. No accounts, no login, no multi-user anything.
- I'm a dev (HTML/CSS/JS, React, Supabase, C#), so code quality matters and I'll extend it later.
- I like space, sci-fi HUDs, games (Valorant), and things that feel "alive". I hate boring, flat, corporate to-do apps.

## Stack (fixed, don't debate it)
- Vanilla HTML + CSS + JavaScript with native ES modules. **No framework, no build step, no Tailwind.** Must run by opening it from a static server.
- Data: **local-first in IndexedDB** (small wrapper module). Call `navigator.storage.persist()`. Include **Export / Import JSON backup** in Settings, plus a gentle "back up?" nudge every 14 days.
- Design the data layer behind one `store.js` interface so I can add Supabase sync later without touching the UI.
- PWA: `manifest.webmanifest`, service worker with offline cache, `apple-touch-icon` (generate an icon as SVG→PNG), `display: standalone`, iOS safe-area insets (`env(safe-area-inset-*)`), `100dvh`, inputs at 16px+ so iOS doesn't zoom, no rubber-band scroll on the shell.
- Mobile-first (iPhone ~390×844), but it must also look good on a laptop screen (wider layout, not a stretched phone).
- Sound effects via Web Audio (synthesized, no audio files), with a mute toggle. No external fonts or CDNs needed offline — bundle fonts locally or use a good system stack.

---

## The research this app is built on (apply it, don't just mention it)

1. **Habits take ~66 days on average to become automatic, with a huge range (18 to 254 days)** (Lally et al., 2010). So:
   - Each habit has a **Habit Strength %** that grows along an automaticity curve (fast early, slows near the top), instead of only a streak. A missed day lowers strength a bit, but doesn't reset it to zero.
   - When strength reaches ~95% (around day 66+, but driven by real data), the habit **graduates**: a ceremony animation, then it moves to a **Hall of Fame**. That's the long-term "final boss".
   - Habits need a **cue**: creating a habit asks for an **if-then plan**: "After I ___, I will ___ (at/in ___)". Show the plan on the habit card. (If-then plans / implementation intentions have a medium-to-large effect on goal attainment in meta-analyses.)

2. **Streaks backfire when breaking them is catastrophic.** People start caring about the streak more than the activity, and when a long streak breaks they often quit the app entirely. So:
   - Streaks exist, but are **forgiving**: rule = **"never miss twice"**. One missed day = streak "cracked" (shown visually), not broken. Two in a row = broken.
   - **Shields**: earn 1 shield per 7-day run (max 3). A shield auto-protects a day.
   - **Never take XP away.** No punishment mechanics. Missing days only slows Habit Strength.
   - Coming back after a gap gets a **"Welcome back" quest** worth bonus XP. Re-entry must feel good, never shameful. (This is THE moment I usually quit.)

3. **Novelty fades in weeks 2–6.** That's when most people abandon habit apps. So the app itself must keep changing:
   - **Progressive unlocks**: the app starts minimal (Today + Habits). Each level unlocks a new module, theme, or mechanic, with an unlock cinematic. Suggested order (tune it): L2 Quit habits → L3 Focus timer → L4 Quests/Bosses → L5 Themes → L6 Skill tree → L7 Weekly review insights → L8 Loot/cosmetics → L10 Seasons. That keeps the "what's next?" pull going for weeks AND keeps setup cost low on day 1.
   - **Variable rewards**: completing things has a small random chance to drop **loot** (cosmetic only: card skins, accent colors, background effects, titles, sound packs). Variable > fixed for keeping things interesting.
   - **Fresh starts**: people act more on goals right after "temporal landmarks" like a new week, month or semester. So every **Monday = new "Chapter"** (weekly recap + choose 1–3 focus habits for the week), every **month = new "Season"** with a season name, a season XP track and a fresh visual accent.

4. **Low friction or it dies.** Self-tracking gets abandoned mostly because tracking is "a hassle". So:
   - Checking a habit = **one tap** from the home screen. No confirmation dialogs.
   - **Quick add**: one input that parses natural text: `read 20 min daily #mind`, `quit: doomscroll`, `task: finish physics hw tmrw !high`.
   - Opening the app shows **Today** instantly with nothing to set up.

5. **Quit-habits (breaking bad habits) work differently from build-habits.**
   - Each quit-habit shows a **clean-time counter** (live d/h/m), best run, and a total "days free this season".
   - A big **"I have an urge"** button opens an **Urge Surf** screen: a ~90-second animated wave (rise → peak → fall) with a breathing guide and the text "urges peak and pass whether you act on them or not". At the end: "Did you ride it out?" Riding it out gives XP. **Reward resisting urges, not just clean days.** (Urge surfing research: it may not reduce the urge itself, but it changes how you respond to it.)
   - Log the **trigger** (time, place, feeling, quick tags). Weekly review shows the top triggers.
   - A relapse resets the clean-time counter but keeps the history, best run and total. Message is neutral and forward-looking, no guilt copy.

6. **Rewards should mean something, not just be points.** Give XP real meaning: every habit/task belongs to a **Life Stat** (e.g., MIND, BODY, CRAFT, SPIRIT, SOCIAL; let me rename/add). XP feeds both my overall level and that stat, shown as an RPG **character sheet** with a radar chart. The feedback should say *who I'm becoming* ("BODY +12: 9 workouts this month") rather than just "+50 XP".

---

## Features (the "everything packed in one center")

**MUST (v1, tonight):**
- **Today / Command Center (home)**: greeting + date, level & XP bar, today's habits (one-tap), today's tasks, quit-habit clean timers, daily quests, current Chapter/Season. It should look like a mission HUD.
- **Habits**: create/edit/archive, daily or X-times-per-week or specific days, if-then plan, life stat, difficulty (affects XP), Habit Strength %, forgiving streak + shields, year heatmap (GitHub style), graduation + Hall of Fame.
- **Quit habits**: everything in section 5.
- **Tasks**: quick add, priority, due date, subtasks. Big tasks can be turned into a **Boss**: subtasks = hits, a boss HP bar, defeat animation, big XP.
- **Daily quests**: 3 auto-generated per day from my own data (e.g., "complete 3 habits", "one focus session", "ride out an urge"). Bonus for all 3.
- **Focus timer**: Pomodoro-style, customizable, XP per completed session, linked to a task or stat.
- **XP / levels / stats**: level curve that's fast early and slower later, level-up full-screen moment, character sheet with radar chart.
- **Progressive unlock system** (section 3).
- **Weekly Chapter review** on Mondays (or when I first open it in a new week): what I did, best habit, strength changes, top urge triggers, then pick the focus for the new week.
- **Settings**: rename stats, sounds on/off, reduced motion, export/import, reset.

**SHOULD (if time remains, in this order):**
- Loot drops + cosmetics inventory
- Monthly Seasons with season track
- Goals (long-term) linked to habits/tasks, with progress
- Quick journal: one line per day + mood, shown in the review
- Achievements/badges (keep them meaningful, not spammy)
- Optional local notifications where supported. (Don't build server push tonight; just structure the code so it can be added.)

## Constraints / Don'ts
- No login, no backend, no analytics, no external API calls.
- No guilt mechanics: no XP loss, no red "FAILED" states, no shaming copy. Missed = calm, neutral grey.
- No dark patterns that would be annoying *to me* (fake urgency, nagging modals).
- Don't make every screen visible on day 1. Progressive unlock is a core feature, not a bonus. Add a hidden dev toggle in Settings (`?dev=1`) to unlock everything and to simulate past days, so features can be tested.
- Keep it fast: first paint < 1s on a phone, smooth 60fps animations, respect `prefers-reduced-motion`.

## Style: be bold, I trust you
I'm not giving design specs on purpose. Be creative. Direction:
- **Dark, deep-space mission-control HUD.** Near-black base with depth (subtle starfield / nebula gradient that slowly drifts; it can get richer as I level up, so the app visibly "evolves").
- **One accent color per Life Stat**, used consistently everywhere (cards, rings, radar chart, heatmaps).
- Glass/HUD panels with fine borders, tasteful glow, monospace numerics for timers/XP (tabular numbers), a strong display font for headings.
- **Micro-interactions are the dopamine:** checking a habit = satisfying ring fill + particle burst + synth "tick"; XP numbers fly to the bar; level-up = full-screen moment; boss defeat = screen shake + explosion; graduation = special ceremony. Use spring/eased motion, never linear.
- Bottom tab bar on mobile (thumb zone), sidebar on desktop.
- Clean, not cluttered: dense with info but with clear hierarchy. It should feel like a game UI from a 2025–2026 AAA title, not a Bootstrap dashboard.
- Before building the UI, load your `frontend-design` skill if you have it, and write a short design system (`DESIGN.md`: colors, type scale, spacing, radii, motion tokens, as CSS custom properties) and stick to it.

## How to work overnight
1. **Plan**: write `PLAN.md` (architecture, file tree, data model, phase list). Data model must cover: habits, habitLogs, quitHabits, urgeLogs, relapses, tasks, subtasks, bosses, quests, focusSessions, xpEvents (append-only ledger; derive level/stats from it), unlocks, loot/inventory, chapters, seasons, settings.
2. **Build in phases**, committing after each: (1) shell + design system + store + PWA, (2) habits + XP engine, (3) Today dashboard, (4) quit-habits + urge surf, (5) tasks + bosses + quests, (6) focus timer, (7) unlock system + level-ups, (8) weekly chapter review, (9) SHOULD list.
3. **Test it for real**: write unit tests for the pure logic (XP curve, habit strength, never-miss-twice streaks, shields, quest generation, quick-add parser, date handling across midnight/time zones). Then run the app with Playwright at iPhone 14 viewport and desktop 1440px. Click through every flow, take screenshots into `/screenshots`, look at them, and fix what looks off. Use the dev toggle to simulate 30+ days of history and check heatmaps, graduation and the weekly review with real-looking data.
4. **Self-review pass at the end**: re-read this brief and tick every MUST in `CHECKLIST.md` (done / partial / not done + why).
5. **README.md**: how to run locally, how to deploy free to GitHub Pages or Netlify (HTTPS is required for the iPhone home screen and the service worker), and how to "Add to Home Screen" on iPhone.

## Done when
- Served from a static server, the app installs to an iPhone home screen, opens standalone, and works offline.
- From a fresh install I can: add a habit with an if-then plan, check it in one tap, see XP fly into the bar, level up and unlock a new module, add a quit-habit, run an urge surf, and create a boss task and beat it.
- With simulated history, heatmaps, Habit Strength, never-miss-twice streaks, shields, graduation and the Monday Chapter review all work correctly. Unit tests pass.
- `screenshots/` shows it looks polished on both phone and desktop, and `CHECKLIST.md` has every MUST marked.
