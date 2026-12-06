// Live proof of the three owner picks on save-retry (cards 9 to 11, 6 Dec 2026), headless.
//   node tools/playtest/retry-picks-proof.mjs --port 3785 --games 18539,18540,18541 [--out dir]
// One fresh game per pick (test_objectives, from tools/playtest/new-game.sh). Save POSTs
// (/objectives/tasks/<id>, not /skip) are route-aborted to force an outage.
//   pick 9  the tail delay of the real in-page manager lies in 240..300 s (200 draws, real Math.random)
//   pick 10 beforeunload is cancelled only while retries are queued; none before, none after the drain
//   pick 11 "Still trying to save your progress" appears once when retries go slow, never again
//           in that outage, and is not shown by a fast-retry outage
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = arg('--port', '3785');
const games = arg('--games', '').split(',').filter(Boolean);
const out = arg('--out', 'tmp/retry-picks-live');
if (games.length < 3) { console.error('need --games g1,g2,g3 (fresh games)'); process.exit(2); }
mkdirSync(out, { recursive: true });
const SLOW = 'Still trying to save your progress';
const results = {};
const log = [];
const say = (s) => { console.log(s); log.push(s); };

const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });

async function open(game, tag, blocked = false) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (e) => say(`[${tag}] PAGEERROR ${String(e).slice(0, 200)}`));
  await page.route((u) => /\/tts$/.test(new URL(u).pathname), (r) => r.abort());
  // The start room's enter_room task completes during load, so an outage must be in place before it.
  if (blocked) await page.route(SAVE, (r) => r.abort());
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
  await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
  await page.evaluate(() => window.__test.throttleFps(20));
  for (let i = 0; i < 20; i++) {
    const s = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
    if (s === 'title-screen') { await page.keyboard.press('Enter'); await page.waitForTimeout(400); continue; }
    if (s) { await page.evaluate(() => window.__test.minigame.close().catch(() => {})); await page.waitForTimeout(400); continue; }
    const d = await page.evaluate(() => window.__test.dismissBlockingUi('No').catch(() => ({ nothingToDismiss: true })));
    if (d.nothingToDismiss) break;
    await page.waitForTimeout(400);
  }
  return page;
}
const SAVE = (u) => /\/objectives\/tasks\/[^/]+$/.test(new URL(u).pathname);
const block = (page) => page.route(SAVE, (r) => r.abort());
const unblock = (page) => page.unroute(SAVE);
const toastCount = (page) => page.evaluate((t) => [...document.querySelectorAll('.notification')].filter((n) => n.textContent.includes(t)).length, SLOW);
// Seen-ever count: a MutationObserver installed per page, so a toast that came and went is counted.
const watchToasts = (page) => page.evaluate((t) => {
  window.__slowSeen = 0;
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType === 1 && n.classList?.contains('notification') && n.textContent.includes(t)) window.__slowSeen++;
  }))).observe(document.body, { childList: true, subtree: true });
}, SLOW);
// Does a cancelable beforeunload get cancelled by a page handler? (Does not leave the page.)
const guard = (page) => page.evaluate(() => {
  const ev = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(ev);
  return ev.defaultPrevented;
});

let baseGuard;
// ---- pick 9 ----
{
  const page = await open(games[0], 'p9');
  const r = await page.evaluate(() => {
    const m = window.objectivesManager;
    m._retryAttempts.set('explore_reception', m._retryMaxTimedAttempts);
    m._retryRandom = Math.random;
    const d = Array.from({ length: 200 }, () => m._retryDelayFor('explore_reception'));
    return { min: Math.min(...d), max: Math.max(...d), distinct: new Set(d).size };
  });
  baseGuard = await guard(page);
  results.pick9 = r.min >= 240000 && r.max <= 300000 && r.distinct > 50;
  say(`pick 9: tail delay min ${r.min} max ${r.max} distinct ${r.distinct} -> ${results.pick9 ? 'PASS' : 'FAIL'}`);
  await page.close();
}

// ---- pick 10 ----
{
  const page = await open(games[1], 'p10', true);
  const before = baseGuard; // clean game, nothing queued (pick 9's page)
  await page.waitForFunction(() => window.objectivesManager.retryQueue.has('explore_reception'), null, { timeout: 60000 });
  const during = await guard(page);
  await page.screenshot({ path: `${out}/pick10-queued.png` });
  await unblock(page);
  await page.evaluate(() => window.objectivesManager.drainRetryQueue());
  await page.waitForFunction(() => window.objectivesManager.retryQueue.size === 0, null, { timeout: 60000 });
  const done = await page.evaluate(() => window.objectivesManager.taskIndex.explore_reception.status);
  const after = await guard(page);
  results.pick10 = before === false && during === true && after === false && done === 'completed';
  say(`pick 10: prompt with nothing queued=${before}, while queued=${during}, after drain=${after}, task=${done} -> ${results.pick10 ? 'PASS' : 'FAIL'}`);
  await page.close();
}

// ---- pick 11 ----
{
  const page = await open(games[2], 'p11', true);
  await watchToasts(page);
  await page.waitForFunction(() => window.objectivesManager.retryQueue.has('explore_reception'), null, { timeout: 60000 });
  // Slow = 2 timed attempts here (production: 8), so the proof takes seconds. Each attempt is made due by hand.
  await page.evaluate(() => { window.objectivesManager._retryMaxTimedAttempts = 2; });
  const early = await page.evaluate(() => window.__slowSeen);
  const attempt = async () => {
    await page.evaluate(() => { const m = window.objectivesManager; m._retryDueAt.set('explore_reception', Date.now()); return m.drainRetryQueue({ timed: true, now: Date.now() }); });
    await page.waitForTimeout(500);
  };
  await attempt();
  const afterOne = await page.evaluate(() => window.__slowSeen);
  await attempt();
  await page.waitForFunction(() => window.__slowSeen >= 1, null, { timeout: 10000 });
  await page.screenshot({ path: `${out}/pick11-slow-toast.png` });
  const text = await page.evaluate((t) => [...document.querySelectorAll('.notification')].filter((n) => n.textContent.includes(t)).map((n) => ({ cls: n.className, text: n.textContent.trim().replace(/\s+/g, ' ') })), SLOW);
  for (let i = 0; i < 3; i++) await attempt();
  const later = await page.evaluate(() => window.__slowSeen);
  await unblock(page);
  await page.evaluate(() => window.objectivesManager.drainRetryQueue());
  await page.waitForTimeout(800);
  const done = await page.evaluate(() => window.objectivesManager.taskIndex.explore_reception.status);
  results.pick11 = early === 0 && afterOne === 0 && later === 1 && text.length >= 1 && done === 'completed';
  say(`pick 11: seen at queue=${early}, after 1 timed attempt=${afterOne}, after slow + 3 more attempts=${later}, toast=${JSON.stringify(text)}, healed task=${done} -> ${results.pick11 ? 'PASS' : 'FAIL'}`);
  await page.close();
}

await browser.close();
writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
writeFileSync(`${out}/run.log`, log.join('\n') + '\n');
process.exit(Object.values(results).every(Boolean) ? 0 : 1);
