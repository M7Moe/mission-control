// Progressive unlocks: the app starts minimal and grows a new module every level.

export const FEATURES = [
  { key: 'today', level: 1, title: 'Command Center', icon: '◎', desc: 'Your mission HUD.' },
  { key: 'habits', level: 1, title: 'Habits', icon: '◍', desc: 'Build habits with if-then plans.' },
  { key: 'tasks', level: 1, title: 'Tasks', icon: '▣', desc: 'Quick-add and finish tasks.' },
  { key: 'quests', level: 1, title: 'Daily Quests', icon: '✦', desc: 'Three fresh objectives every day.' },
  { key: 'quit', level: 2, title: 'Quit Protocol', icon: '⊘', desc: 'Break bad habits. Clean-time counters and Urge Surf.' },
  { key: 'focus', level: 3, title: 'Focus Reactor', icon: '◔', desc: 'Pomodoro focus sessions that earn XP.' },
  { key: 'journal', level: 3, title: 'Captain’s Log', icon: '✎', desc: 'One line a day, plus mood.' },
  { key: 'bosses', level: 4, title: 'Boss Fights', icon: '☠', desc: 'Turn big tasks into bosses. Subtasks are hits.' },
  { key: 'themes', level: 5, title: 'Ship Themes', icon: '◐', desc: 'Repaint the bridge.' },
  { key: 'achievements', level: 5, title: 'Commendations', icon: '✪', desc: 'Badges for real milestones.' },
  { key: 'character', level: 6, title: 'Character Sheet', icon: '⬡', desc: 'Life Stats radar. See who you are becoming.' },
  { key: 'insights', level: 7, title: 'Review Insights', icon: '⌁', desc: 'Strength trends and urge triggers in your weekly review.' },
  { key: 'loot', level: 8, title: 'Loot Drops', icon: '◆', desc: 'Rare cosmetic drops when you complete things.' },
  { key: 'goals', level: 9, title: 'Long-Range Goals', icon: '➶', desc: 'Goals linked to habits and tasks.' },
  { key: 'seasons', level: 10, title: 'Seasons', icon: '❂', desc: 'A monthly season with its own XP track.' },
];

export function featuresAt(level, devAll = false) {
  return new Set(FEATURES.filter((f) => devAll || f.level <= level).map((f) => f.key));
}

export function isUnlocked(key, level, devAll = false) {
  const f = FEATURES.find((x) => x.key === key);
  return !!f && (devAll || f.level <= level);
}

export function unlocksBetween(fromLevel, toLevel) {
  return FEATURES.filter((f) => f.level > fromLevel && f.level <= toLevel);
}

export function nextUnlock(level) {
  return FEATURES.filter((f) => f.level > level).sort((a, b) => a.level - b.level)[0] || null;
}
