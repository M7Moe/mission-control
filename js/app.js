// Boot + shell + render loop + global effects wiring.
import * as store from './store.js';
import * as sel from './selectors.js';
import * as actions from './actions.js';
import { ROUTES, parseHash, go } from './router.js';
import { on } from './events.js';
import { today } from './clock.js';
import { h, clear, morph } from './ui/h.js';
import { icon } from './ui/icons.js';
import { burst, flyXp, shake, explode, confetti, haptic, startStarfield } from './ui/fx.js';
import { sfx, unlockAudio } from './ui/sound.js';
import { toast, moment, queueMoment, openSheet, bar } from './ui/widgets.js';
import { FEATURES } from './core/unlocks.js';
import { openQuickAdd, quickAddBar } from './ui/quickadd.js';
import { RARITY } from './core/loot.js';
import { levelTitle } from './core/xp.js';

const screenEl = document.getElementById('screen');
let current = { route: null, mod: null, cleanup: null, inner: null, key: '' };
let renderQueued = false;

// ---------------- theming / evolution ----------------
function applyLook() {
  const root = document.documentElement;
  const L = sel.level().level;
  root.dataset.tier = String(L >= 8 ? 4 : L >= 5 ? 3 : L >= 3 ? 2 : L >= 2 ? 1 : 0);
  root.dataset.theme = sel.has('themes') ? store.setting('theme') : 'nebula';
  const eq = sel.equipped() || {};
  root.dataset.skin = eq.skin || '';
  root.dataset.bgfx = eq.bg || '';
  const accent = eq.accent || (sel.has('seasons') ? sel.season().accent : null);
  if (accent) root.style.setProperty('--accent', accent);
  else root.style.removeProperty('--accent');
  const rm = store.setting('reduceMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('reduce-motion', !!rm);
}

// ---------------- navigation chrome ----------------
const MOBILE_TABS = ['today', 'habits', '+', 'tasks', 'more'];

function renderChrome() {
  const active = parseHash().name;
  const unlocked = sel.unlocked();
  // tab bar
  const tabbar = h('nav.tabbar#tabbar', { 'aria-label': 'Tabs' },
    MOBILE_TABS.map((t) => {
      if (t === '+') return h('button.tab', { 'aria-label': 'Quick add', onclick: () => openQuickAdd() }, h('span.tab-add', icon('plus')));
      if (t === 'more') {
        const inMore = !['today', 'habits', 'tasks'].includes(active);
        return h('button.tab', { 'aria-current': inMore ? 'page' : null, onclick: openMore }, icon('more'), 'More');
      }
      const r = ROUTES.find((x) => x.name === t);
      return h('a.tab', { href: `#/${t}`, 'aria-current': active === t ? 'page' : null }, icon(r.icon), r.title);
    }),
  );
  morph(document.getElementById('tabbar'), tabbar);

  // sidebar (desktop)
  const lv = sel.level();
  const eqTitle = sel.equipped()?.title;
  const side = h('nav.sidebar#sidebar', { 'aria-label': 'Main' },
    h('div.brand', h('div.brand-mark', icon('today')), h('div', h('div.brand-name', 'MISSION'), h('div.brand-sub', 'CONTROL'))),
    h('div.side-level', { 'data-xp-target': '' },
      h('div.row-between', h('span.label', eqTitle || store.setting('callsign') || 'Pilot'), h('span.num.side-lv', `LV ${lv.level}`)),
      bar(lv.pct, { ticks: true }),
      h('div.row-between', { style: { fontSize: '11px', color: 'var(--text-2)' } }, h('span.num', `${lv.into} / ${lv.need} XP`), h('span', sel.season().name.replace('Season of the ', ''))),
    ),
    h('button.side-add', { onclick: () => openQuickAdd() }, icon('plus'), h('span', 'Quick add'), h('span.kbd', 'N')),
    h('div.side-nav',
      ROUTES.filter((r) => r.nav).map((r) => {
        const f = FEATURES.find((x) => x.key === r.feature);
        const isOpen = unlocked.has(r.feature) && (r.name !== 'hall' || sel.habits('graduated').length || true);
        if (!isOpen) return h('div.side-link.locked', { title: `Unlocks at level ${f.level}` }, icon('lock'), h('span', r.title), h('span.side-lv-req', `L${f.level}`));
        return h('a.side-link', { href: `#/${r.name}`, 'aria-current': active === r.name ? 'page' : null }, icon(r.icon), h('span', r.title), r.name === 'review' && actions.chapterDue() ? h('span.side-dot') : null);
      }),
    ),
  );
  morph(document.getElementById('sidebar'), side);
}

function openMore() {
  sfx.tap();
  const unlocked = sel.unlocked();
  openSheet((close) =>
    h('div',
      h('h2', 'Modules'),
      h('div.more-grid',
        ROUTES.filter((r) => r.nav && !['today', 'habits', 'tasks'].includes(r.name)).map((r) => {
          const f = FEATURES.find((x) => x.key === r.feature);
          const ok = unlocked.has(r.feature);
          return ok
            ? h('a.more-tile', { href: `#/${r.name}`, onclick: close }, icon(r.icon), h('span', r.title), r.name === 'review' && actions.chapterDue() ? h('span.side-dot') : null)
            : h('div.more-tile.locked', icon('lock'), h('span', r.title), h('small', `Level ${f.level}`));
        }),
      ),
    ), { label: 'More modules' });
}

// ---------------- screen rendering ----------------
async function navigate() {
  const { name, params, query } = parseHash();
  let route = ROUTES.find((r) => r.name === name) || ROUTES[0];
  if (!sel.has(route.feature)) route = ROUTES[0];
  const key = `${route.name}/${params.join('/')}`;
  current.cleanup?.();
  current = { route, mod: null, cleanup: null, inner: null, key, params, query };
  let mod;
  try {
    mod = (await route.load()).default;
  } catch (e) {
    console.error(e);
    mod = { render: (root) => root.append(h('div.empty', h('b', 'Module offline'), String(e.message))) };
  }
  if (current.key !== key) return;
  current.mod = mod;
  const inner = h('div.screen-inner.screen-enter', { class: mod.narrow ? 'narrow' : '' });
  clear(screenEl).append(inner);
  current.inner = inner;
  screenEl.scrollTop = 0;
  draw(true);
  renderChrome();
  document.title = `${mod.title || route.title} · Mission Control`;
}

function draw(first = false) {
  const { mod, inner } = current;
  if (!mod || !inner) return;
  if (first) {
    current.cleanup = mod.render(inner, current.params, current.query) || null;
    return;
  }
  // re-render into a detached node and morph, so animations/transitions run instead of a full redraw
  const next = h('div.screen-inner', { class: `${mod.narrow ? 'narrow' : ''}` });
  const prevCleanup = current.cleanup;
  current.cleanup = mod.render(next, current.params, current.query) || null;
  prevCleanup?.();
  morph(inner, next);
}

function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    applyLook();
    draw();
    renderChrome();
  });
}

// ---------------- effects wiring ----------------
function wireEffects() {
  on('xp', ({ amount, stat, el, label }) => {
    const color = stat ? sel.statColor(stat) : 'var(--xp)';
    const text = label && !label.startsWith('Quest') ? `${label}` : `+${amount} XP`;
    if (el) flyXp(el, text.includes('+') ? text : `${text} +${amount}`, color).then(() => sfx.xp());
    else flyXp(null, `+${amount} XP`, 'var(--xp)');
  });
  on('habit-done', ({ habitId, el }) => {
    const hb = store.get('habits', habitId);
    sfx.tick();
    haptic(12);
    if (el) burst(el, sel.statColor(hb?.stat), { count: 30, power: 5.5 });
  });
  on('habit-undo', () => sfx.untick());
  on('quest-done', ({ quest }) => {
    sfx.chime();
    toast(h('span', h('b', 'Quest complete '), quest.label), { icon: '✦', color: 'var(--xp)' });
  });
  on('quest-bonus', () => {
    sfx.chime();
    toast(h('span', h('b', 'All quests cleared'), ' · bonus XP'), { icon: '★', color: 'var(--xp)' });
  });
  on('levelup', ({ to, unlocks }) =>
    queueMoment(async () => {
      sfx.levelup();
      haptic(30);
      explode(null, ['#ffd166', '#5ce1ff', '#9b8cff', '#ffffff'], 160);
      store.setSetting('seenLevel', to);
      await moment({
        kicker: 'Level up',
        big: String(to),
        title: levelTitle(to),
        sub: unlocks.length ? 'New systems online:' : 'Keep going. The next module is coming.',
        color: 'var(--xp)',
        body: unlocks.length
          ? h('div.stack', { style: { width: '100%' } }, unlocks.map((f, i) => h('div.unlock-card', { style: { animationDelay: `${650 + i * 120}ms` } }, h('span.u-icon', f.icon), h('div', h('div', { style: { fontWeight: 700 } }, f.title), h('div.muted', { style: { fontSize: '13px' } }, f.desc)))))
          : null,
        actions: unlocks.length && ROUTES.find((r) => r.feature === unlocks[0].key && r.nav)
          ? [{ label: 'Later', fn: () => unlocks.forEach((u) => actions.markUnlockSeen(u.key)) }, { label: `Open ${unlocks[0].title}`, primary: true, fn: () => { unlocks.forEach((u) => actions.markUnlockSeen(u.key)); go(ROUTES.find((r) => r.feature === unlocks[0].key).name); } }]
          : [{ label: 'Continue', primary: true, fn: () => unlocks.forEach((u) => actions.markUnlockSeen(u.key)) }],
      });
    }),
  );
  on('boss-defeat', ({ task, el }) =>
    queueMoment(async () => {
      shake();
      sfx.boom();
      haptic(60);
      explode(el, ['#ffb547', '#ff6b9a', '#ffd166', '#ffffff'], 180);
      await new Promise((r) => setTimeout(r, 500));
      await moment({ kicker: 'Boss defeated', big: '☠', title: task.title, sub: 'Every subtask landed. That one is done for good.', color: '#ff6b9a', ms: 0 });
    }),
  );
  on('boss-hit', ({ el }) => {
    sfx.hit();
    haptic(20);
    if (el) burst(el, '#ff6b9a', { count: 18, power: 6 });
    const hpEl = document.querySelector('.boss-hp');
    if (hpEl) shake(hpEl.closest('.boss') || hpEl);
  });
  on('graduate', ({ habit, evaluation }) =>
    queueMoment(async () => {
      sfx.gong();
      confetti();
      await moment({
        kicker: 'Habit graduated',
        big: '🎓',
        title: habit.title,
        sub: `${evaluation?.completions ?? ''} completions. ${evaluation?.strengthPct ?? 95}% strength. This one runs on autopilot now. Enshrined in the Hall of Fame.`,
        color: sel.statColor(habit.stat),
        actions: [{ label: 'View Hall of Fame', primary: true, fn: () => go('hall') }],
      });
    }),
  );
  on('loot', ({ item, el }) => {
    sfx.loot();
    const r = RARITY[item.rarity];
    if (el) burst(el, r.color, { count: 40, power: 7 });
    toast(h('span', h('b', { style: { color: r.color } }, `${r.label} drop: `), item.name), { icon: '◆', color: r.color, ms: 4200, action: { label: 'Equip', fn: () => { const eq = { ...store.setting('equipped') }; eq[item.kind] = item.value; store.setSetting('equipped', eq); } } });
  });
  on('welcome-back', ({ gap }) => {
    setTimeout(() => toast(h('span', h('b', 'Welcome back. '), `${gap} days away is just a pause. Your progress is all here. Check one habit for a bonus.`), { icon: '↺', color: 'var(--good)', ms: 6000 }), 900);
  });
  on('relapse', () => toast('Counter reset. Your best run and every clean day still count. Start the next run now.', { icon: '↻', color: 'var(--text-1)', ms: 4500 }));
  on('toast', (p) => toast(p.text, p));
  on('rerender', scheduleRender);
  on('achievement', ({ achievement, batch }) => {
    sfx.chime();
    if (batch) toast(h('span', h('b', `${batch} commendations earned`), ' for what you have already done.'), { icon: '✪', color: 'var(--xp)', ms: 5000, action: { label: 'View', fn: () => go('achievements') } });
    else toast(h('span', h('b', 'Commendation: '), achievement.title, h('span.muted', ` · ${achievement.desc}`)), { icon: achievement.icon, color: 'var(--xp)', ms: 5000 });
  });
}


// ---------------- day rollover & nudges ----------------
let lastDay = null;
function tickDay() {
  const d = today();
  if (d !== lastDay) {
    lastDay = d;
    actions.rollover();
  }
}

function backupNudge() {
  const last = store.setting('lastBackupTs') || store.setting('backupNudgeDismissedTs');
  const first = store.setting('firstDay');
  const ageOk = first && Date.now() - new Date(first).getTime() > 14 * 864e5;
  if (ageOk && (!last || Date.now() - last > 14 * 864e5) && store.all('habitLogs').length > 10) {
    setTimeout(() => toast('Your data lives only on this device. Back it up?', { icon: '⤓', ms: 9000, action: { label: 'Backup', fn: () => go('settings') } }), 4000);
    store.setSetting('backupNudgeDismissedTs', Date.now());
  }
}

// ---------------- keyboard ----------------
function wireKeys() {
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'n' || e.key === '/') { e.preventDefault(); openQuickAdd(); }
    const map = { 1: 'today', 2: 'habits', 3: 'tasks', 4: 'quit', 5: 'focus' };
    if (map[e.key] && sel.has(ROUTES.find((r) => r.name === map[e.key]).feature)) go(map[e.key]);
  });
}

// ---------------- boot ----------------
async function boot() {
  if (new URLSearchParams(location.search).get('dev') === '1') localStorage.setItem('mc.dev', '1');
  await store.init();
  if (localStorage.getItem('mc.dev') === '1' && !store.setting('devMode')) store.setSetting('devMode', true);
  applyLook();
  tickDay();
  wireEffects();
  wireKeys();
  unlockAudio();
  startStarfield(() => Number(document.documentElement.dataset.tier || 0));
  store.subscribe(scheduleRender);
  addEventListener('hashchange', navigate);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && (tickDay(), scheduleRender()));
  setInterval(tickDay, 30_000);
  await navigate();
  const boot = document.getElementById('boot');
  boot.style.opacity = '0';
  setTimeout(() => boot.remove(), 400);
  backupNudge();
  if (actions.chapterDue() && parseHash().name === 'today') {
    setTimeout(() => toast(h('span', h('b', 'New Chapter. '), 'A fresh week. Review the last one and pick your focus.'), { icon: '❖', ms: 7000, action: { label: 'Open', fn: () => go('review') } }), 1500);
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW failed', e));
  }
}

window.__mc = { store, sel, actions }; // handy for debugging / Playwright
boot().catch((e) => {
  console.error(e);
  document.getElementById('boot')?.remove();
  screenEl.append(h('div.empty', h('b', 'Boot failure'), String(e?.message || e)));
});
