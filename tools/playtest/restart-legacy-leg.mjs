// Legacy leg of the restart-after-conclusion live proof: load one old reset row twice, read through the page only.
//   node tools/playtest/restart-legacy-leg.mjs <port> <game_id> <out_dir>
// Hidden browser, no clicks, no interaction. Nothing here saves the row.
import { createRequire } from 'node:module';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const require = createRequire(join(dirname(fileURLToPath(import.meta.url)), '../../package.json'));
const { chromium } = require('playwright');
const [port, game, OUT] = process.argv.slice(2);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...x) => { const l = x.join(' '); console.log(l); appendFileSync(join(OUT, 'legacy-log.txt'), l + '\n'); };
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
let replayLogs = 0; const posts = [];
page.on('console', m => { if (/Replaying mission conclusion screen on reload/.test(m.text())) replayLogs++; });
page.on('request', r => { if (r.method() !== 'GET') posts.push(`${r.method()} ${new URL(r.url()).pathname}`); });
await page.addInitScript(() => { window.__mc = 0; const iv = setInterval(() => { if (window.eventDispatcher?.on) { clearInterval(iv); window.eventDispatcher.on('mission_concluded', () => { window.__mc++; }); } }, 5); });
for (const n of [1, 2]) {
  replayLogs = 0; posts.length = 0;
  const resp = await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}`, { waitUntil: 'domcontentloaded' });
  log(`load ${n}: HTTP ${resp.status()} url ${new URL(page.url()).pathname}`);
  if (resp.status() >= 400 || !/\/games\/\d+/.test(page.url())) { log('row gone'); break; }
  await page.waitForFunction(() => !!window.__test, null, { timeout: 120000 });
  await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 })); await page.evaluate(() => window.__test.throttleFps(20));
  await sleep(8000);
  const st = await page.evaluate(async (g) => {
    const j = await (await fetch(`/break_escape/games/${g}/objectives`, { headers: { Accept: 'application/json' } })).json();
    const o = document.getElementById('session-resume-overlay');
    return { missionConcludedAt: window.breakEscapeConfig.missionConcludedAt ?? null, replaysCredits: window.breakEscapeConfig.replaysCredits, hasProgress: window.breakEscapeConfig.hasProgress, mc: window.__mc, screens: document.querySelectorAll('#scenario-success-screen').length, overlay: !!o && getComputedStyle(o).display !== 'none', statuses: (JSON.stringify(j).match(/"status":"[a-z]+"/g) || []).join(',') };
  }, game);
  log(`load ${n}:`, JSON.stringify(st), `replayLines=${replayLogs}`, `nonGET=${JSON.stringify(posts)}`);
  await page.screenshot({ path: join(OUT, `legacy-load-${n}.png`) });
}
await browser.close(); log('browser closed');
