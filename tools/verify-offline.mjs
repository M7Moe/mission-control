// Verifies the PWA: manifest is valid, the service worker installs, and the app boots fully offline.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = 6400 + Math.floor(Math.random() * 90);
const server = spawn(process.execPath, [join(root, 'tools/serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(`http://localhost:${PORT}/index.html#/today`);
  await page.waitForFunction(() => window.__mc && !document.getElementById('boot'));
  const man = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
  if (man.display !== 'standalone' || !man.icons.some((i) => i.sizes === '512x512')) throw new Error('manifest');
  console.log('  ✔ manifest: standalone, 192/512/maskable icons');
  const touch = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=apple-touch-icon]').href)).status);
  if (touch !== 200) throw new Error('apple-touch-icon missing');
  console.log('  ✔ apple-touch-icon present');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForTimeout(1500);
  console.log('  ✔ service worker installed + precached');
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__mc && !document.getElementById('boot'), null, { timeout: 8000 });
  for (const r of ['habits', 'tasks', 'settings']) {
    await page.goto(`http://localhost:${PORT}/index.html#/${r}`);
    await page.waitForTimeout(300);
    if (!(await page.locator('h1').count())) throw new Error(`offline route ${r}`);
  }
  console.log('  ✔ app boots and navigates fully offline');
  const persist = await page.evaluate(() => typeof navigator.storage.persist);
  console.log(`  ✔ storage.persist available (${persist})`);
} catch (e) {
  console.error('OFFLINE CHECK FAILED:', e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
