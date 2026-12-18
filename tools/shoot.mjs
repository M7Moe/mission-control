// Screenshot + smoke test runner (playwright-core, local Chrome).
//   node tools/shoot.mjs                       → all routes, phone + desktop, demo data
//   node tools/shoot.mjs --routes today,habits --seed empty --tag fresh
// Writes screenshots/<tag>-<viewport>-<route>.png and fails if the page logs errors.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const PORT = Number(args.port) || 5200 + Math.floor(Math.random() * 700);
const ALL = ['today', 'habits', 'tasks', 'quit', 'focus', 'character', 'review', 'journal', 'goals', 'hall', 'inventory', 'settings'];
const routes = args.routes ? String(args.routes).split(',') : ALL;
const seed = args.seed || 'demo';
const tag = args.tag || seed;
const viewports = String(args.vp || 'phone,desktop').split(',');
const VPS = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
};

const server = spawn(process.execPath, [join(root, 'tools/serve.mjs'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));
await mkdir(join(root, 'screenshots'), { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const errors = [];

try {
  for (const vpName of viewports) {
    const vp = VPS[vpName];
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.deviceScaleFactor, isMobile: vp.isMobile, hasTouch: vp.hasTouch, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(`[${vpName}] ${m.text()}`));
    page.on('pageerror', (e) => errors.push(`[${vpName}] pageerror: ${args.stack ? e.stack : e.message}`));
    await page.goto(`http://localhost:${PORT}/index.html?dev=1#/today`);
    await page.waitForFunction(() => window.__mc && !document.getElementById('boot'));
    if (seed !== 'empty') {
      await page.evaluate(async (s) => {
        const { dev } = await import('/js/dev.js').catch(() => ({ dev: null }));
        if (dev?.seed) await dev.seed(s);
      }, seed);
      await page.waitForTimeout(400);
    }
    // dismiss any moment overlays
    for (const r of routes) {
      await page.evaluate(() => document.querySelectorAll('.moment').forEach((m) => m.remove()));
      await page.goto(`http://localhost:${PORT}/index.html#/${r}`);
      await page.waitForTimeout(450);
      await page.evaluate(() => document.querySelectorAll('.moment, .toast').forEach((m) => m.remove()));
      const file = join(root, 'screenshots', `${tag}-${vpName}-${r}.png`);
      await page.screenshot({ path: file, fullPage: vpName === 'phone' ? !!args.full : false });
      console.log('shot', file.replace(root, '.'));
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
if (errors.length) {
  console.error('\nPAGE ERRORS:\n' + [...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else console.log('\nno page errors');
