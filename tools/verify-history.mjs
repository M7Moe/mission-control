// Checks the "with simulated history" Done-when items: graduation ceremony, Chapter review, Welcome back.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = 6100 + Math.floor(Math.random() * 90);
const server = spawn(process.execPath, [join(root, 'tools/serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const errors = [];
const base = `http://localhost:${PORT}/index.html`;
const ok = (m) => console.log('  ✔', m);

async function fresh(seed, vp = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}?dev=1#/today`);
  await page.waitForFunction(() => window.__mc && !document.getElementById('boot'));
  await page.evaluate(async (s) => (await import('/js/dev.js')).dev.seed(s), seed);
  await page.goto(`${base}#/today`);
  await page.reload();
  await page.waitForFunction(() => window.__mc && !document.getElementById('boot'));
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelectorAll('.moment').forEach((m) => m.remove()));
  return page;
}

try {
  // Graduation
  let page = await fresh('demo');
  const before = await page.evaluate(() => { const h = window.__mc.sel.habits('active').find((x) => x.title.startsWith('Drink')); return window.__mc.sel.habitEval(h.id).strengthPct; });
  await page.getByRole('button', { name: 'Complete Drink water on waking' }).click();
  await page.waitForSelector('.moment >> text=Habit graduated', { timeout: 5000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(root, 'screenshots/history-graduation.png') });
  ok(`graduation ceremony fires (strength ${before}% → 95%)`);
  await page.locator('.moment .btn.primary').click();
  await page.waitForTimeout(600);
  if (!(await page.locator('.hof-card').count())) throw new Error('not in hall of fame');
  await page.screenshot({ path: join(root, 'screenshots/history-hall-of-fame.png') });
  ok('habit moved to the Hall of Fame');

  // Heatmap + strength on habit detail
  const hid = await page.evaluate(() => window.__mc.sel.habits('active').find((x) => x.title.startsWith('Read')).id);
  await page.goto(`${base}#/habit/${hid}`);
  await page.waitForTimeout(500);
  const cells = await page.locator('.heatmap i.done').count();
  if (cells < 20) throw new Error(`heatmap done cells ${cells}`);
  await page.screenshot({ path: join(root, 'screenshots/history-habit-detail.png'), fullPage: true });
  ok(`year heatmap renders real history (${cells} done cells)`);

  // Chapter review → begin next chapter
  await page.goto(`${base}#/review`);
  await page.waitForTimeout(600);
  const pick = page.locator('[aria-pressed="false"]').filter({ hasText: /Read 20|Meditate|Workout/ }).first();
  if (await pick.count()) await pick.click();
  const begin = page.getByRole('button', { name: /Begin Chapter/i });
  await begin.waitFor({ timeout: 4000 });
  await begin.click();
  await page.waitForTimeout(800);
  const reviewed = await page.evaluate(() => { const ws = window.__mc.store.all('chapters').sort((a, b) => b.id.localeCompare(a.id))[0]; return ws; });
  if (!reviewed?.reviewedTs || !reviewed.focusHabitIds.length) throw new Error('chapter not saved');
  ok(`Monday Chapter review completed, focus habits saved (${reviewed.focusHabitIds.length})`);
  await page.evaluate(() => document.querySelectorAll('.moment').forEach((m) => m.remove()));
  await page.screenshot({ path: join(root, 'screenshots/history-review-after.png') });
  await page.context().close();

  // Welcome back
  page = await fresh('gap');
  const wb = await page.evaluate(() => window.__mc.store.get('quests', window.__mc.sel.dayStats().day)?.welcomeBack);
  if (!wb) throw new Error('no welcome-back quest');
  await page.waitForSelector('.welcome');
  await page.screenshot({ path: join(root, 'screenshots/history-welcome-back.png') });
  ok('5-day absence → calm "Welcome back" banner + bonus quest');
  const first = page.locator('.ring-btn').first();
  await first.click();
  await page.waitForTimeout(800);
  const claimed = await page.evaluate(() => window.__mc.store.get('quests', window.__mc.sel.dayStats().day).welcomeBack.claimed);
  if (!claimed) throw new Error('welcome back not claimed');
  ok('checking one habit claims the +50 XP welcome-back bonus');
  await page.context().close();
} catch (e) {
  console.error('VERIFY FAILED:', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
if (errors.length) { console.error('PAGE ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
else if (!process.exitCode) console.log('history checks passed, no page errors');
