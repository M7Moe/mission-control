// Commendations: few and meaningful. Each is a pure check over a snapshot of the user's data.

export const ACHIEVEMENTS = [
  { id: 'first-rep', icon: '◍', title: 'First Rep', desc: 'Complete a habit for the first time.', check: (s) => s.habitChecks >= 1 },
  { id: 'week-one', icon: '7', title: 'Week One', desc: 'Reach a 7-day streak on any habit.', check: (s) => s.bestStreak >= 7 },
  { id: 'month-strong', icon: '30', title: 'Month Strong', desc: 'Reach a 30-day streak on any habit.', check: (s) => s.bestStreak >= 30 },
  { id: 'shield-saved', icon: '⛨', title: 'Shield Wall', desc: 'A shield absorbed a missed day. Forgiveness built in.', check: (s) => s.shieldsUsed >= 1 },
  { id: 'comeback', icon: '↺', title: 'The Comeback', desc: 'Return after a gap and check a habit. This is the hardest rep.', check: (s) => s.comebacks >= 1 },
  { id: 'graduate', icon: '🎓', title: 'Graduate', desc: 'A habit reached 95% strength and graduated.', check: (s) => s.graduated >= 1 },
  { id: 'boss-slayer', icon: '☠', title: 'Boss Slayer', desc: 'Defeat your first boss.', check: (s) => s.bossesDefeated >= 1 },
  { id: 'surfer', icon: '≋', title: 'Urge Surfer', desc: 'Ride out 10 urges.', check: (s) => s.urgesRidden >= 10 },
  { id: 'clean-30', icon: '⊘', title: '30 Days Free', desc: 'A 30-day clean run on a quit habit.', check: (s) => s.bestCleanDays >= 30 },
  { id: 'deep-work', icon: '◔', title: 'Deep Work', desc: '1,000 focus minutes in total.', check: (s) => s.focusMinutes >= 1000 },
  { id: 'chapters-4', icon: '❖', title: 'Four Chapters', desc: 'Review four weekly Chapters.', check: (s) => s.chaptersReviewed >= 4 },
  { id: 'level-5', icon: '5', title: 'Officer', desc: 'Reach level 5.', check: (s) => s.level >= 5 },
  { id: 'level-10', icon: '10', title: 'Admiral', desc: 'Reach level 10.', check: (s) => s.level >= 10 },
  { id: 'balanced', icon: '⬡', title: 'Well-Rounded', desc: 'Earn 200+ XP in every Life Stat.', check: (s) => s.minStatXp >= 200 },
];

/** Returns ids of achievements whose condition holds and that are not yet earned. */
export function newlyEarned(snapshot, earnedIds) {
  const have = new Set(earnedIds);
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.check(snapshot)).map((a) => a.id);
}
