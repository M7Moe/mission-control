// Hash router with unlock gating. Screens are lazy-loaded ES modules:
//   export default { title, render(root, params) → optional cleanup() }
// render() is called again on every store change; screens build fresh DOM and the app morphs it in place.

export const ROUTES = [
  { name: 'today', title: 'Command', icon: 'today', feature: 'today', load: () => import('./screens/today.js'), nav: true },
  { name: 'habits', title: 'Habits', icon: 'habits', feature: 'habits', load: () => import('./screens/habits.js'), nav: true },
  { name: 'tasks', title: 'Tasks', icon: 'tasks', feature: 'tasks', load: () => import('./screens/tasks.js'), nav: true },
  { name: 'quit', title: 'Quit', icon: 'quit', feature: 'quit', load: () => import('./screens/quit.js'), nav: true },
  { name: 'focus', title: 'Focus', icon: 'focus', feature: 'focus', load: () => import('./screens/focus.js'), nav: true },
  { name: 'character', title: 'Character', icon: 'character', feature: 'character', load: () => import('./screens/character.js'), nav: true },
  { name: 'review', title: 'Chapter', icon: 'review', feature: 'today', load: () => import('./screens/review.js'), nav: true },
  { name: 'journal', title: 'Log', icon: 'journal', feature: 'journal', load: () => import('./screens/journal.js'), nav: true },
  { name: 'goals', title: 'Goals', icon: 'goals', feature: 'goals', load: () => import('./screens/goals.js'), nav: true },
  { name: 'hall', title: 'Hall of Fame', icon: 'trophy', feature: 'habits', load: () => import('./screens/halloffame.js'), nav: true },
  { name: 'inventory', title: 'Inventory', icon: 'loot', feature: 'loot', load: () => import('./screens/inventory.js'), nav: true },
  { name: 'achievements', title: 'Commendations', icon: 'star', feature: 'achievements', load: () => import('./screens/achievements.js'), nav: true },
  { name: 'settings', title: 'Settings', icon: 'settings', feature: 'today', load: () => import('./screens/settings.js'), nav: true },
  { name: 'habit', title: 'Habit', icon: 'habits', feature: 'habits', load: () => import('./screens/habit-detail.js'), nav: false },
  { name: 'urge', title: 'Urge Surf', icon: 'wave', feature: 'quit', load: () => import('./screens/urge.js'), nav: false },
];

export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const [name, ...rest] = path.split('/');
  return { name: name || 'today', params: rest, query: Object.fromEntries(new URLSearchParams(query)) };
}

export function go(name, ...params) {
  const target = `#/${[name, ...params].join('/')}`;
  if (location.hash !== target) location.hash = target;
}
