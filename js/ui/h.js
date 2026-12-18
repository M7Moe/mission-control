// Minimal DOM builder.
//   h('div.panel.bracket', {onclick, style:{'--c':'red'}, dataset:{id:1}}, child, [children], 'text')
export function h(sel, props, ...children) {
  if (props == null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) {
    if (props != null) children.unshift(props);
    props = {};
  }
  const tag = sel.match(/^[a-z0-9-]*/i)[0] || 'div';
  const id = (sel.match(/#([\w-]+)/) || [])[1];
  const classes = [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  const el = document.createElement(tag);
  if (id) el.id = id;
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) if (sv != null) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv);
    } else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') listen(el, k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

// Listeners go through a per-element table so morph() can swap handlers without re-binding.
function listen(el, type, fn) {
  el._on ??= {};
  el._bound ??= new Set();
  el._on[type] = fn;
  if (!el._bound.has(type)) {
    el._bound.add(type);
    el.addEventListener(type, (e) => el._on?.[type]?.(e));
  }
}

const TRANSIENT = new Set(['pop', 'pulse', 'shake', 'hit', 'flash']);

/**
 * Patch `from` in place to look like `to`, so CSS transitions run and running animations survive.
 * Children match by data-key when present, else by position.
 */
export function morph(from, to) {
  if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName || (from.dataset?.key ?? null) !== (to.dataset?.key ?? null)) {
    from.replaceWith(to);
    return to;
  }
  if (from.nodeType === 3 || from.nodeType === 8) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return from;
  }
  // attributes
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) {
    if (name === 'class') {
      const keep = [...from.classList].filter((c) => TRANSIENT.has(c));
      const next = [value, ...keep].join(' ').trim();
      if (from.getAttribute('class') !== next) from.setAttribute('class', next);
    } else if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  }
  // listeners
  if (to._on) for (const [t, fn] of Object.entries(to._on)) listen(from, t, fn);
  if (from._on) for (const t of Object.keys(from._on)) if (!to._on?.[t]) delete from._on[t];
  // form state
  if (from.tagName === 'INPUT' || from.tagName === 'TEXTAREA' || from.tagName === 'SELECT') {
    if (document.activeElement !== from && from.value !== to.value) from.value = to.value;
    if (from.checked !== to.checked) from.checked = to.checked;
    return from;
  }
  if (from.dataset?.morph === 'skip') return from;
  // children
  const oldKids = [...from.childNodes];
  const newKids = [...to.childNodes];
  const keyed = new Map();
  for (const k of oldKids) if (k.dataset?.key) keyed.set(k.dataset.key, k);
  let i = 0;
  for (const nk of newKids) {
    const key = nk.dataset?.key;
    const cur = from.childNodes[i] || null;
    let match = null;
    if (key) {
      match = keyed.get(key) || null;
      if (match) keyed.delete(key);
    } else if (cur && !cur.dataset?.key) match = cur;
    if (match) {
      if (match !== cur) from.insertBefore(match, cur);
      morph(match, nk);
    } else from.insertBefore(nk, cur);
    i++;
  }
  while (from.childNodes.length > i) from.lastChild.remove();
  return from;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false || c === true) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function svg(markup, cls = '') {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  const s = t.content.firstElementChild;
  if (cls) s.setAttribute('class', cls);
  return s;
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

/** Escape text for innerHTML contexts. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
