# Good morning, pilot

## It's live
**https://m7moe.github.io/mission-control/**

To put it on your phone: open the link in **Safari on your iPhone**, tap **Share → Add to Home Screen**, then launch it from the icon. It opens full-screen and works offline.

Code: https://github.com/M7Moe/mission-control (public, as approved). Your habit data never leaves your phone.

## What got built
Every MUST and SHOULD item in the brief. See `CHECKLIST.md` for the item-by-item status. Two items are 🟡 partial: local notifications (only the code structure exists, no toggle yet) and performance (measured, but not on a real iPhone).

- Today HUD, habits (strength %, never-miss-twice, shields, year heatmap, graduation, Hall of Fame)
- Quit habits with live clean-time counters, and a 90-second Urge Surf with trigger logging
- Tasks, plus boss fights (subtasks are hits, HP bar, explosion when defeated)
- Daily quests, the focus timer, journal, the Monday Chapter review, and the character sheet radar
- Progressive unlocks from L1 to L10 with level-up cinematics, loot and cosmetics, seasons, goals, and 14 commendations
- Settings: export/import backup, themes, sound, reduced motion, and the `?dev=1` panel

## Verified
- 33 unit tests pass, including dates in 5 time zones and across DST changes.
- The end-to-end test passes: a fresh install, through a habit, a level-up, a quit habit and an urge surf, to beating a boss.
- With 45 days of simulated history, graduation, the Chapter review and "welcome back" all work.
- It boots offline, both locally and on the live site.
- Every screen was screenshot at phone and desktop size (`screenshots/`) with no page errors.

## Check these 3 things first
1. **Install it on your iPhone and use it for real for a day.** Everything was tested in Chrome's mobile emulation, never on a physical iPhone. Watch for safe-area spacing around the notch and home bar, sound after your first tap, and haptics (iOS ignores vibration, so you won't feel any).
2. **Open `?dev=1` → Settings → Dev panel → "Simulate 45 days"** to see the app at level 7 with full history, graduation one tap away (tap "Drink water on waking"), and a pending Chapter review. To start clean again, wipe it from the same panel. Do this somewhere other than your real phone install, or wipe before you start for real.
3. **Skim `DECISIONS.md`.** A few calls were mine. Tasks and quests are available from level 1. Undoing a check on the same day removes that XP (it voids the event, nothing else is taken). The unlock order is listed there too.

## Things to know
- Phone and laptop keep **separate** data. The `store.js` layer is ready for Supabase sync later.
- After you change code: run `node tools/stamp-sw.mjs`, commit and push. Pages redeploys in about a minute, and the installed app picks up the update on its next launch.
- I set this repo's git email to your GitHub no-reply address, so your personal email isn't in the public commits.
