// Craig position log: node ca16-craig-pos.mjs <gid> <port> <outDir>  (prefix = helper from ca16-full-x-proof.mjs lines 5-62)
import fs from 'node:fs';
import { sleep } from './_pl.mjs';
import { chromium } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules/playwright/index.mjs';

const [twinGid, port, out] = process.argv.slice(2);
const res = { steps: [], errs: [], dumps: {} };
const step = (name, pass, ev = {}) => {
  res.steps.push({ name, pass, ...ev });
  console.log(name, pass === null ? 'INFO' : pass ? 'PASS' : 'FAIL', JSON.stringify(ev).slice(0, 700));
};
const scrub = s => (typeof s === 'string' ? s : JSON.stringify(s) ?? String(s)).slice(0, 500);

let L = null;
let curGid = null;
const EXEC = '/home/cliffe/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
// Own boot (the shared launcher gives up after 90 s and never presses a key). The title screen waits for
// Space and the game takes about 100 s to reach ready on this server, so wait up to ~6 min and press Space
// every 12 s until the scene is ready. Then the same dismissals as the shared launcher, 20 fps throttle.
const boot = async gid => {
  curGid = gid;
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: EXEC });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => res.errs.push(String(e).slice(0, 300)));
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${port}/break_escape/games/${gid}?skip_resume=1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  const t0 = Date.now();
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(3000);
    if (i % 4 === 3) await page.keyboard.press('Space').catch(() => {});
    ready = await page.evaluate(() => !!(window.gameScenario && window.rooms && window.__test && window.player?.body)).catch(() => false);
  }
  if (!ready) throw new Error(`game ${gid} not ready after ${Math.round((Date.now() - t0) / 1000)} s`);
  res.steps.push({ name: `boot-ready-${gid}`, pass: true, secs: Math.round((Date.now() - t0) / 1000) });
  await sleep(2500);
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => window.__test.getState?.() ?? null).catch(() => null);
    await page.evaluate(() => { try { window.phoneRinger?.close?.(); } catch (_) {} });
    if (st?.blockingUi) { await page.evaluate(b => window.__test.dismissBlockingUi(/tutorial/i.test((b.classes || '') + b.text) ? 'figure it out' : null), st.blockingUi).catch(() => {}); await sleep(700); continue; }
    if (st?.activeMinigame) { await page.evaluate(() => window.__test.minigame.close()).catch(() => {}); await sleep(700); continue; }
    break;
  }
  await page.evaluate(() => { const o = document.getElementById('game-menu-overlay'); if (o?.classList.contains('visible')) o.querySelector('button')?.click(); });
  await sleep(500);
  await page.evaluate(f => window.__test.throttleFps(f), 20);
  L = { browser, page, out, shot: async n => { const f = `${out}/${n}.png`; await page.screenshot({ path: f }); return f; } };
};
const shot = n => L.shot(n).catch(() => null);
const bodyHas = s => L.page.evaluate(t => document.body.innerText.includes(t), s).catch(() => false);
const bodyText = () => L.page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')).catch(() => '');
const which = () => L.page.evaluate(() => window.__test.minigame.which?.() ?? null).catch(() => null);
const wid = async () => { const w = await which(); return w && typeof w === 'object' ? w.id : (w ?? null); };
const tstate = () => L.page.evaluate(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null).catch(() => null);
const globalsSnap = () => L.page.evaluate(() => JSON.parse(JSON.stringify(window.gameState?.globalVariables ?? {}))).catch(() => ({}));
const dialogue = () => L.page.evaluate(() => window.__test.getState?.()?.dialogue ?? null).catch(() => null);
const clickText = t => L.page.evaluate(x => window.__test.minigame.clickText(x), t).catch(e => ({ ok: false, error: String(e).slice(0, 200) }));
const sleepMs = ms => sleep(ms);
await boot(twinGid);
await L.page.evaluate(() => window.__test.enterRoom('open_plan')).catch(() => {});
const log = [];
const t0 = Date.now();
for (let i = 0; i < 24; i++) {
  const r = await L.page.evaluate(() => { const c = window.__test.roomContents('open_plan'); const n = (c.npcs || []).find(x => /craig/i.test(x.id || x.name || '')); return n ?? (c.npcs || []).map(x => x.id); }).catch(e => String(e));
  log.push({ t: Math.round((Date.now() - t0) / 1000), r });
  console.log(JSON.stringify(log[log.length - 1]));
  if (i === 2) { await L.page.evaluate(() => { const r = window.rooms.open_plan; const c = window.player.scene.cameras.main; c.stopFollow(); c.setZoom(1); c.centerOn(r.position.x + 320, r.position.y + 160); }).catch(() => {}); await sleep(800); await shot('craig_t3'); }
  await sleep(1000);
}
await shot('craig_t24');
await L.page.evaluate(() => { const r = window.rooms.open_plan; const c = window.player.scene.cameras.main; c.stopFollow(); c.setZoom(2); c.centerOn(r.position.x + 300, r.position.y + 250); });
await sleep(800); await shot('craig_zoom');
const dump = await L.page.evaluate(() => { const n = window.npcManager.npcs.get('craig_pickering'); const b = n?.behavior || n?._behavior; const objs = Object.values(window.rooms.open_plan.objects || {}).filter(o => /chair|seat/i.test((o.objectId||'') + (o.scenarioData?.type||'') + (o.texture?.key||''))).map(o => [o.objectId, o.scenarioData?.type, o.x, o.y]); return { seat: !!b?._seat, seatKeys: b?._seat ? Object.keys(b._seat) : null, chairs: objs.slice(0, 10), sx: n?.sprite?.x, sy: n?.sprite?.y }; }).catch(e => String(e));
console.log('DUMP', JSON.stringify(dump));
await L.browser.close();
