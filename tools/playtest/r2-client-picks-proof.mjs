// Live proof of the round-2 client picks (7 Dec 2026), headless, against a keyless server.
//   node tools/playtest/r2-client-picks-proof.mjs --port 3005 --obj g1,g2,g3 --success g4 [--out dir]
// g1..g3: fresh test_objectives games; g4: a fresh test_simple_success game.
//   card 4   save POSTs answer 503; the slow tail answers the same 503 five times; the leave prompt drops
//   card 5   after a reload the bootstrap carries savedCurrentRoom and the load reconcile re-posts enter_room
//   card 15  an unlock_object task that unlocks after its object was served open posts its completion
//   card 9   the Start over panel text: original on an unfinished game, the concluded text on a finished one
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const a = process.argv.slice(2);
const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const port = arg('--port', '3005');
const obj = arg('--obj', '').split(',').filter(Boolean);
const success = arg('--success', '');
const out = arg('--out', 'tmp/r2-client-live');
if (obj.length < 3 || !success) { console.error('need --obj g1,g2,g3 --success g4'); process.exit(2); }
mkdirSync(out, { recursive: true });
const results = {}; const log = [];
const say = (s) => { console.log(s); log.push(s); };
const SAVE = (u) => /\/objectives\/tasks\/[^/]+$/.test(new URL(u).pathname);
const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });

async function open(game, tag, { fail503 = false, skipResume = true, posts = null } = {}) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (e) => say(`[${tag}] PAGEERROR ${String(e).slice(0, 200)}`));
  await page.route((u) => /\/tts$/.test(new URL(u).pathname), (r) => r.abort());
  if (posts) page.on('request', (rq) => { if (rq.method() === 'POST' && SAVE(rq.url())) posts.push(rq.url().split('/').pop()); });
  if (fail503) await page.route(SAVE, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${game}${skipResume ? '?skip_resume=1' : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
  if (!skipResume) return page;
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
const guard = (page) => page.evaluate(() => { const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; });

// ---- card 4 ----
{
  const page = await open(obj[0], 'c4', { fail503: true });
  await page.waitForFunction(() => window.objectivesManager.retryQueue.has('explore_reception'), null, { timeout: 60000 });
  await page.evaluate(() => { window.objectivesManager._retryMaxTimedAttempts = 2; window.objectivesManager._retryDelaysMs = [100000]; });
  const attempt = async () => {
    await page.evaluate(() => { const m = window.objectivesManager; m._retryDueAt.set('explore_reception', Date.now()); return m.drainRetryQueue({ timed: true, now: Date.now() }); });
    await page.waitForTimeout(300);
  };
  const seq = [await guard(page)];
  await attempt(); await attempt();                 // fast attempts
  for (let i = 0; i < 5; i++) { await attempt(); seq.push(await guard(page)); }
  const fails = await page.evaluate(() => window.objectivesManager._tailFails.get('explore_reception'));
  const stillQueued = await page.evaluate(() => window.objectivesManager.retryQueue.has('explore_reception'));
  await page.screenshot({ path: `${out}/card4-dropped.png` });
  results.card4 = seq[0] === true && seq.slice(1, 5).every(Boolean) && seq[5] === false && fails?.n === 5 && stillQueued;
  say(`card 4: prompt before=${seq[0]}, after tail failures 1-5=${JSON.stringify(seq.slice(1))}, tailFails=${JSON.stringify(fails)}, still queued=${stillQueued} -> ${results.card4 ? 'PASS' : 'FAIL'}`);
  await page.close();
}

// ---- card 5 ----
{
  const posts = [];
  let page = await open(obj[1], 'c5a');
  await page.close();                                  // first visit: the server records the room
  page = await open(obj[1], 'c5b', { posts, skipResume: true });
  const r = await page.evaluate(() => ({ saved: window.gameScenario?.savedCurrentRoom, start: window.gameScenario?.startRoom }));
  posts.length = 0;
  await page.evaluate(() => {
    const m = window.objectivesManager;
    m.taskIndex.explore_reception.status = 'active';   // as if the completion had been lost
    window.discoveredRooms = new Set();                // as after a reload, before any room is entered
    m.reconcileWithGameState();
  });
  await page.waitForTimeout(1500);
  results.card5 = typeof r.saved === 'string' && r.saved === r.start && posts.includes('explore_reception');
  say(`card 5: savedCurrentRoom=${r.saved} (start ${r.start}), reconcile POSTs=${JSON.stringify(posts)} -> ${results.card5 ? 'PASS' : 'FAIL'}`);
  await page.close();
}

// ---- card 15 ----
{
  const posts = [];
  const page = await open(obj[2], 'c15', { posts });
  posts.length = 0;
  await page.evaluate(() => {
    const m = window.objectivesManager;
    m.taskIndex.unlock_safe.status = 'locked';
    m.reconcileRoomObjects({ objects: [{ id: 'office_safe', name: 'Safe', type: 'safe', lockType: 'pin', locked: false }] });
  });
  await page.waitForTimeout(600);
  const before = posts.filter((p) => p === 'unlock_safe').length;
  await page.evaluate(() => window.objectivesManager.unlockTask('unlock_safe'));
  await page.waitForTimeout(1500);
  const after = posts.filter((p) => p === 'unlock_safe').length;
  results.card15 = before === 0 && after >= 1;
  say(`card 15: unlock_safe POSTs while locked=${before}, after it unlocked=${after} -> ${results.card15 ? 'PASS' : 'FAIL'}`);
  await page.close();
}

// ---- card 9 ----
async function panelText(game, tag) {
  const page = await open(game, tag, { skipResume: false });
  await page.waitForFunction(() => document.getElementById('session-resume-overlay')?.style.display === 'flex', null, { timeout: 60000 });
  await page.click('#session-restart-btn');
  const text = await page.evaluate(() => document.getElementById('session-restart-confirm-text').textContent);
  const shown = await page.evaluate(() => getComputedStyle(document.getElementById('session-restart-confirm')).display !== 'none');
  const concluded = await page.evaluate(() => !!window.breakEscapeConfig.missionConcludedAt);
  await page.screenshot({ path: `${out}/card9-${tag}.png` });
  await page.close();
  return { text, shown, concluded };
}
{
  const fresh = await panelText(obj[2], 'c9-unfinished');
  // finish the success game, then reload it with the resume dialog
  let page = await open(success, 'c9s');
  await page.evaluate(() => window.objectivesManager.completeTask('activate_terminal'));
  await page.waitForTimeout(2500);
  await page.close();
  const done = await panelText(success, 'c9-concluded');
  results.card9 = fresh.shown && !fresh.concluded && /erases your progress/.test(fresh.text)
    && done.shown && done.concluded && done.text === 'This mission is complete. Starting over clears this run and keeps your completion.';
  say(`card 9: unfinished -> "${fresh.text}" (concluded=${fresh.concluded}); finished -> "${done.text}" (concluded=${done.concluded}) -> ${results.card9 ? 'PASS' : 'FAIL'}`);
}

await browser.close();
writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
writeFileSync(`${out}/run.log`, log.join('\n') + '\n');
process.exit(Object.values(results).every(Boolean) ? 0 : 1);
