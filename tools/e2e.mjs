// End-to-end "Done when" flow on a fresh install, at iPhone 14 size, driving the real UI.
//   fresh → add habit with if-then plan → one-tap check → XP flies → level up → unlock Quit
//   → add quit-habit → Urge Surf → (dev XP to L4) → boss task → beat it.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdir } from 'node:fs/promises';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = 5900 + Math.floor(Math.random() * 90);
const server = spawn(process.execPath, [join(root, 'tools/serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
await mkdir(join(root, 'screenshots'), { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.stack || e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

let step = 0;
const ok = (msg) => console.log(`  ✔ ${++step}. ${msg}`);
const shot = (n) => page.screenshot({ path: join(root, 'screenshots', `e2e-${String(step).padStart(2, '0')}-${n}.png`) });
const mc = (fn, arg) => page.evaluate(fn, arg);
const closeMoments = async () => {
  for (let i = 0; i < 5; i++) {
    const btn = page.locator('.moment .btn.primary').first();
    if (await btn.count()) { await btn.click(); await page.waitForTimeout(350); } else break;
  }
};

try {
  const base = `http://localhost:${PORT}/index.html`;
  await page.goto(`${base}#/today`);
  await page.waitForFunction(() => window.__mc && !document.getElementById('boot'));
  if ((await mc(() => window.__mc.store.all('habits').length)) !== 0) throw new Error('not a fresh install');
  ok('fresh install opens on Today, nothing to set up');
  await shot('fresh');

  // 1. Habit with if-then plan
  await page.getByRole('button', { name: 'New habit' }).first().click();
  await page.fill('#he-title', 'Read 20 minutes');
  await page.getByPlaceholder('pour my morning coffee').fill('get into bed');
  await page.getByRole('button', { name: 'Hard · 30' }).click();
  await page.getByRole('button', { name: 'Commission habit' }).click();
  await page.waitForTimeout(500);
  await page.waitForSelector('.habit-plan >> text=get into bed');
  ok('habit created with an if-then plan, plan shown on the card');

  // 2. One tap
  await page.getByRole('button', { name: 'Complete Read 20 minutes' }).click();
  await page.waitForSelector('.xp-fly', { timeout: 2000 });
  ok('one tap → XP flies toward the bar');
  await page.waitForTimeout(1200);
  const xp1 = await mc(() => window.__mc.sel.xpTotal());
  if (xp1 < 30) throw new Error(`xp ${xp1}`);
  ok(`XP recorded in the ledger (${xp1})`);
  await shot('checked');

  // 3. Quick add a task and finish it → quests complete → level 2
  await page.locator('.tab-add').click();
  await page.locator('.qa-input').fill('task: water the plants');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  if (!(await page.locator('.moment').count())) {
    await page.getByRole('button', { name: 'Complete Water the plants' }).first().click();
    await page.waitForTimeout(800);
  }
  await page.waitForSelector('.moment', { timeout: 4000 });
  const lv = await mc(() => window.__mc.sel.level().level);
  if (lv < 2) throw new Error(`level ${lv}`);
  ok(`level-up moment shown (now L${lv}), with unlocks listed`);
  await shot('levelup');
  if (!(await page.locator('.moment >> text=Quit Protocol').count())) throw new Error('quit unlock not announced');
  ok('Quit Protocol unlock announced in the cinematic');
  await closeMoments();

  // 4. Quit habit via quick add
  await page.goto(`${base}#/today`);
  await page.waitForTimeout(400);
  await page.locator('.tab-add').click();
  await page.locator('.qa-input').fill('quit: doomscroll');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  if ((await mc(() => window.__mc.store.all('quitHabits').length)) !== 1) throw new Error('quit not created');
  ok('quit-habit created from quick add ("quit: doomscroll")');
  await page.goto(`${base}#/quit`);
  await page.waitForTimeout(1300);
  await shot('quit');

  // 5. Urge Surf
  const qid = await mc(() => window.__mc.store.all('quitHabits')[0].id);
  await page.goto(`${base}#/urge/${qid}`);
  await page.waitForTimeout(800);
  await shot('urge');
  ok('Urge Surf screen opens');
  // advance: try the visible start / skip controls, then answer "rode it out"
  for (const name of [/start|begin|ride/i, /skip/i]) {
    const b = page.getByRole('button', { name }).first();
    if (await b.count()) { await b.click(); await page.waitForTimeout(500); }
  }
  const yes = page.getByRole('button', { name: /yes|rode it out|i rode/i }).first();
  await yes.waitFor({ timeout: 5000 });
  await yes.click();
  await page.waitForTimeout(900);
  const rode = await mc(() => window.__mc.store.all('urgeLogs').filter((u) => u.rodeOut).length);
  if (rode !== 1) throw new Error('urge not logged');
  ok('urge ridden out → logged and rewarded');
  await closeMoments();

  // 6. Boss: jump to L4 with dev XP (real use takes ~a week), then create + beat a boss via UI
  await mc(async () => (await import('/js/dev.js')).addXp(900));
  await page.waitForTimeout(600);
  await closeMoments();
  await page.goto(`${base}#/tasks`);
  await page.waitForTimeout(400);
  await page.locator('.qa-bar input').first().fill('boss: ship portfolio site fri');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const bossId = await mc(() => window.__mc.store.all('tasks').find((t) => t.boss)?.id);
  if (!bossId) throw new Error('boss not created');
  ok('boss spawned from quick add ("boss: …")');
  const addHit = page.locator('.boss input').first();
  for (const s of ['Design', 'Build', 'Deploy']) {
    await addHit.fill(s);
    await addHit.press('Enter');
    await page.waitForTimeout(250);
  }
  const subs = await mc((id) => window.__mc.store.get('tasks', id).subtasks.length, bossId);
  if (subs < 3) throw new Error(`subtasks ${subs}`);
  ok('3 hits (subtasks) added to the boss');
  await shot('boss');
  for (let i = 0; i < subs; i++) {
    await page.locator('.boss').first().getByRole('button', { name: /^Hit:/ }).first().click();
    await page.waitForTimeout(450);
  }
  await page.waitForSelector('.moment >> text=Boss defeated', { timeout: 4000 });
  await shot('boss-defeated');
  const def = await mc((id) => !!window.__mc.store.get('tasks', id).boss.defeatedTs, bossId);
  if (!def) throw new Error('boss not defeated');
  ok('boss defeated → explosion + full-screen moment + big XP');
} catch (e) {
  console.error('\nE2E FAILED at step', step + 1, ':', e.message);
  await shot('failure').catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
if (errors.length) {
  console.error('\nPAGE ERRORS:\n' + [...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else if (!process.exitCode) console.log('\nE2E passed, no page errors');
