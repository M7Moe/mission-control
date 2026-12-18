// Placeholder: replaced in a later phase.
import { h } from '../ui/h.js';
export default {
  title: 'Goals',
  narrow: true,
  render(root) {
    root.append(h('header.screen-head', h('div', h('div.label', 'Module'), h('h1.display', 'Goals'))), h('div.empty', h('b', 'Coming online'), 'This module is being built.'));
  },
};
