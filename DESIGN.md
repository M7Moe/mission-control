# Mission Control: design system

**Direction:** deep-space mission-control HUD. Near-black base with drifting nebula and starfield. Glass panels with 1px hairline borders and corner "brackets". Glow comes only from data (a ring, a bar, an active stat), never from decoration. Numbers are monospace and tabular. Headings and labels use a tight, heavy display font in uppercase with wide tracking.

The source of truth is `css/tokens.css`. Every color, size and duration in the app comes from these custom properties.

## Color
| Token | Value | Use |
|---|---|---|
| `--bg-0` | `#04050a` | app background |
| `--bg-1` | `#0a0d18` | raised surface |
| `--panel` | `rgba(16,21,38,.62)` | glass panel fill (with `backdrop-filter: blur(14px)`) |
| `--line` | `rgba(148,176,255,.13)` | hairline borders |
| `--line-strong` | `rgba(148,176,255,.28)` | focused / hover border |
| `--text-0` | `#eef2ff` | primary text |
| `--text-1` | `#a7b0cc` | secondary |
| `--text-2` | `#6b7392` | tertiary, labels |
| `--muted` | `#3a4058` | missed / inactive (calm grey, never red) |
| `--accent` | `#5ce1ff` | HUD accent (changes per season / theme) |
| `--xp` | `#ffd166` | XP, level, loot |
| `--good` | `#3df5a7` | positive confirmation |

**Life Stat colors** (used the same way everywhere: chips, rings, heatmaps, radar):
MIND `#9b8cff` · BODY `#3df5a7` · CRAFT `#ffb547` · SPIRIT `#5cd6ff` · SOCIAL `#ff6b9a`. A stat you add yourself picks from the extra palette `#c3f75c`, `#ff8a5c`, `#f7e15c`.

## Type
- Display: `"Segoe UI Variable Display","SF Pro Display",system-ui,sans-serif`, weights 700–800. Labels are uppercase with `letter-spacing:.14em`.
- Body: `system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`.
- Mono / numerics: `ui-monospace,"SF Mono","Cascadia Code",Consolas,monospace` with `font-variant-numeric: tabular-nums`.
- Scale: `--fs-xs 11px` · `--fs-sm 13px` · `--fs-md 16px` (every input is at least 16px) · `--fs-lg 20px` · `--fs-xl 26px` · `--fs-2xl 34px` · `--fs-3xl 52px`.

## Space, radius, elevation
- Space: `--s-1 4px` · `--s-2 8px` · `--s-3 12px` · `--s-4 16px` · `--s-5 24px` · `--s-6 32px` · `--s-7 48px`.
- Radius: `--r-sm 8px` · `--r-md 12px` · `--r-lg 18px` · `--r-xl 26px` · `--r-pill 999px`.
- Glow: `--glow(color)` is written as `box-shadow: 0 0 0 1px color-mix(in srgb, C 40%, transparent), 0 0 24px -6px C`.

## Motion
- `--ease-out: cubic-bezier(.16,1,.3,1)` for entrances. `--ease-spring: cubic-bezier(.34,1.56,.64,1)` for pops and checks. `--ease-in-out: cubic-bezier(.65,0,.35,1)`.
- Durations: `--t-fast 140ms` · `--t-med 260ms` · `--t-slow 520ms` · `--t-epic 1100ms`.
- Never linear except continuous drift (the starfield). Animate only `transform` and `opacity`, to hold 60fps.
- `prefers-reduced-motion` (or the Settings toggle) sets `html.reduce-motion`. Particles, shake and drift turn off, and transitions drop to fades.

## Layout
- Mobile (<900px): a single column, max width 560px. A bottom tab bar with 5 slots in the thumb zone, a floating quick-add, and safe-area insets.
- Desktop (≥900px): a 240px left sidebar plus a content grid with 2–3 columns of panels. The Today screen becomes a real dashboard there, not a stretched phone.

## Components
Panel (glass, corner brackets) · Ring (SVG progress, stat colored) · Bar (XP and HP, with a segmented tick overlay) · Chip (stat label) · Check button (a big ring, one tap) · Heatmap (53×7 grid) · Radar (SVG) · Sheet (bottom sheet on mobile, centered modal on desktop) · Toast (top, short-lived) · Moment (full-screen overlay for level-ups, unlocks, boss defeats and graduations).

## Evolution
The background gets richer as you level: more stars, a second nebula layer at L3, color drift at L5, a slow aurora at L8. This is set by `data-tier` on `<html>`, so the app visibly changes as you progress.
