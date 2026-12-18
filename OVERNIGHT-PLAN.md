# Overnight plan: who builds Mission Control, and how

Source brief: `mission-control-prompt.md`. This file covers how the work gets split up and run while you sleep. The technical plan (architecture, data model, file tree) goes in `PLAN.md`, written in Phase 0.

## How "switching models" actually works

One session runs all night on **Opus 5.5**, the lead. It can't swap its own model partway through. It starts **subagents** on a cheaper model for each job and reviews what they bring back. Nothing gets committed until the lead has checked it.

## Who does what

| Model | Role | Jobs |
|---|---|---|
| **Opus 5.5** (lead, this session) | Architect, reviewer, final judge | `PLAN.md`, `DESIGN.md` (tokens as CSS custom properties), data model, `store.js` (IndexedDB + the interface Supabase plugs into later), the **core engine** (XP ledger → level/stats, level curve, Habit Strength curve, never-miss-twice streaks, shields, graduation). Reviews every phase's diff. Looks at every screenshot and judges the design. `DECISIONS.md`, `CHECKLIST.md`, the deploy. |
| **Sonnet 5.5** (subagents) | Feature builders | One subagent per feature phase, working from the lead's spec and design tokens: habits UI + heatmap, Today HUD, quit-habits + Urge Surf, tasks + bosses + quests, focus timer, unlock cinematics, weekly Chapter review, then the SHOULD list. Each one writes the unit tests for its own pure logic. |
| **Haiku 5.5** (subagents) | Runners and checkers | Runs the test suite and reports failures. Runs Playwright at iPhone 14 (390×844) and 1440px desktop to save screenshots in `/screenshots`. Turns the SVG icon into PNGs. Checks manifest, service worker and offline. Drafts the README. |
| **Fable 5.2** | Off by default | Fable costs more than Opus. If you want it, it would only do `DESIGN.md` and the final visual polish pass. |

Why it's split this way: the engine and the design system are the parts that, if they're wrong, break everything else, so Opus does those. Building features against a clear spec is where Sonnet is strong and cheap. Running tests and taking screenshots doesn't need judgment, so Haiku does it. That keeps usage down, so the run is less likely to hit a plan limit halfway through the night.

## Phases (a commit after each one)

| # | Phase | Built by | Gate before commit |
|---|---|---|---|
| 0 | `git init`, `PLAN.md`, `DESIGN.md`, `DECISIONS.md` | Opus | — |
| 1 | Shell, design system CSS, `store.js`, PWA (manifest, SW, icons, safe areas) | Opus + Haiku (icons) | App loads offline in Playwright |
| 2 | XP engine + habits (if-then plan, strength, streak, shields, heatmap, graduation, Hall of Fame) | Opus (engine) → Sonnet (UI) | Engine unit tests pass, Opus review |
| 3 | Today / Command Center HUD | Sonnet | Screenshots on phone and desktop, Opus review |
| 4 | Quit-habits, clean-time counters, Urge Surf, triggers | Sonnet | Tests + screenshots |
| 5 | Tasks, quick-add parser, bosses, daily quests | Sonnet | Parser + quest tests, boss flow in Playwright |
| 6 | Focus timer | Sonnet | Tests + screenshots |
| 7 | Progressive unlocks, level-up moments, `?dev=1` toggle + day simulator | Sonnet, Opus review | Simulate L1→L10 |
| 8 | Weekly Chapter review | Sonnet | Simulated 30+ days of history |
| 9 | SHOULD list in order: loot → seasons → goals → journal → achievements → notification hooks | Sonnet | Same gates; stops cleanly at whatever time is left |
| 10 | Full test run, full Playwright click-through, fix pass, `CHECKLIST.md`, README | Haiku runs, Opus fixes and judges | Every MUST marked done/partial/not done |
| 11 | Deploy to GitHub Pages (HTTPS, so it installs on iPhone), check the live URL loads | Opus | Live URL works |

Phases run one after another, because they share `store.js`, the Today screen and the CSS. Two builders editing the same files would clobber each other. Phases 4 and 6 touch separate files, so those two can run at the same time.

## Rules for the night

- No questions to you. Ambiguous choices go in `DECISIONS.md` with the reason.
- A phase that keeps failing gets 3 fix attempts. After that it's marked partial in `CHECKLIST.md`, and work moves on to the next phase.
- Nothing outside this folder gets touched. No new accounts and no paid services. The only thing that leaves the machine is the GitHub repo + Pages deploy, and only if you approve it.
- When you wake up, read `MORNING.md`: the live URL, what's done, what's partial, and the 3 things worth checking first.

## What you need to do before bed

1. **Permission mode**: set it to auto (or whatever lets me run commands and edit files without asking) in the app's permission picker. If you don't, the build stops at the first permission prompt and waits for you until morning. I'm not allowed to change this setting myself.
2. **Keep the PC awake and plugged in**: I'll also turn on the app's keep-awake setting.
3. **Usage limits**: a long run can hit your plan's limit. If it does, the session pauses until the limit resets and then picks back up. The plan is built to use as little as possible, but I can't promise it won't happen.
4. **Approve the deploy**: see the question below.
