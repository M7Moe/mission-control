// Character sheet: rank, Life Stats radar, "who you're becoming" per stat, season, stat editor.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { bar, radar, openSheet, toast, progressRing } from '../ui/widgets.js';
import { sfx } from '../ui/sound.js';
import * as sel from '../selectors.js';
import * as store from '../store.js';
import { today } from '../clock.js';
import { addDays } from '../core/dates.js';
import { levelTitle, statLevelFromXp, EXTRA_STAT_COLORS } from '../core/xp.js';
import { seasonTier, SEASON_TIER_XP } from '../core/chapters.js';

const MAX_STATS = 8;
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** What the last 30 days say about who you are becoming in this stat. */
function becoming(stat) {
  const from = addDays(today(), -29);
  const ev = sel.xpEvents().filter((e) => e.stat === stat.id && e.day >= from);
  const xp = ev.reduce((s, e) => s + e.amount, 0);
  if (!xp) return { xp: 0, text: 'Quiet lately. One small win wakes this stat up.' };
  const count = (src) => ev.filter((e) => e.source === src).length;
  const habitEv = ev.filter((e) => e.source === 'habit');
  const perHabit = {};
  for (const e of habitEv) perHabit[e.refId] = (perHabit[e.refId] || 0) + 1;
  const topId = Object.entries(perHabit).sort((a, b) => b[1] - a[1])[0]?.[0];
  const top = topId && store.get('habits', topId)?.title;
  const parts = [];
  if (habitEv.length) parts.push(`${plural(habitEv.length, 'habit check-in')}${top && Object.keys(perHabit).length > 1 ? ` (most: ${top})` : top ? ` (${top})` : ''}`);
  const bosses = count('boss');
  if (bosses) parts.push(plural(bosses, 'boss', 'bosses'));
  const tasks = count('task') + count('subtask') + count('boss-hit');
  if (tasks) parts.push(plural(tasks, 'task step'));
  const focus = count('focus');
  if (focus) parts.push(plural(focus, 'focus session'));
  const urges = count('urge');
  if (urges) parts.push(plural(urges, 'urge ridden out', 'urges ridden out'));
  const journal = count('journal');
  if (journal) parts.push(plural(journal, 'journal entry', 'journal entries'));
  return { xp, text: parts.slice(0, 3).join(', ') || 'Steady progress.' };
}

function openStatEditor() {
  openSheet((close) => {
    let draft = sel.stats().map((s) => ({ ...s, _name: s.name }));
    let error = '';
    const root = h('div.stack-lg');
    const draw = () => root.replaceChildren(...build());
    const build = () => [
      h('h2', 'Life Stats'),
      h('p.muted.ch-note', 'Rename a stat or add your own (up to 8). Ids never change, so your XP history stays intact.'),
      h('div.stack', draft.map((s, i) =>
        h('div.ch-edit-row', { style: { '--c': s.color } },
          h('span.ch-edit-dot'),
          h('input.input', { value: s._name, maxlength: 12, 'aria-label': `Name of stat ${i + 1}`, placeholder: 'Name', oninput: (e) => (s._name = e.target.value) }),
        ))),
      draft.length < MAX_STATS
        ? h('button.btn.ghost.block', { onclick: () => {
            const used = new Set(draft.map((s) => s.color));
            const color = EXTRA_STAT_COLORS.find((c) => !used.has(c)) || EXTRA_STAT_COLORS[draft.length % EXTRA_STAT_COLORS.length];
            draft.push({ id: `s_${Date.now().toString(36)}`, name: '', _name: '', color, isNew: true });
            sfx.tap();
            draw();
            root.querySelector('.ch-edit-row:last-of-type input')?.focus();
          } }, icon('plus'), 'Add a custom stat')
        : h('p.muted.ch-note', 'Maximum of 8 stats reached.'),
      error ? h('p.ch-error', error) : null,
      h('div.row', { style: { gap: '8px' } },
        h('button.btn.ghost', { onclick: close }, 'Cancel'),
        h('div.grow'),
        h('button.btn.primary', { onclick: () => {
          const next = draft.map((s) => ({ id: s.id, name: (s._name || '').trim().toUpperCase() || (s.isNew ? '' : s.name), color: s.color }));
          if (next.some((s) => !s.name)) { error = 'Give every stat a name.'; draw(); return; }
          if (new Set(next.map((s) => s.name)).size !== next.length) { error = 'Stat names must be different.'; draw(); return; }
          store.setSetting('stats', next);
          sfx.chime();
          toast('Life Stats updated.', { icon: '⬡' });
          close();
        } }, 'Save')),
    ];
    draw();
    return root;
  }, { label: 'Edit Life Stats' });
}

function hero() {
  const lv = sel.level();
  const title = sel.equipped()?.title || levelTitle(lv.level);
  return h('section.panel.bracket.ch-hero',
    progressRing({ size: 112, stroke: 7, pct: lv.pct, color: 'var(--xp)', label: h('div.ch-ring', h('small.label', 'LV'), h('b.num', String(lv.level))) }),
    h('div.grow',
      h('div.label', store.setting('callsign') || 'Pilot'),
      h('h1.display.ch-rank', title),
      h('div.row-between', h('span.num.muted', { style: { fontSize: '12px' } }, `${lv.into} / ${lv.need} XP to next`), h('span.num.ch-total', `${sel.xpTotal().toLocaleString()} XP`)),
      bar(lv.pct, { ticks: true, cls: 'thick' }),
    ),
  );
}

function radarPanel(stats, levels) {
  const values = stats.map((s) => levels[s.id]?.level ?? 1);
  return h('section.panel.ch-radar',
    h('div.panel-head', h('h2.label.panel-title', 'Life Stats'), h('button.btn.small.ghost', { onclick: openStatEditor }, icon('edit'), 'Edit')),
    h('div.ch-radar-wrap', radar(stats, values, { size: 300, max: Math.max(5, ...values) })),
    h('div.ch-legend', stats.map((s) => h('span.ch-leg', { dataset: { key: s.id }, style: { '--c': s.color } }, h('i'), h('b.num', String(levels[s.id]?.level ?? 1))))),
  );
}

function statCard(s, xpMap) {
  const total = xpMap[s.id] || 0;
  const lv = statLevelFromXp(total);
  const b = becoming(s);
  return h('article.panel.ch-stat', { dataset: { key: s.id }, style: { '--c': s.color } },
    h('div.row-between',
      h('h3.ch-stat-name', s.name),
      h('div.ch-stat-lv', h('small.label', 'LV'), h('b.num', String(lv.level)))),
    bar(lv.pct, { color: s.color }),
    h('div.row-between.num.muted', { style: { fontSize: '12px' } }, h('span', `${lv.into} / ${lv.need} XP`), h('span', `${total.toLocaleString()} total`)),
    h('p.ch-becoming', b.xp ? [h('b', `${s.name} +${b.xp} XP`), `: ${b.text}`] : b.text),
    b.xp ? h('small.muted', 'Last 30 days') : null,
  );
}

function seasonPanel() {
  const season = sel.season();
  const xp = sel.seasonXp();
  const t = seasonTier(xp);
  return h('section.panel.ch-season', { style: { '--c': season.accent } },
    h('div.panel-head', h('h2.label.panel-title', 'Season'), h('span.chip', { style: { '--c': season.accent } }, `Tier ${t.tier}`)),
    h('div.ch-season-name.display', season.name),
    h('div.row-between.num', { style: { margin: '8px 0 6px' } }, h('b', { style: { color: season.accent } }, `${xp.toLocaleString()} XP`), h('span.muted', { style: { fontSize: '12px' } }, `${t.into} / ${SEASON_TIER_XP} to tier ${t.tier + 1}`)),
    bar(t.into / SEASON_TIER_XP, { color: season.accent, ticks: true }),
  );
}

export default {
  title: 'Character',
  narrow: false,
  render(root) {
    const stats = sel.stats();
    const xpMap = sel.statXp();
    const levels = sel.statLevels();
    const top = [...stats].sort((a, b) => (xpMap[b.id] || 0) - (xpMap[a.id] || 0))[0];
    root.append(
      h('header.screen-head', h('div', h('div.label', 'Character sheet'), h('h1.display', 'Who you are becoming'),
        top && xpMap[top.id] ? h('div.muted', { style: { fontSize: '13px', marginTop: '4px' } }, `Strongest stat: ${top.name}`) : null)),
      h('div.ch-grid',
        h('div.ch-side', hero(), radarPanel(stats, levels), seasonPanel()),
        h('div.ch-main',
          h('div.label.ch-sub', 'Stat breakdown'),
          h('div.ch-cards', stats.map((s) => statCard(s, xpMap))),
        ),
      ),
    );
  },
};
