# Mission Control

A personal, single-user life command center: habits, quit-habits, tasks, bosses, focus, quests, XP and levels in one place. It is built to survive past day 40, not just look cool on day 1.

Vanilla HTML/CSS/JS with native ES modules. **No framework, no build step.** Data stays on your device in IndexedDB.

## Run locally

```bash
node tools/serve.mjs          # → http://localhost:5173
```

Any static server works (`npx serve`, `python -m http.server`). Opening `index.html` straight from disk (`file://`) won't work, because ES modules and the service worker need http(s).

- Dev mode: open `http://localhost:5173/?dev=1`. **Settings → Dev panel** then has unlock-all, +XP, time travel, and "simulate 45/90 days of history".
- Keyboard (desktop): `N` or `/` quick add · `1`–`5` jump between screens.

## Tests

```bash
npm install                   # only installs playwright-core (it uses your installed Chrome)
npm test                      # unit tests for the pure engine (node:test, no browser)
node tools/e2e.mjs            # end-to-end: fresh install → habit → level up → quit → urge surf → boss
node tools/shoot.mjs          # screenshots of every screen, phone 390×844 + desktop 1440×900 → screenshots/
```

## Deploy (free, HTTPS)

The iPhone home-screen install and the offline service worker both **require HTTPS**.

**GitHub Pages**
1. Before each deploy, run `node tools/stamp-sw.mjs`. It refreshes the offline file list and cache version in `sw.js`.
2. Push to GitHub, then go to **Settings → Pages → Deploy from branch → `main` / root**.
3. The app is served at `https://<user>.github.io/<repo>/`. All paths are relative, so a sub-path works.

**Netlify**: drag the folder onto app.netlify.com/drop, or connect the repo with no build command and publish directory `/`.

## Install on iPhone

1. Open the HTTPS URL in **Safari**. It has to be Safari for "Add to Home Screen" on iOS.
2. Tap **Share → Add to Home Screen → Add**.
3. Launch it from the home screen. It opens standalone (no browser bar) and works offline.

The first launch caches everything. After a deploy, the new version loads on the next launch.

## Your data

- It is stored in IndexedDB on that device only. There are no accounts and no server. `navigator.storage.persist()` is requested so the browser doesn't evict it.
- **Settings → Export backup** downloads a JSON file. **Import** restores it. The app nudges you to back up every 14 days.
- iPhone and laptop keep **separate** data. The data layer sits behind `js/store.js` + `js/db.js`, so a Supabase sync adapter can be added later without touching the UI (see PLAN.md).

## Project map

| Path | What |
|---|---|
| `js/core/` | Pure, unit-tested logic: dates, XP curve, habit strength, streaks, shields, quests, quick-add parser, unlocks, loot, seasons, achievements |
| `js/store.js`, `js/db.js` | Data interface + IndexedDB adapter |
| `js/actions.js` | Every user action: writes + the XP ledger + fx events |
| `js/selectors.js` | Derived state (level, stats, habit evaluations), memoized |
| `js/screens/` | One module per screen |
| `js/ui/` | DOM helper with morphing, widgets, fx, synth sounds |
| `PLAN.md`, `DESIGN.md`, `DECISIONS.md`, `CHECKLIST.md` | Architecture, design system, judgment calls, brief checklist |
