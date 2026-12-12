// Live proof: pick up a droppable item, drop it, pick it up again at once, reload, and show the item is
// in the inventory and NOT on the floor. Also logs the update_room posts in order.
// PORT=<port> node tools/playtest/drop-repickup-proof.mjs <gameId> <itemId> (test_receptacle_drop, tr_item_b)
import { chromium } from 'playwright';
if (!process.env.PORT) { console.error('Usage: PORT=<port> node tools/playtest/drop-repickup-proof.mjs <gameId> <itemId>'); process.exit(2); }
const BASE = `http://127.0.0.1:${Number(process.env.PORT)}`;
const [id, item] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await page.route(u => /\/tts$/.test(new URL(u).pathname), r => r.abort());
  const posts = [];
  await page.route(u => /\/update_room$/.test(new URL(u).pathname), async (route) => {
    let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch {}
    if (b.actionType === 'add_object' || b.actionType === 'remove_object') posts.push(`${b.actionType}:${b.data?.id}`);
    return route.continue();
  });
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch {} });
  const load = async () => {
    await page.goto(`${BASE}/break_escape/games/${id}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
    await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
    await page.evaluate(() => window.__test.throttleFps(20));
    for (let i = 0; i < 4; i++) { const cl = await page.evaluate(() => window.__test.minigame.close()); if (!cl || cl.ok === false) break; await sleep(800); }
  };
  const inv = () => page.evaluate(() => (window.inventory?.items || []).map(i => i.scenarioData?.id));
  const floor = (x) => page.evaluate((x) => Object.values(window.rooms || {}).flatMap(r => Object.values(r.objects || {})).filter(o => o?.objectId === x && o.active !== false).length, x);
  await load();
  // test_receptacle_drop holds its items back until a beat sets this global; reveal it client-side
  if (process.env.REVEAL) await page.evaluate((g) => { window.globalVariables && (window.globalVariables[g] = true); window.eventDispatcher.emit(`global_variable_changed:${g}`, { name: g, value: true, oldValue: false }); }, process.env.REVEAL);
  await sleep(800);
  console.log('pickup', JSON.stringify(await page.evaluate((x) => window.__test.interact(x), item)).slice(0, 140));
  await sleep(2500);
  console.log('inv after pickup', JSON.stringify(await inv()), 'floor', await floor(item));
  console.log('drop', JSON.stringify(await page.evaluate((x) => window.__test.inventoryAct(x, 'Drop'), item)).slice(0, 140));
  // quick re-pickup: no waiting for the drop's server answers
  console.log('repickup', JSON.stringify(await page.evaluate((x) => window.__test.interact(x), item)).slice(0, 140));
  await sleep(3000);
  console.log('inv before reload', JSON.stringify(await inv()), 'floor', await floor(item));
  console.log('posts', JSON.stringify(posts));
  await load();
  console.log('RELOAD inv', JSON.stringify(await inv()), 'floor copies', await floor(item));
} finally {
  await browser.close();
}
