// Cosmetic-only loot. Variable rewards: small random chance on completions.

export const RARITY = {
  common: { weight: 60, color: '#a7b0cc', label: 'Common' },
  rare: { weight: 28, color: '#5cd6ff', label: 'Rare' },
  epic: { weight: 10, color: '#b98cff', label: 'Epic' },
  legendary: { weight: 2, color: '#ffd166', label: 'Legendary' },
};

export const LOOT = [
  // accents
  { id: 'accent-ion', kind: 'accent', name: 'Ion Blue', value: '#5ce1ff', rarity: 'common' },
  { id: 'accent-plasma', kind: 'accent', name: 'Plasma Pink', value: '#ff5ca8', rarity: 'common' },
  { id: 'accent-reactor', kind: 'accent', name: 'Reactor Green', value: '#3dffb0', rarity: 'common' },
  { id: 'accent-solar', kind: 'accent', name: 'Solar Flare', value: '#ffb347', rarity: 'rare' },
  { id: 'accent-void', kind: 'accent', name: 'Void Violet', value: '#a47bff', rarity: 'rare' },
  { id: 'accent-gold', kind: 'accent', name: 'Command Gold', value: '#ffd166', rarity: 'epic' },
  // card skins
  { id: 'skin-carbon', kind: 'skin', name: 'Carbon Plating', value: 'carbon', rarity: 'common' },
  { id: 'skin-holo', kind: 'skin', name: 'Holo Foil', value: 'holo', rarity: 'rare' },
  { id: 'skin-circuit', kind: 'skin', name: 'Circuit Etch', value: 'circuit', rarity: 'epic' },
  { id: 'skin-prism', kind: 'skin', name: 'Prism Glass', value: 'prism', rarity: 'legendary' },
  // background effects
  { id: 'bg-comets', kind: 'bg', name: 'Comet Shower', value: 'comets', rarity: 'rare' },
  { id: 'bg-grid', kind: 'bg', name: 'Tactical Grid', value: 'grid', rarity: 'common' },
  { id: 'bg-aurora', kind: 'bg', name: 'Aurora Veil', value: 'aurora', rarity: 'epic' },
  { id: 'bg-blackhole', kind: 'bg', name: 'Event Horizon', value: 'blackhole', rarity: 'legendary' },
  // titles
  { id: 'title-cadet', kind: 'title', name: 'Cadet', value: 'Cadet', rarity: 'common' },
  { id: 'title-navigator', kind: 'title', name: 'Navigator', value: 'Navigator', rarity: 'common' },
  { id: 'title-voidwalker', kind: 'title', name: 'Voidwalker', value: 'Voidwalker', rarity: 'rare' },
  { id: 'title-architect', kind: 'title', name: 'Architect of Habits', value: 'Architect of Habits', rarity: 'epic' },
  { id: 'title-unbroken', kind: 'title', name: 'The Unbroken', value: 'The Unbroken', rarity: 'legendary' },
  // sound packs
  { id: 'sound-classic', kind: 'sound', name: 'Classic HUD', value: 'classic', rarity: 'common' },
  { id: 'sound-crystal', kind: 'sound', name: 'Crystal Chimes', value: 'crystal', rarity: 'rare' },
  { id: 'sound-arcade', kind: 'sound', name: 'Arcade Cabinet', value: 'arcade', rarity: 'epic' },
];

export const DROP_CHANCE = { habit: 0.08, task: 0.08, quest: 0.15, boss: 0.6, focus: 0.12, urge: 0.15, graduation: 1 };

/** Roll for a drop. Returns a loot item or null. */
export function rollLoot(rng, source, ownedIds) {
  const chance = DROP_CHANCE[source] ?? 0.05;
  if (rng() >= chance) return null;
  const owned = new Set(ownedIds);
  const pool = LOOT.filter((l) => !owned.has(l.id));
  if (!pool.length) return null;
  const total = pool.reduce((s, l) => s + RARITY[l.rarity].weight, 0);
  let r = rng() * total;
  for (const l of pool) {
    r -= RARITY[l.rarity].weight;
    if (r <= 0) return l;
  }
  return pool.at(-1);
}
