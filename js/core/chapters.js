// Fresh starts: every Monday a new Chapter, every month a new Season.

import { weekStart, addDays, diffDays, monthKey } from './dates.js';
import { seeded, pick } from './rng.js';

export function chapterOf(day) {
  const start = weekStart(day);
  return { id: start, start, end: addDays(start, 6) };
}

/** Chapter number counted from the first week the user used the app. */
export function chapterNumber(firstDay, day) {
  return Math.floor(diffDays(weekStart(firstDay), weekStart(day)) / 7) + 1;
}

const ADJ = ['Silent', 'Burning', 'Frozen', 'Hidden', 'Rising', 'Shattered', 'Golden', 'Iron', 'Drifting', 'Crimson', 'Electric', 'Last', 'First', 'Wandering', 'Hollow', 'Endless'];
const NOUN = ['Comet', 'Nebula', 'Signal', 'Horizon', 'Orbit', 'Pulsar', 'Eclipse', 'Frontier', 'Meridian', 'Vanguard', 'Halo', 'Tide', 'Ember', 'Zenith', 'Relay', 'Quasar'];
const SEASON_ACCENTS = ['#5ce1ff', '#9b8cff', '#3df5a7', '#ffb547', '#ff6b9a', '#7cf0ff', '#c3f75c', '#ff8a5c', '#5cd6ff', '#b98cff', '#ffd166', '#5cffd1'];

export function seasonFor(dayOrMonth) {
  const id = dayOrMonth.length > 7 ? monthKey(dayOrMonth) : dayOrMonth;
  const rng = seeded(`season:${id}`);
  const month = +id.slice(5, 7);
  return { id, name: `Season of the ${pick(rng, ADJ)} ${pick(rng, NOUN)}`, accent: SEASON_ACCENTS[(month - 1) % 12] };
}

/** Season XP track: tiers every 300 XP within the month. */
export const SEASON_TIER_XP = 300;
export function seasonTier(seasonXp) {
  return { tier: Math.floor(seasonXp / SEASON_TIER_XP), into: seasonXp % SEASON_TIER_XP, need: SEASON_TIER_XP };
}
