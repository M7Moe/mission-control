// Settings: pilot, experience, life stats, data (backup / import / reset), about, dev panel.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/widgets.js';
import * as store from '../store.js';
import * as sel from '../selectors.js';
import { emit } from '../events.js';
import { sfx } from '../ui/sound.js';
import { FEATURES } from '../core/unlocks.js';

const VERSION = '1.0.0';
const THEMES = [
  { id: 'nebula', name: 'Nebula', a: '#5ce1ff', b: '#9b8cff', bg: '#0a0d18' },
  { id: 'solar', name: 'Solar', a: '#ffb547', b: '#ff6b5c', bg: '#120c0a' },
  { id: 'abyss', name: 'Abyss', a: '#3dffd0', b: '#2ea8ff', bg: '#031014' },
  { id: 'crimson', name: 'Crimson', a: '#ff5c7a', b: '#ff9b5c', bg: '#12070b' },
  { id: 'mono', name: 'Mono', a: '#e8ecff', b: '#8a93b8', bg: '#0a0d18' },
];

// UI-only state
const ui = { persisted: null, importObj: null, importName: '', importErr: '', resetOpen: false, resetText: '', busy: false };

const rerender = () => emit('rerender');
const getDev = () => import('../dev.js').then((m) => m.default || m.dev);

function toggle(on, label, onTap) {
  return h('button.toggle', { role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, onclick: () => { onTap(!on); sfx.tap?.(); } });
}

function row(title, sub, control) {
  return h('div.set-row', h('div.set-text', h('div.set-title', title), sub ? h('div.set-sub', sub) : null), control);
}

function panel(title, ...kids) {
  return h('section.panel.set-panel', h('h2.label.panel-title', { style: { marginBottom: '12px' } }, title), h('div.stack', kids));
}

function exportBackup() {
  const obj = store.exportJSON();
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const a = h('a', { href: url, download: `mission-control-backup-${ymd}.json`, style: { display: 'none' } });
  document.body.append(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
  store.setSetting('lastBackupTs', Date.now());
  toast('Backup saved to your downloads.', { icon: '⤓' });
}

function backupAgo() {
  const ts = store.setting('lastBackupTs');
  if (!ts) return 'Never backed up';
  const days = Math.floor((Date.now() - ts) / 864e5);
  return days <= 0 ? 'Last backup: today' : `Last backup: ${days} day${days === 1 ? '' : 's'} ago`;
}

function onPickFile(e) {
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const obj = JSON.parse(r.result);
      if (obj?.app !== 'mission-control' || !obj.data) throw new Error('This is not a Mission Control backup.');
      ui.importObj = obj; ui.importName = f.name; ui.importErr = '';
    } catch (err) {
      ui.importObj = null; ui.importErr = err.message || 'Could not read that file.';
    }
    rerender();
  };
  r.onerror = () => { ui.importErr = 'Could not read that file.'; rerender(); };
  r.readAsText(f);
}

async function doImport() {
  if (ui.busy || !ui.importObj) return;
  ui.busy = true;
  try {
    await store.importJSON(ui.importObj);
    toast('Backup restored. Reloading…', { icon: '✔' });
    setTimeout(() => location.reload(), 500);
  } catch (e) {
    ui.busy = false; ui.importErr = e.message || 'Import failed.'; ui.importObj = null; rerender();
  }
}

async function doReset() {
  if (ui.busy || ui.resetText.trim().toUpperCase() !== 'RESET') return;
  ui.busy = true;
  await store.resetAll();
  for (const k of Object.keys(localStorage)) if (k.startsWith('mc.')) localStorage.removeItem(k);
  location.reload();
}

function dataPanel() {
  if (ui.persisted == null && navigator.storage?.persisted) {
    ui.persisted = 'checking';
    navigator.storage.persisted().then((p) => { ui.persisted = p ? 'yes' : 'no'; rerender(); }).catch(() => { ui.persisted = 'no'; rerender(); });
  }
  const stale = !store.setting('lastBackupTs') || Date.now() - store.setting('lastBackupTs') > 14 * 864e5;
  return panel('Data',
    row('Export backup', backupAgo(), h('button.btn.small' + (stale ? '.primary' : ''), { onclick: exportBackup }, icon('download'), 'Export')),
    h('div.set-row',
      h('div.set-text', h('div.set-title', 'Import backup'), h('div.set-sub', 'Replaces everything on this device.')),
      h('label.btn.small.ghost.file-btn', icon('upload'), 'Choose file', h('input', { type: 'file', accept: '.json,application/json', onchange: onPickFile, 'aria-label': 'Import backup file' })),
    ),
    ui.importErr ? h('div.set-alert.bad', ui.importErr) : null,
    ui.importObj ? h('div.set-confirm',
      h('div', h('b', 'Replace all data with '), h('span.mono', ui.importName), '?', h('div.set-sub', `Backup from ${String(ui.importObj.exportedAt || '').slice(0, 10) || 'unknown date'}. Current data will be overwritten.`)),
      h('div.row', { style: { gap: '8px' } },
        h('button.btn.small.primary', { disabled: ui.busy, onclick: doImport }, 'Yes, replace'),
        h('button.btn.small.ghost', { onclick: () => { ui.importObj = null; rerender(); } }, 'Cancel')),
    ) : null,
    h('div.set-row',
      h('div.set-text', h('div.set-title', 'Storage'), h('div.set-sub', ui.persisted === 'yes' ? 'Persistent: the browser will not clear your data automatically.' : ui.persisted === 'no' ? 'Not persistent. Add to Home Screen and keep backups.' : 'Checking…')),
      h('span.chip.plain', { class: ui.persisted === 'yes' ? 'ok' : '', style: ui.persisted === 'yes' ? { '--c': 'var(--good)' } : {} }, h('span.dot'), ui.persisted === 'yes' ? 'Persisted' : ui.persisted === 'no' ? 'Best effort' : '…')),
    h('div.set-danger',
      !ui.resetOpen
        ? h('div.set-row',
            h('div.set-text', h('div.set-title', 'Reset everything'), h('div.set-sub', 'Deletes all habits, XP, loot and settings.')),
            h('button.btn.small.ghost.danger', { onclick: () => { ui.resetOpen = true; ui.resetText = ''; rerender(); } }, icon('trash'), 'Reset'))
        : h('div.set-confirm.bad',
            h('div', h('b', 'This cannot be undone.'), h('div.set-sub', 'Export a backup first if you might want this data. Type RESET to confirm.')),
            h('input.input', { value: ui.resetText, placeholder: 'RESET', autocapitalize: 'characters', autocomplete: 'off', 'aria-label': 'Type RESET to confirm', oninput: (e) => { ui.resetText = e.target.value; rerender(); } }),
            h('div.row', { style: { gap: '8px' } },
              h('button.btn.small.danger-fill', { disabled: ui.resetText.trim().toUpperCase() !== 'RESET' || ui.busy, onclick: doReset }, 'Erase everything'),
              h('button.btn.small.ghost', { onclick: () => { ui.resetOpen = false; rerender(); } }, 'Cancel'))),
    ),
  );
}

function themePanelBody() {
  if (!sel.has('themes')) {
    const f = FEATURES.find((x) => x.key === 'themes');
    return h('div.locked-tease', h('span.lock', icon('lock')), h('div.grow', h('div', { style: { color: 'var(--text-1)', fontWeight: 600 } }, 'Ship Themes'), `Themes unlock at level ${f?.level ?? 5}`));
  }
  const cur = store.setting('theme');
  return h('div.theme-grid', THEMES.map((t) =>
    h('button.theme-card', { dataset: { key: t.id }, 'aria-pressed': String(cur === t.id), style: { '--ta': t.a, '--tb': t.b, '--tbg': t.bg }, onclick: () => { store.setSetting('theme', t.id); sfx.tap?.(); } },
      h('span.theme-swatch'), h('span.theme-name', t.name))));
}

function statsPanel() {
  return panel('Life stats',
    h('div.set-sub', 'Rename the five areas of your life. Names are uppercase, up to 10 characters.'),
    h('div.stat-edit', sel.stats().map((s) =>
      h('label.stat-field', { dataset: { key: s.id }, style: { '--c': s.color } },
        h('span.dot'),
        h('input.input', {
          value: s.name, maxlength: 10, autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, 'aria-label': `Name for ${s.id}`,
          oninput: (e) => { const p = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); e.target.setSelectionRange?.(p, p); },
          onchange: (e) => {
            const name = e.target.value.trim().toUpperCase().slice(0, 10);
            if (!name) { e.target.value = s.name; return; }
            store.setSetting('stats', sel.stats().map((x) => (x.id === s.id ? { ...x, name } : x)));
          },
        })))),
  );
}

function devPanel() {
  const off = (async () => (await getDev()).getOffsetDays())();
  const dv = (fn, after) => async () => { const d = await getDev(); await fn(d); after?.(); };
  const sim = (label, name) => h('button.btn.small.ghost', { onclick: dv((d) => d.seed(name), () => location.reload()) }, label);
  const offsetEl = h('span.num.dev-off', '…');
  off.then((n) => { offsetEl.textContent = `${n >= 0 ? '+' : ''}${n}d`; });
  return h('section.panel.set-panel.dev-panel',
    h('h2.label.panel-title', { style: { marginBottom: '12px' } }, 'Dev panel'),
    h('div.stack',
      row('Unlock everything', 'All modules, ignoring level', toggle(sel.devAll(), 'Unlock everything', async (v) => (await getDev()).setUnlockAll(v))),
      h('div.dev-btns', h('button.btn.small.ghost', { onclick: dv((d) => d.addXp(100)) }, '+100 XP'), h('button.btn.small.ghost', { onclick: dv((d) => d.addXp(1000)) }, '+1000 XP')),
      h('div.set-row', h('div.set-text', h('div.set-title', 'Time travel'), h('div.set-sub', 'Offset ', offsetEl)),
        h('div.dev-btns',
          h('button.btn.small.ghost', { onclick: dv((d) => d.timeTravel(-1), rerender) }, '−1d'),
          h('button.btn.small.ghost', { onclick: dv((d) => d.timeTravel(1), rerender) }, '+1d'),
          h('button.btn.small.ghost', { onclick: dv((d) => d.timeTravel(7), rerender) }, '+7d'),
          h('button.btn.small.ghost', { onclick: dv((d) => d.resetTime(), () => location.reload()) }, 'Reset'))),
      h('div.dev-btns', sim('Simulate 45 days', 'demo'), sim('Simulate 90 days', 'long'), sim('Simulate 5-day absence', 'gap')),
      h('button.btn.small.ghost.danger', { onclick: dv((d) => d.wipe(), () => location.reload()) }, icon('trash'), 'Wipe all data'),
    ));
}

export default {
  title: 'Settings',
  narrow: true,
  render(root, params, query) {
    const showDev = store.setting('devMode') || query?.dev === '1' || query?.dev === 1 || query?.get?.('dev') === '1' || /[?&]dev=1/.test(location.href);
    root.append(
      h('header.screen-head', h('div', h('div.label', 'Ship systems'), h('h1.display', 'Settings'))),
      h('div.set-grid',
        h('div.stack-lg.set-col',
          panel('Pilot',
            h('div.field', h('label.label', { for: 'set-callsign' }, 'Callsign'),
              h('input.input#set-callsign', { value: store.setting('callsign') || '', maxlength: 24, placeholder: 'Pilot', autocomplete: 'off', onchange: (e) => store.setSetting('callsign', e.target.value.trim() || 'Pilot') }))),
          panel('Experience',
            row('Sound', 'Synthesized effects. No files.', toggle(store.setting('sound') !== false, 'Sound', (v) => store.setSetting('sound', v))),
            row('Reduced motion', 'Calmer animations. Also follows your system setting.', toggle(!!store.setting('reduceMotion'), 'Reduced motion', (v) => store.setSetting('reduceMotion', v))),
            h('div.field', h('div.label', 'Theme'), themePanelBody())),
          statsPanel()),
        h('div.stack-lg.set-col',
          dataPanel(),
          panel('About',
            h('div.set-row', h('div.set-title', 'Mission Control'), h('span.chip.plain', `v${VERSION}`)),
            h('p.set-sub', { style: { margin: 0 } }, 'Your data lives only on this device. No account, no server. Export a backup now and then.'),
            h('div.set-hint', icon('upload'), h('div', h('b', 'iPhone: '), 'tap Share, then "Add to Home Screen" to install it like an app.'))),
          showDev ? devPanel() : null)),
    );
  },
};
