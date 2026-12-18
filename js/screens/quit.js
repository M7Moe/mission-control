// Quit habits: live clean-time counters, urge entry point, neutral relapse logging, urge history + top triggers.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { openSheet, toast, emptyState, statChip } from '../ui/widgets.js';
import { fmtClean, startCleanTickers } from '../ui/cards.js';
import { sfx } from '../ui/sound.js';
import * as sel from '../selectors.js';
import * as store from '../store.js';
import * as actions from '../actions.js';
import { today } from '../clock.js';
import { daysFree, topTriggers } from '../core/quit.js';
import { addDays, daysBetween, monthStart, prettyDay, splitDuration } from '../core/dates.js';
import { go } from '../router.js';
import { emit } from '../events.js';

let armedArchive = null; // quit id awaiting a second tap

// ---------- sheets ----------
export function openQuitEditor() {
  const d = { title: '', stat: 'spirit', why: '' };
  return openSheet((close) => {
    const root = h('div.stack-lg');
    const submit = () => {
      if (!d.title.trim()) { root.querySelector('#qe-title')?.focus(); return; }
      actions.createQuit({ title: d.title, stat: d.stat, why: d.why.trim() });
      sfx.chime();
      close();
    };
    const draw = () => root.replaceChildren(
      h('h2', 'New quit habit'),
      h('div.field', h('label.label', { for: 'qe-title' }, 'What are you stepping away from?'),
        h('input.input#qe-title', { value: d.title, placeholder: 'Doomscrolling', autofocus: true, oninput: (e) => (d.title = e.target.value), onkeydown: (e) => e.key === 'Enter' && submit() })),
      h('div.field', h('div.label', 'Life stat'),
        h('div.row.wrap', { style: { gap: '8px' } }, sel.stats().map((s) => h('button.chip', { style: { '--c': s.color, height: '32px', padding: '0 12px' }, 'aria-pressed': String(d.stat === s.id), onclick: () => { d.stat = s.id; sfx.tap(); draw(); } }, h('span.dot'), s.name)))),
      h('div.field', h('label.label', { for: 'qe-why' }, 'Why (optional)'),
        h('input.input#qe-why', { value: d.why, placeholder: 'I want my evenings back', oninput: (e) => (d.why = e.target.value), onkeydown: (e) => e.key === 'Enter' && submit() })),
      h('div.row', h('div.grow'), h('button.btn.primary', { onclick: submit }, 'Start the clock')),
    );
    draw();
    return root;
  }, { label: 'New quit habit' });
}

/** Neutral, forward-looking relapse sheet. onDone runs after the relapse is saved. */
export function openRelapseSheet(quit, { onDone } = {}) {
  let note = '';
  return openSheet((close) =>
    h('div.stack-lg',
      h('h2', 'Reset the counter'),
      h('p.q-sheet-copy', 'It happens, and it is data, not a verdict. The counter restarts now. Your best run, your days-free total and your urge history are all kept.'),
      h('div.field', h('label.label', { for: 'rl-note' }, 'Anything worth remembering? (optional)'),
        h('textarea.textarea#rl-note', { placeholder: 'What was going on, what might help next time', autofocus: true, oninput: (e) => (note = e.target.value) })),
      h('div.row', { style: { gap: '8px' } },
        h('button.btn.ghost', { onclick: close }, 'Not now'),
        h('div.grow'),
        h('button.btn.primary', {
          onclick: () => {
            actions.relapse(quit.id, note.trim());
            toast('Counter reset. A new run starts now.', { icon: '↺', color: 'var(--stat-spirit)' });
            close();
            onDone?.();
          },
        }, 'Reset and continue'),
      ),
    ), { label: 'Log a relapse' });
}

// ---------- pieces ----------
function counter(q, e, stat) {
  const t = splitDuration(e.current);
  const pad = (n) => String(n).padStart(2, '0');
  return h('div.q-clock.num', { dataset: { cleanSince: String(e.runStart) }, 'aria-label': 'Time since last reset' },
    h('b', String(t.d)), h('small', 'd'), h('b', pad(t.h)), h('small', 'h'), h('b', pad(t.m)), h('small', 'm'), h('b.q-sec', pad(t.s)), h('small', 's'));
}

function strip(q, relapses) {
  const day = today();
  const startDay = new Date(q.startTs);
  const sd = `${startDay.getFullYear()}-${String(startDay.getMonth() + 1).padStart(2, '0')}-${String(startDay.getDate()).padStart(2, '0')}`;
  const rdays = new Set(relapses.map((r) => r.day));
  const days = daysBetween(addDays(day, -29), day);
  return h('div.q-strip', { role: 'img', 'aria-label': 'Last 30 days, clean versus reset days' },
    days.map((d) => h('i', { class: d < sd ? 'pre' : rdays.has(d) ? 'reset' : 'clean', title: `${prettyDay(d, day)}${rdays.has(d) ? ' · reset' : ''}` })));
}

const trigLabel = (l) => (l[0] === '#' ? l.slice(1) : l[0] === '@' ? `at ${l.slice(1)}` : l[0] === '~' ? `feeling ${l.slice(1)}` : l);

function hhmm(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function urgePanel(q, urges, stat) {
  const ridden = urges.filter((u) => u.rodeOut).length;
  const trig = topTriggers(urges, 5);
  const maxC = Math.max(1, ...trig.map((t) => t.count));
  const day = today();
  return h('div.q-lower',
    h('div.q-col',
      h('div.q-subhead', h('span.label', 'Urge log'), urges.length ? h('span.muted.num', `${ridden} of ${urges.length} ridden out`) : null),
      urges.length
        ? h('ul.list-reset.q-urges', urges.slice(0, 6).map((u) =>
            h('li', { dataset: { key: u.id } },
              h('span.q-dot', { class: u.rodeOut ? 'ok' : 'acted' }),
              h('div.grow', h('div.q-u-main', u.rodeOut ? 'Rode it out' : 'Acted on it', h('span.muted', ` · ${u.intensity}/10`)),
                h('div.q-u-sub', [...(u.tags || []), u.place, u.feeling].filter(Boolean).join(' · ') || 'No details')),
              h('span.muted.num.q-u-when', `${prettyDay(u.day, day)} ${hhmm(u.ts)}`))))
        : h('p.muted.q-hint', 'No urges logged yet. When one hits, tap the button above and surf it.')),
    h('div.q-col',
      h('div.q-subhead', h('span.label', 'Top triggers')),
      trig.length
        ? h('ul.list-reset.q-trigs', trig.map((t) =>
            h('li', { dataset: { key: t.label } },
              h('div.q-t-row', h('span', trigLabel(t.label)), h('span.num.muted', String(t.count))),
              h('div.q-t-bar', h('i', { style: { transform: `scaleX(${(t.count / maxC).toFixed(3)})` } })))))
        : h('p.muted.q-hint', 'Tag your urges and patterns will show up here.')),
  );
}

function quitCard(q) {
  const e = sel.quitEval(q.id);
  const stat = sel.statById(q.stat);
  const relapses = store.where('relapses', (r) => r.quitId === q.id);
  const urges = store.where('urgeLogs', (u) => u.quitId === q.id).sort((a, b) => b.ts - a.ts);
  const day = today();
  const free = daysFree(q, store.all('relapses'), monthStart(day), day);
  const best = splitDuration(e.best);
  const armed = armedArchive === q.id;
  return h('section.panel.bracket.q-card', { style: { '--c': stat.color }, dataset: { key: q.id } },
    h('div.q-head',
      h('div.grow', h('div.row.wrap', { style: { gap: '8px' } }, statChip(stat)), h('h2.display.q-title', q.title), q.why ? h('div.q-why', `“${q.why}”`) : null),
    ),
    h('div.q-hero',
      h('div.label', 'Clean for'),
      counter(q, e, stat),
    ),
    h('div.q-facts',
      h('div', h('span.label', 'Best run'), h('div.q-fact.num', `${best.d}d ${String(best.h).padStart(2, '0')}h`)),
      h('div', h('span.label', 'Free this month'), h('div.q-fact.num', String(free))),
      h('div', h('span.label', 'Resets'), h('div.q-fact.num', String(e.relapseCount))),
    ),
    h('div.q-strip-wrap', strip(q, relapses), h('div.q-strip-legend', h('span.muted', '30 days'), h('span.q-lg', h('i.clean', { style: { background: stat.color } }), 'clean', h('i.reset'), 'reset'))),
    h('button.btn.q-urge', { onclick: () => { sfx.tap(); go('urge', q.id); } }, icon('wave'), 'I have an urge'),
    urgePanel(q, urges, stat),
    h('div.q-foot',
      h('button.btn.small.ghost.q-relapse', { onclick: () => openRelapseSheet(q) }, 'Log a relapse'),
      h('div.grow'),
      h('button.btn.small.ghost', {
        onclick: () => {
          if (armedArchive !== q.id) { armedArchive = q.id; emit('rerender'); setTimeout(() => { if (armedArchive === q.id) { armedArchive = null; emit('rerender'); } }, 4000); return; }
          armedArchive = null;
          actions.archiveQuit(q.id);
          toast('Archived. Your history is kept.', { icon: '▤' });
        },
      }, icon('archive'), armed ? 'Tap to confirm' : 'Archive'),
    ),
  );
}

export default {
  title: 'Quit',
  narrow: false,
  render(root) {
    const qs = sel.quitHabits();
    root.append(
      h('header.screen-head',
        h('div', h('div.label', 'Quit protocol'), h('h1.display', 'Breaking free')),
        h('button.btn.primary', { onclick: openQuitEditor }, icon('plus'), 'New quit habit'),
      ),
      qs.length
        ? h('div.q-grid', qs.map(quitCard))
        : h('div.q-empty',
            emptyState('Nothing to quit yet', 'Pick one habit you want to step away from. The clock starts the moment you add it, and every urge you ride out earns XP.'),
            h('p.muted.q-hint', 'Shortcut: in quick add, type ', h('code', 'quit: doomscroll')),
            h('button.btn.primary', { onclick: openQuitEditor }, icon('plus'), 'Add your first')),
    );
    return startCleanTickers(document.getElementById('screen'));
  },
};
