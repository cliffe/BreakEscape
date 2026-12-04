// Lodge redress T0 sea-route live proof: terrace -> sea steps -> culvert -> undercroft (the re-routed way in from the water, review finding S1).
// Keyless server on PORT (default 3126), headless Chromium through the window.__test bridge. Usage: node tools/playtest/lodge-t0-sea-proof.mjs <gameId>   (OUT=<dir> for screenshots)
// Make the game first (every room unlocked, starting on the terrace, so the walk itself is what is tested; the RFID and Finish unlock_door rows are covered statically):
//   BREAK_ESCAPE_STANDALONE=true PLAYTEST_PORT=3126 bin/rails runner tools/playtest/swap-scenario-game.rb test_seating eh_lodge --start-room lodge_terrace --unlock-all
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const PORT = Number(process.env.PORT || 3126), BASE = `http://127.0.0.1:${PORT}`;
const gameId = Number(process.argv[2]);
const OUT = process.env.OUT || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (id, ok, detail) => { results.push({ id, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); };
const consoleLog = [];
const pageErrors = [];
const T_START = Date.now();

async function clearUi(page, keepCall = false) {
  let clean = 0;
  for (let i = 0; i < 30 && clean < 2; i++) {
    const st = await page.evaluate(() => { const s = window.__test.getState(); return { mg: s.activeMinigame?.id || null, blk: !!(s.blockingUi || s.player?.blocking) }; }).catch(() => ({ mg: 'x', blk: false }));
    if (!st.mg && !st.blk) { clean++; await sleep(300); continue; }
    clean = 0;
    if (st.mg === 'title-screen') await page.keyboard.press('Enter').catch(() => {});
    else if (st.mg) await page.evaluate(() => window.__test.minigame.close()).catch(() => {});
    else {
      let d = await page.evaluate(() => window.__test.dismissBlockingUi('Resume')).catch(() => null);
      if (!d || d.ok === false) d = await page.evaluate(() => window.__test.dismissBlockingUi()).catch(() => null);
    }
    await sleep(600);
  }
}
async function ready(page) {
  await page.waitForFunction(() => !!window.__test, null, { timeout: 180000 });
  await page.evaluate(() => window.__test.waitUntilReady({ timeoutMs: 90000 }));
  await page.evaluate(() => { window.game?.physics?.world?.setFPS?.(20); });
}
async function open(browser, vp) {
  const page = await browser.newPage({ viewport: vp || { width: 1366, height: 768 } });
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch { /* */ } });
  page.on('console', m => { consoleLog.push(m.text()); });
  page.on('pageerror', e => { pageErrors.push(String(e)); });
  await page.goto(`${BASE}/break_escape/games/${gameId}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
  await ready(page);
  return page;
}
async function reload(page) {
  await page.evaluate(() => window.stateSync?.sync?.()).catch(() => {});
  await sleep(800);
  await page.goto('about:blank', { waitUntil: 'domcontentloaded' });
  await sleep(600);
  await page.goto(`${BASE}/break_escape/games/${gameId}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
  await ready(page);
}
const server = () => execSync(`BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb ${gameId} 2>&1`, { encoding: 'utf8', timeout: 120000 });
const where = async page => { for (let i = 0; i < 20; i++) { if (await page.evaluate(() => !!window.__test?.getState?.()?.player?.room).catch(() => false)) break; await sleep(500); } return whereNow(page); };
const whereNow = page => page.evaluate(() => {
  const s = window.__test.getState(); const r = s.player.room; const room = window.rooms?.[r];
  const T = 32;
  return { room: r, tx: room?.position ? +((s.player.x - room.position.x) / T).toFixed(2) : null, ty: room?.position ? +((s.player.y - room.position.y) / T).toFixed(2) : null, hp: s.player.hp, g: s.globals };
});
const G = (page, ...keys) => page.evaluate(ks => Object.fromEntries(ks.map(k => [k, window.gameState.globalVariables[k]])), keys);
const registry = page => page.evaluate(() => ['ded_l_handler', 'ded_l_secretary_line', 'ded_l_netmender'].map(id => ({ id, reg: !!window.npcManager?.getNPC?.(id) })));
const shot = async (page, name) => { if (OUT) await page.screenshot({ path: `${OUT}/t0-${name}.png` }).catch(() => {}); };
async function openPhoneContact(page) {
  await page.evaluate(() => window.__test.openInventoryItem('phone'));
  await sleep(1200);
  return page.evaluate(() => { const s = window.__test.minigame.getState(); return { id: s.id, text: (s.text || '').slice(0, 800), controls: (s.controls || []).map(c => c.label || c.text).slice(0, 12) }; });
}

const browser = await chromium.launch();
try {
  const page = await open(browser);
  for (let i = 0; i < 20; i++) {
    const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
    if (mg !== 'title-screen') break;
    await page.keyboard.press('Enter').catch(() => {}); await sleep(500);
  }
  await clearUi(page);
  await sleep(1500);
  let w = await where(page);
  check('S1a the game starts on the terrace', w.room === 'lodge_terrace', { room: w.room, tx: w.tx, ty: w.ty });
  await page.evaluate(() => {
    window.__hints = [];
    new MutationObserver(() => { const t = document.body.innerText; for (const k of ['steps are wet', 'behind them', 'has not seen you']) if (t.includes(k) && !window.__hints.includes(k)) window.__hints.push(k); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const e1 = await page.evaluate(() => window.__test.enterRoom('lodge_sea_steps', { timeoutMs: 40000 }));
  await clearUi(page); await sleep(1000);
  w = await where(page);
  const g1 = await G(page, 'eh_by_sea');
  check('S1b the terrace east door leads to the sea steps and sets eh_by_sea', w.room === 'lodge_sea_steps' && g1.eh_by_sea === true, { e1: e1?.ok, room: w.room, tx: w.tx, ty: w.ty, g1 });
  await shot(page, 'sea-1-steps');
  const e2 = await page.evaluate(() => window.__test.enterRoom('lodge_culvert', { timeoutMs: 40000 }));
  await clearUi(page); await sleep(1000);
  w = await where(page);
  check('S1c the sea steps north door leads to the culvert', w.room === 'lodge_culvert', { e2: e2?.ok, room: w.room, tx: w.tx, ty: w.ty });
  await shot(page, 'sea-2-culvert');
  await page.evaluate(() => { window.gameState.globalVariables.deduction_solved = true; });
  const e3 = await page.evaluate(() => window.__test.enterRoom('lodge_undercroft', { timeoutMs: 40000 }));
  await sleep(1500);
  w = await where(page);
  const g3 = await G(page, 'eh_by_sea', 'deduction_solved');
  check('S1d the culvert west door leads to the undercroft, arriving at the east door (about (19, 2.5)) with eh_by_sea still true', w.room === 'lodge_undercroft' && w.tx >= 17.5 && Math.abs(w.ty - 2.5) <= 1.6 && g3.eh_by_sea === true, { e3: e3?.ok, room: w.room, tx: w.tx, ty: w.ty, g3 });
  await shot(page, 'sea-3-undercroft');
  const hints = await page.evaluate(() => window.__hints);
  check('S1e the sea-steps hint and the "behind the circle" hint both fire', hints.includes('steps are wet') && (hints.includes('behind them') || hints.includes('has not seen you')), { hints, g3 });
  console.log('INFO page errors:', JSON.stringify(pageErrors.slice(0, 5)));
  fs.writeFileSync(`${OUT || '/tmp'}/t0-sea-results-${gameId}.json`, JSON.stringify({ gameId, results }, null, 1));
} catch (e) {
  console.log('ERROR', e && e.stack || e);
  check('harness', false, String(e));
} finally {
  await browser.close();
}
const bad = results.filter(r => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} passed`);
process.exit(bad.length ? 1 : 0);
