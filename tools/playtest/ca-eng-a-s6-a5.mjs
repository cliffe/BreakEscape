// CA eng lane A, s6 gap 1 (A5): time from page load to the first research action being available in ca14.
// Timed from just before page.goto. Phases: game ready (scenario + __test loaded), brief dismissed, kiosk UI up,
// "Open the browser" (first research action) visible. Screenshot at the research moment.
// The kiosk is opened with window.__test.interact (no walk to the kiosk), so walking time is not included.
// Usage: BE_SPRITE=female_office_worker_v2 node ca-eng-a-s6-a5.mjs <gameId> <port> <outDir>
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { dismiss, ev, EXEC } from './m01-ol-lib.mjs';
const require = createRequire('/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/');
const { chromium } = require('playwright-core');
const [gid, port, out] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, executablePath: EXEC, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
const h = { browser, page, errs, t: ms => page.waitForTimeout(ms) };
const url = `http://127.0.0.1:${port}/break_escape/games/${gid}`;
const marks = {};
const t0 = Date.now();
const mark = (k) => { marks[k] = Date.now() - t0; console.log(k.padEnd(18), (marks[k] / 1000).toFixed(2), 's'); };
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.gameScenario && window.rooms && window.__test && window.player && window.player.body && window.npcNeedsSystem, null, { timeout: 90000, polling: 100 });
mark('game_ready');
await ev(h, () => window.__test.throttleFps?.(20));
await page.setViewportSize({ width: 1400, height: 1000 });
await dismiss(h);
mark('brief_dismissed');
await ev(h, () => window.__test.interact('training_kiosk'));
await page.waitForFunction(() => [...document.querySelectorAll('button, .epr-brief-card .epr-start, .tri-start')].some(b => b.offsetParent && (/Open the browser|^Start$/.test(b.textContent.trim()) || b.matches('.epr-brief-card .epr-start, .tri-start'))), null, { timeout: 60000, polling: 100 });
mark('kiosk_ui');
for (let i = 0; i < 4; i++) {
  const b = await page.$('.epr-brief-card .epr-start, .tri-start');
  if (!b || !(await b.isVisible().catch(() => false))) break;
  await b.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(150);
}
// s3 sequence: the kiosk brief card, then a plain "Start" button, then "Open the browser".
await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.offsetParent && !b.disabled && /^Start$/.test(b.textContent.trim())), null, { timeout: 60000, polling: 100 });
await page.locator('button:visible', { hasText: /^Start$/ }).first().click();
await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.offsetParent && !b.disabled && /^Open the browser/.test(b.textContent.trim())), null, { timeout: 60000, polling: 100 });
mark('research_action');
await page.screenshot({ path: `${out}/s6_a5_research_available.png` });
const res = { gid, port, research_action_s: +(marks.research_action / 1000).toFixed(2), all_s: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, +(v / 1000).toFixed(2)])), errs: errs.slice(0, 3) };
console.log(JSON.stringify(res));
await writeFile(`${out}/s6_a5_timing.json`, JSON.stringify(res, null, 2));
await browser.close();
