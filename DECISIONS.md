# Decisions

Choices made without asking, with the reason for each one.

1. **No bundled webfont.** Fetching a font file overnight means an external download. A system stack (Segoe UI Variable / SF Pro, plus ui-monospace) looks native on both iPhone and Windows and costs 0 KB. A font can go in `fonts/` later.
2. **Tasks and daily quests are available at L1.** The brief's suggested order starts with "Today + Habits". Quests are what makes the "Welcome back" re-entry work, and tasks are a daily need, so leaving them out would add friction. Bosses (big tasks as fights) still unlock at L4.
3. **Unlock order:** L1 Today/Habits/Tasks/Quests · L2 Quit habits + Urge Surf · L3 Focus timer + Journal · L4 Bosses · L5 Themes + Achievements · L6 Character sheet (radar, stat rename) · L7 Review insights (triggers, strength deltas) · L8 Loot + Inventory · L9 Goals · L10 Seasons track. The basic Monday Chapter recap is on from week 1, because fresh starts are a core mechanic.
4. **Subtasks are stored inside their task, and a boss is a flag on a task** (`task.boss`), not separate stores. A boss is a task, so this keeps one source of truth.
5. **Undo is allowed the same day.** Un-tapping a habit by mistake appends a `voids` event instead of deleting anything. The ledger stays append-only, and there is no "XP loss" mechanic.
6. **Graduated habits** leave Today and move to the Hall of Fame. They can be revived to keep tracking.
7. **Level curve** `100·L^1.5` per level: L2 within day 1, L4 in about a week, L6 in about 2–3 weeks, L8 in about 5–6 weeks, L10 in about 2 months. That spreads unlocks across the novelty dip in weeks 2–6.
8. **Habit strength step** `k = 1 − 0.05^(1/66) ≈ 0.0444`. 66 perfect dones reach 95%. A miss multiplies strength by 0.96, so it slows progress without resetting it.
