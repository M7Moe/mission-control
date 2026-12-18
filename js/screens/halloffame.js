// Hall of Fame: graduated habits, the long-term "final boss".
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { statChip } from '../ui/widgets.js';
import * as sel from '../selectors.js';
import * as actions from '../actions.js';
import { prettyDay } from '../core/dates.js';

export default {
  title: 'Hall of Fame',
  narrow: true,
  render(root) {
    const grads = sel.habits('graduated');
    const active = sel.habits('active').map((hb) => ({ hb, ev: sel.habitEval(hb.id) })).sort((a, b) => b.ev.strength - a.ev.strength).slice(0, 3);
    root.append(
      h('header.screen-head', h('div', h('div.label', 'Graduated habits'), h('h1.display', 'Hall of Fame'))),
      h('div.stack-lg',
        grads.length
          ? h('div.hof-grid', grads.map((hb) => {
              const ev = sel.habitEval(hb.id);
              const s = sel.statById(hb.stat);
              return h('div.hof-card.panel.bracket', { style: { '--c': s.color }, dataset: { key: hb.id } },
                h('div.hof-medal', '🎓'),
                h('div.hof-title.display', hb.title),
                statChip(s),
                h('div.hof-meta.num', `${ev.completions} reps · graduated ${prettyDay(hb.graduatedDay || hb.startDay)}`),
                h('div.row', { style: { gap: '6px', justifyContent: 'center' } },
                  h('a.btn.small.ghost', { href: `#/habit/${hb.id}` }, 'History'),
                  h('button.btn.small.ghost', { onclick: () => actions.reviveHabit(hb.id) }, 'Keep tracking')),
              );
            }))
          : h('section.panel.hof-empty',
              h('div.hof-trophy', icon('trophy')),
              h('div.display', { style: { fontSize: '20px' } }, 'The Hall is waiting'),
              h('p.dim', 'A habit graduates when its strength reaches 95%. That usually takes around 66 days of reps. It is the long game, and the real win: a behavior you no longer need willpower for.'),
            ),
        active.length
          ? h('section.panel', h('h2.label.panel-title', { style: { marginBottom: '12px' } }, 'Closest to graduation'),
              h('div.stack', active.map(({ hb, ev }) => h('a.hof-next', { href: `#/habit/${hb.id}`, style: { '--c': sel.statColor(hb.stat) } },
                h('span.grow', hb.title), h('span.bar', { style: { '--p': ev.strength / 0.95, '--c': sel.statColor(hb.stat), width: '120px' } }, h('i')), h('span.num', `${ev.strengthPct}%`)))))
          : null,
      ),
    );
  },
};
