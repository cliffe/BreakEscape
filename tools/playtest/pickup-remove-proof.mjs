// Live proof: counts remove_object POSTs to update_room per picked-up item, and reads the
// objective task counts afterwards. PORT=3432 node tools/playtest/pickup-remove-proof.mjs <gameId> <itemId> [<itemId>...]
import { chromium } from 'playwright';
if (!process.env.PORT) { console.error('Usage: PORT=<port> node tools/playtest/pickup-remove-proof.mjs <gameId> <itemId> [<itemId>...]'); process.exit(2); }
const PORT = Number(process.env.PORT), BASE = `http://127.0.0.1:${PORT}`;
const [id, ...items] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await page.route(u => /\/tts$/.test(new URL(u).pathname), r => r.abort());
  const removes = [];
  await page.route(u => /\/update_room$/.test(new URL(u).pathname), async (route) => {
    let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch {}
    if (body.actionType === 'remove_object') removes.push(body.data?.id);
    return route.continue();
  });
  page.on('console', m => { if (/Removing note from scene|Removed object|Synced item removal/.test(m.text())) console.log('  [console]', m.text()); });
  if (process.env.OLD) {
    // serve the pre-fix room-state-sync.js (git ref OLD, e.g. main) to show the double request
    const { execSync } = await import('node:child_process');
    const old = execSync(`git show ${process.env.OLD}:public/break_escape/js/systems/room-state-sync.js`, { maxBuffer: 1e8 }).toString();
    await page.route(u => /\/systems\/room-state-sync\.js/.test(new URL(u).pathname), r => r.fulfill({ status: 200, contentType: 'application/javascript', body: old }));
  }
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch {} });
  await page.goto(`${BASE}/break_escape/games/${id}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
  await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
  await page.evaluate(() => window.__test.throttleFps(20));
  for (let i = 0; i < 4; i++) { const cl = await page.evaluate(() => window.__test.minigame.close()); if (!cl || cl.ok === false) break; await sleep(800); }
  for (const it of items) {
    console.log('interact', it, JSON.stringify(await page.evaluate((x) => window.__test.interact(x), it)));
    await sleep(2500);
    for (let i = 0; i < 3; i++) { const cl = await page.evaluate(() => window.__test.minigame.close()); if (!cl || cl.ok === false) break; await sleep(800); }
    await sleep(1500);
  }
  if (process.env.ASK_BEA) {
    console.log('interact bea', JSON.stringify(await page.evaluate(() => window.__test.interact('bea'))).slice(0, 120));
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => window.__test.waitForDialogue()).catch(() => {});
      const st = await page.evaluate(() => window.__test.minigame.getState()?.dialogue);
      if (st?.awaitingChoice) { const r = await page.evaluate(() => window.__test.minigame.choose('briefcase')); console.log('choose', JSON.stringify(r).slice(0, 100)); for (let k = 0; k < 4; k++) { await sleep(1200); await page.evaluate(() => window.__test.minigame.continue_()).catch(() => {}); } break; }
      await page.evaluate(() => window.__test.minigame.continue_()); await sleep(600);
    }
    await sleep(2500);
    for (let i = 0; i < 4; i++) { const cl = await page.evaluate(() => window.__test.minigame.close()); if (!cl || cl.ok === false) break; await sleep(800); }
    await sleep(1500);
  }
  const inv = await page.evaluate(() => (window.inventory?.items || []).map(i => i.scenarioData?.id || i.objectId));
  const obj = await page.evaluate(() => JSON.stringify(Object.values(window.objectivesManager?.taskIndex || {}).map(t => ({ id: t.taskId, status: t.status, count: t.currentCount, target: t.targetCount })))).catch(() => null);
  console.log(JSON.stringify({ removes, inv, obj: obj && obj.slice(0, 1500) }, null, 1));
} finally {
  await browser.close();
}
