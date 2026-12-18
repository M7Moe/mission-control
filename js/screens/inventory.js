// Inventory: owned cosmetics grouped by kind, equip/unequip, locked silhouettes to chase.
import { h } from '../ui/h.js';
import { toast } from '../ui/widgets.js';
import * as store from '../store.js';
import * as sel from '../selectors.js';
import { sfx } from '../ui/sound.js';
import { LOOT, RARITY } from '../core/loot.js';

const KINDS = [
  { id: 'accent', label: 'Accent colors' },
  { id: 'skin', label: 'Card skins' },
  { id: 'bg', label: 'Backgrounds' },
  { id: 'title', label: 'Titles' },
  { id: 'sound', label: 'Sound packs' },
];

function preview(item) {
  switch (item.kind) {
    case 'accent': return h('span.inv-prev.accent', { style: { '--v': item.value } });
    case 'title': return h('span.inv-prev.title', item.value);
    case 'skin': return h('span.inv-prev.skin', { dataset: { skin: item.value } });
    case 'bg': return h('span.inv-prev.bgfx', { dataset: { bgfx: item.value } });
    default: return h('span.inv-prev.snd', '♪');
  }
}

function setEquipped(kind, value) {
  store.setSetting('equipped', { ...sel.equipped(), [kind]: value });
  sfx.tap?.();
}

function card(item, owned, eq) {
  const r = RARITY[item.rarity];
  const on = owned && eq[item.kind] === item.value;
  if (!owned) {
    return h('div.inv-card.locked', { dataset: { key: item.id }, style: { '--rc': r.color } },
      h('span.inv-prev.ghost', '?'), h('div.inv-name', '???'), h('div.inv-rar', r.label));
  }
  return h('div.inv-card', { dataset: { key: item.id }, class: on ? 'equipped' : '', style: { '--rc': r.color } },
    preview(item),
    h('div.inv-name', item.name),
    h('div.inv-rar', r.label),
    h('button.btn.small' + (on ? '.ghost' : ''), { 'aria-pressed': String(on), onclick: () => { setEquipped(item.kind, on ? null : item.value); if (!on) toast(`${item.name} equipped`, { color: r.color, icon: '◆' }); } }, on ? 'Unequip' : 'Equip'));
}

export default {
  title: 'Inventory',
  narrow: true,
  render(root) {
    const ownedIds = new Set(sel.inventory().map((i) => i.id ?? i.lootId));
    const eq = sel.equipped() || {};
    const owned = LOOT.filter((l) => ownedIds.has(l.id)).length;
    root.append(
      h('header.screen-head',
        h('div', h('div.label', 'Cargo hold'), h('h1.display', 'Inventory')),
        h('div.inv-count', h('b.num', owned), `/${LOOT.length}`, h('span.label', ' collected'))),
      ...(owned === 0 ? [h('div.empty', h('b', 'Nothing yet'), 'Complete habits and tasks. Rare cosmetics drop at random.')] : []),
      h('div.stack-lg', KINDS.map((k) => {
        const items = LOOT.filter((l) => l.kind === k.id);
        const n = items.filter((i) => ownedIds.has(i.id)).length;
        return h('section.panel', { dataset: { key: k.id } },
          h('div.panel-head', h('h2.label.panel-title', k.label), h('span.muted.num', { style: { fontSize: '12px' } }, `${n}/${items.length}`)),
          h('div.inv-grid', items.map((it) => card(it, ownedIds.has(it.id), eq))));
      })),
    );
  },
};
