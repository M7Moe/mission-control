// Urge Surf: ~90 seconds, rise / peak / fall, a breathing guide, optional trigger logging.
import { h, svg } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { sfx } from '../ui/sound.js';
import * as sel from '../selectors.js';
import * as actions from '../actions.js';
import { go } from '../router.js';
import { emit } from '../events.js';
import { openRelapseSheet, openQuitEditor } from './quit.js';

const TOTAL = 90; // seconds
const PHASES = [
  { id: 'rise', from: 0, to: 30, name: 'Rising', note: 'It builds. Notice where you feel it. You do not have to do anything.' },
  { id: 'peak', from: 30, to: 52, name: 'Peak', note: 'This is the crest. It is loud, and it is temporary.' },
  { id: 'fall', from: 52, to: TOTAL, name: 'Falling', note: 'It is already loosening. Keep breathing, let it roll out.' },
];
const TAGS = ['bored', 'stressed', 'tired', 'lonely', 'anxious', 'avoiding work'];

// ---- module-level UI state (survives store-driven re-renders, reset when the screen is left) ----
const fresh = () => ({ quitId: null, phase: 'setup', t0: 0, skipTo: 0, intensity: 5, tags: new Set(), custom: '', place: '', feeling: '', form: false, lastBreath: '', lastPhase: '' });
let S = fresh();
let rid = 0;
let raf = 0;
let navTimer = 0;

const reduced = () => document.documentElement.classList.contains('reduce-motion');
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const elapsed = () => Math.min(TOTAL, Math.max(0, (performance.now() - S.t0) / 1000 + S.skipTo));

function amplitude(e) {
  if (e < 30) return 0.2 + 0.8 * ease(e / 30);
  if (e < 52) return 1 - 0.05 * Math.sin(((e - 30) / 22) * Math.PI);
  return 1 - 0.84 * ease((e - 52) / (TOTAL - 52));
}

// ---------- wave ----------
function wavePath(periods, phase, amp) {
  const W = 1600, H = 200, pts = [];
  for (let x = 0; x <= W; x += 20) pts.push(`${x},${(100 - amp * Math.sin((x / W) * periods * Math.PI * 2 + phase)).toFixed(1)}`);
  return `M${pts.join(' L')} L${W},${H} L0,${H} Z`;
}
function waveLayer(i) {
  const cfg = [{ p: 8, ph: 0, a: 78, o: 0.5 }, { p: 6, ph: 1.7, a: 62, o: 0.34 }, { p: 10, ph: 3.1, a: 46, o: 0.22 }][i];
  return h('div.surf-wave-layer', { dataset: { layer: String(i) }, style: { '--o': cfg.o } },
    svg(`<svg viewBox="0 0 1600 200" preserveAspectRatio="none" aria-hidden="true"><path d="${wavePath(cfg.p, cfg.ph, cfg.a)}" fill="url(#surfgrad${i})"/><defs><linearGradient id="surfgrad${i}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--c)" stop-opacity=".95"/><stop offset="1" stop-color="var(--c)" stop-opacity=".05"/></linearGradient></defs></svg>`));
}
const waves = () => h('div.surf-waves', { 'aria-hidden': 'true' }, [0, 1, 2].map(waveLayer));

// ---------- animation loop ----------
function setWaves(root, amp, e) {
  const still = reduced();
  root.querySelectorAll('.surf-wave-layer').forEach((el, i) => {
    const drift = still ? 0 : ((e * (3 + i * 2.2)) % 50);
    el.style.transform = `translate3d(${-drift}%,0,0) scaleY(${amp.toFixed(3)})`;
  });
}

function frame() {
  raf = 0;
  const stage = document.querySelector('.surf-stage[data-live]');
  if (!stage || S.phase !== 'run') return;
  const e = elapsed();
  const amp = amplitude(e) * (reduced() ? 0.55 : 1);
  setWaves(stage, amp, e);
  // phase labels
  const ph = PHASES.find((p) => e >= p.from && e < p.to) || PHASES[2];
  if (S.lastPhase !== ph.id) {
    S.lastPhase = ph.id;
    stage.dataset.phase = ph.id;
    stage.querySelector('.surf-phase').textContent = ph.name;
    stage.querySelector('.surf-note').textContent = ph.note;
    stage.querySelectorAll('.surf-steps i').forEach((n) => n.classList.toggle('on', n.dataset.p === ph.id));
  }
  // breathing: 4s in, 4s out
  const c = e % 8;
  const inhale = c < 4;
  const k = ease((inhale ? c : c - 4) / 4);
  const s = reduced() ? 0.94 + 0.08 * (inhale ? k : 1 - k) : 0.72 + 0.46 * (inhale ? k : 1 - k);
  const orb = stage.querySelector('.surf-orb');
  orb.style.transform = `scale(${s.toFixed(3)})`;
  const label = inhale ? 'Breathe in' : 'Breathe out';
  if (S.lastBreath !== label) {
    S.lastBreath = label;
    stage.querySelector('.surf-breath').textContent = label;
    inhale ? sfx.breathIn() : sfx.breathOut();
  }
  // progress + time
  stage.querySelector('.surf-prog i').style.transform = `scaleX(${(e / TOTAL).toFixed(4)})`;
  stage.querySelector('.surf-left').textContent = `${Math.ceil(TOTAL - e)}s`;
  if (e >= TOTAL) {
    S.phase = 'end';
    sfx.gong();
    emit('rerender');
    return;
  }
  raf = requestAnimationFrame(frame);
}
const startLoop = () => { if (!raf) raf = requestAnimationFrame(frame); };

// ---------- trigger form ----------
function triggerForm() {
  const cust = S.custom.trim().toLowerCase();
  const allTags = [...TAGS, ...[...S.tags].filter((t) => !TAGS.includes(t))];
  const addCustom = () => {
    const t = S.custom.trim().toLowerCase();
    if (!t) return;
    S.tags.add(t);
    S.custom = '';
    sfx.tap();
    emit('rerender');
  };
  return h('div.surf-form',
    h('div.field', h('div.row-between', h('label.label', { for: 'sf-int' }, 'How strong is it?'), h('b.num.surf-int', `${S.intensity}/10`)),
      h('input.surf-range#sf-int', { type: 'range', min: 1, max: 10, step: 1, value: S.intensity, oninput: (e) => { S.intensity = Number(e.target.value); const b = e.target.closest('.surf-form')?.querySelector('.surf-int'); if (b) b.textContent = `${S.intensity}/10`; } })),
    h('div.field', h('div.label', 'What set it off?'),
      h('div.row.wrap.surf-tags', allTags.map((t) => h('button.chip.surf-chip', { dataset: { key: `t-${t}` }, 'aria-pressed': String(S.tags.has(t)), onclick: () => { S.tags.has(t) ? S.tags.delete(t) : S.tags.add(t); sfx.tap(); emit('rerender'); } }, t))),
      h('div.row', { style: { gap: '8px' } },
        h('input.input', { value: S.custom, placeholder: 'Add your own', 'aria-label': 'Custom trigger tag', oninput: (e) => (S.custom = e.target.value), onkeydown: (e) => e.key === 'Enter' && addCustom() }),
        h('button.btn.ghost', { onclick: addCustom, disabled: !cust }, 'Add'))),
    h('div.surf-two',
      h('div.field', h('label.label', { for: 'sf-place' }, 'Where'), h('input.input#sf-place', { value: S.place, placeholder: 'Couch, desk, bus', oninput: (e) => (S.place = e.target.value) })),
      h('div.field', h('label.label', { for: 'sf-feel' }, 'Feeling'), h('input.input#sf-feel', { value: S.feeling, placeholder: 'Restless, flat', oninput: (e) => (S.feeling = e.target.value) }))),
  );
}

const payload = (q, el, rodeOut) => ({ quitId: q.id, rodeOut, intensity: S.intensity, tags: [...S.tags], place: S.place.trim(), feeling: S.feeling.trim(), el });

function leave() {
  clearTimeout(navTimer);
  go('quit');
}

// ---------- phases ----------
function setupView(q, stat) {
  return h('div.surf-body', { dataset: { key: 'setup' } },
    h('div.surf-intro',
      h('div.label', q.title),
      h('h1.display.surf-h', 'Ride the wave'),
      h('p.surf-quote', 'Urges peak and pass whether you act on them or not.'),
      h('p.muted.surf-sub', 'About 90 seconds: it rises, peaks, then falls. You only have to breathe and watch.')),
    h('div.surf-stage.idle', { dataset: { key: 'stage-idle', morph: 'skip' }, 'aria-hidden': 'true' }, waves()),
    h('div.surf-panel',
      h('button.btn.primary.surf-go', { onclick: () => { S.phase = 'run'; S.t0 = performance.now(); S.skipTo = 0; S.lastBreath = ''; S.lastPhase = ''; sfx.chime(); emit('rerender'); } }, icon('wave'), 'Start surfing'),
      h('button.surf-toggle', { onclick: () => { S.form = !S.form; emit('rerender'); }, 'aria-expanded': String(S.form) }, S.form ? 'Hide quick log' : 'Quick log (optional)'),
      S.form ? triggerForm() : null),
  );
}

function runView() {
  return h('div.surf-body.running', { dataset: { key: 'run' } },
    h('div.surf-stage', { dataset: { key: 'stage-run', morph: 'skip', live: '1', phase: 'rise' } },
      h('div.surf-top', h('div.surf-phase', 'Rising'), h('div.surf-left.num', `${TOTAL}s`)),
      h('div.surf-orbwrap', h('div.surf-orb', h('div.surf-core')), h('div.surf-breath', { 'aria-live': 'polite' }, 'Breathe in')),
      waves(),
      h('div.surf-bottom',
        h('p.surf-note', PHASES[0].note),
        h('div.surf-steps', PHASES.map((p) => h('i', { dataset: { p: p.id }, class: p.id === 'rise' ? 'on' : '' }, h('span', p.id)))),
        h('div.surf-prog', h('i')),
        h('p.surf-quote.small', 'Urges peak and pass whether you act on them or not.'))),
    h('div.surf-actions', { dataset: { key: 'run-actions' } },
      h('button.btn.small.ghost', { onclick: () => { S.skipTo = TOTAL - 0.01; S.t0 = performance.now(); } }, 'Skip to end'),
      h('button.btn.small.ghost', { onclick: () => { S = fresh(); leave(); } }, 'Stop')),
  );
}

function endView(q) {
  return h('div.surf-body', { dataset: { key: 'end' } },
    h('div.surf-intro',
      h('div.label', 'The wave has passed'),
      h('h1.display.surf-h', 'Did you ride it out?'),
      h('p.muted.surf-sub', 'Either answer is useful. Noticing is the skill.')),
    h('div.surf-stage.idle.low', { dataset: { key: 'stage-end', morph: 'skip' }, 'aria-hidden': 'true' }, waves()),
    h('div.surf-panel',
      h('button.btn.primary.surf-go', {
        onclick: (ev) => {
          const el = ev.currentTarget;
          S.phase = 'done';
          actions.logUrge(payload(q, el, true));
          sfx.chime();
          emit('rerender');
          navTimer = setTimeout(leave, 2600);
        },
      }, icon('check'), 'Yes, I rode it out'),
      h('button.btn.ghost.surf-go', {
        onclick: (ev) => {
          S.phase = 'acted';
          actions.logUrge(payload(q, ev.currentTarget, false));
          emit('rerender');
        },
      }, 'I acted on it'),
      h('button.surf-toggle', { onclick: () => { S.form = !S.form; emit('rerender'); }, 'aria-expanded': String(S.form) }, S.form ? 'Hide details' : 'Add what triggered it (optional)'),
      S.form ? triggerForm() : null),
  );
}

function doneView() {
  return h('div.surf-body.center', { dataset: { key: 'done' } },
    h('div.surf-stage.idle.low', { dataset: { key: 'stage-done', morph: 'skip' }, 'aria-hidden': 'true' }, waves()),
    h('div.surf-done',
      h('div.surf-check', icon('check')),
      h('h1.display.surf-h', 'You rode it out'),
      h('p.muted.surf-sub', 'The urge came and went, and you stayed in charge. That counts.'),
      h('button.btn.ghost', { onclick: leave }, 'Back to Quit')));
}

function actedView(q) {
  return h('div.surf-body.center', { dataset: { key: 'acted' } },
    h('div.surf-stage.idle.low', { dataset: { key: 'stage-acted', morph: 'skip' }, 'aria-hidden': 'true' }, waves()),
    h('div.surf-done',
      h('h1.display.surf-h', 'Thanks for noting it'),
      h('p.muted.surf-sub', 'Logging it helps you spot patterns. Next time, you get another shot at the wave. If this reset your run, you can restart the counter now. Your best run and totals stay.'),
      h('div.surf-panel.row-actions',
        h('button.btn.primary', { onclick: () => openRelapseSheet(q, { onDone: leave }) }, 'Reset the counter'),
        h('button.btn.ghost', { onclick: leave }, 'Not now'))));
}

export default {
  title: 'Urge Surf',
  narrow: false,
  render(root, params) {
    const my = ++rid;
    const qs = sel.quitHabits();
    const q = qs.find((x) => x.id === params?.[0]) || qs[0];
    if (!q) {
      root.append(h('div.surf.calm', h('div.surf-body.center', h('div.surf-done', h('h1.display.surf-h', 'Nothing to surf yet'), h('p.muted.surf-sub', 'Add a quit habit first, then come back here when an urge shows up.'), h('button.btn.primary', { onclick: openQuitEditor }, 'New quit habit'), h('a.btn.ghost', { href: '#/quit' }, 'Back')))));
      return null;
    }
    if (S.quitId !== q.id) S = { ...fresh(), quitId: q.id };
    const stat = sel.statById(q.stat);
    const view = S.phase === 'run' ? runView() : S.phase === 'end' ? endView(q) : S.phase === 'done' ? doneView() : S.phase === 'acted' ? actedView(q) : setupView(q, stat);
    root.append(h('div.surf', { style: { '--c': stat.color }, dataset: { phase: S.phase } },
      h('header.surf-head',
        h('button.icon-btn', { 'aria-label': 'Leave', onclick: () => { S = fresh(); leave(); } }, icon('back')),
        h('div.label', 'Urge Surf'), h('div.surf-spacer')),
      view));
    if (S.phase === 'run') startLoop();
    // idle waves: a gentle fixed pose
    queueMicrotask(() => {
      const idle = document.querySelector('.surf-stage.idle');
      if (idle) setWaves(idle, S.phase === 'setup' ? 0.32 : 0.14, 0);
    });
    return () => {
      // Re-renders call the old cleanup after the new render; only a real exit leaves rid unchanged.
      setTimeout(() => {
        if (rid === my) {
          cancelAnimationFrame(raf);
          raf = 0;
          clearTimeout(navTimer);
          S = fresh();
        }
      }, 80);
    };
  },
};
