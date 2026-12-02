// Live proof: every carry_object POST to update_room is answered 422. Counts the requests and the
// NPC pick-ups over game time. MODE=old serves npc-needs.js from a git ref (REF) instead of the worktree.
//   PORT=3002 MODE=new|old REF=9b867cb52 node tools/playtest/carry-refusal-proof.mjs <gameId> [maxRealSeconds]
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
const PORT = Number(process.env.PORT), BASE = `http://127.0.0.1:${PORT}`;
const [id, maxReal = '420'] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
await page.route(u => /\/tts$/.test(new URL(u).pathname), r => r.abort());
let carries = [];
await page.route(u => /\/update_room$/.test(new URL(u).pathname), async (route) => {
  let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch {}
  if (body.actionType === 'carry_object') {
    carries.push({ ...body.data, clock: await page.evaluate(() => Math.round(window.npcNeedsSystem?.clockMs / 1000)).catch(() => null) });
    return route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Object cannot be carried' }) });
  }
  return route.continue();
});
if (process.env.MODE === 'old') {
  const old = execSync(`git show ${process.env.REF || '9b867cb52'}:public/break_escape/js/systems/npc-needs.js`, { maxBuffer: 1e8 }).toString();
  await page.route(u => /\/systems\/npc-needs\.js/.test(new URL(u).pathname), r => r.fulfill({ status: 200, contentType: 'application/javascript', body: old }));
}
await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch {} });
await page.goto(`${BASE}/break_escape/games/${id}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
for (let i = 0; i < 4; i++) { const cl = await page.evaluate(() => window.__test.minigame.close()); if (!cl || cl.ok === false) break; await sleep(800); }
// The kitchen sink (the mugs' target) loads with its room; enter it so Grace has somewhere to take them
console.log('enterRoom', JSON.stringify(await page.evaluate(() => window.__test.enterRoom('kitchen'))));
console.log('throttle', JSON.stringify(await page.evaluate(() => window.__test.throttleFps(20))));
console.log('engine', await page.evaluate(() => (window.npcNeedsSystem?.onCarryRefused ? 'has onCarryRefused' : 'no onCarryRefused')));
const t0 = Date.now(); let first = null;
while (Date.now() - t0 < Number(maxReal) * 1000) {
  await sleep(5000);
  const clock = await page.evaluate(() => Math.round(window.npcNeedsSystem.clockMs / 1000));
  if (carries.length && first === null) first = clock;
  if (first !== null && clock - first >= 60) break;
}
const clock = await page.evaluate(() => Math.round(window.npcNeedsSystem.clockMs / 1000));
const log = await page.evaluate(() => window.npcNeedsSystem.getLog().filter(e => /picked_up|carry_refused/.test(e.ev)).map(e => `${e.npc}:${e.ev}:${e.data?.item ?? ''}`));
console.log(JSON.stringify({ mode: process.env.MODE || 'new', firstCarryAtGameSecond: first, endGameSecond: clock, carryRequestsTotal: carries.length, requestsWithin60sOfFirst: carries.filter(c => first !== null && c.clock - first <= 60).length, carries, log }, null, 1));
await browser.close();
