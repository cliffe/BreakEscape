// Lodge spike S0d live proof (scenarios/test_resume_foyer). Keyless server on PORT (default 3123).
// Usage: node tools/playtest/lodge-s0d-proof.mjs <gameId>   (OUT=<dir> for screenshots)
// Make the game first: BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/swap-scenario-game.rb test_seating test_resume_foyer
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const PORT = Number(process.env.PORT || 3123), BASE = `http://127.0.0.1:${PORT}`;
const gameId = Number(process.argv[2]);
const OUT = process.env.OUT || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (id, ok, detail) => { results.push({ id, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); };
const consoleLog = [];

async function clearUi(page) {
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
async function open(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await page.addInitScript(() => { try { localStorage.setItem('tutorial_declined', 'true'); } catch { /* */ } });
  page.on('console', m => { const t = m.text(); consoleLog.push(t); });
  await page.goto(url || `${BASE}/break_escape/games/${gameId}?skip_resume=1`, { waitUntil: 'domcontentloaded' });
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
const serverRooms = () => {
  const o = server(); const m = o.match(/[Uu]nlocked[^\n]*\n?[^\n]*/); return { text: o, unlocked: (o.match(/unlockedRooms?[^\n]*/i) || [''])[0] };
};

// where is the player, in tiles of the room it stands in
const where = page => page.evaluate(() => {
  const s = window.__test.getState(); const r = s.player.room; const room = window.rooms?.[r];
  const T = 32;
  return { room: r, tx: room?.position ? +((s.player.x - room.position.x) / T).toFixed(2) : null, ty: room?.position ? +((s.player.y - room.position.y) / T).toFixed(2) : null, hp: s.player.hp, globals: s.globals };
});
// every NPC sprite the scene holds for an npc id: the registry sprite plus any sprite with the same texture
const menderProbe = page => page.evaluate(() => {
  const n = window.npcManager?.getNPC?.('test_rf_mender'); const sp = n?._sprite || n?.sprite;
  const scene = sp?.scene || window.game?.scene?.scenes?.[0];
  const key = sp?.texture?.key || n?.spriteSheet || 'female_security_guard_v2';
  const all = (scene?.children?.list || []).filter(o => o?.texture?.key === key && o !== window.player && o.active !== false);
  const vis = all.filter(o => o.visible !== false);
  const rooms = window.rooms || {};
  const inRoom = o => Object.keys(rooms).find(r => { const p = rooms[r]?.position, m = rooms[r]?.map; return p && m && o.x >= p.x && o.x <= p.x + m.widthInPixels && o.y >= p.y && o.y <= p.y + m.heightInPixels; }) || null;
  return { registered: !!n, hasSprite: !!sp, spriteRoom: sp ? inRoom(sp) : null, textureKey: key, total: all.length, visible: vis.length, positions: all.map(o => ({ x: Math.round(o.x), y: Math.round(o.y), vis: o.visible !== false, room: inRoom(o) })),
    builtRooms: Object.keys(rooms).filter(r => rooms[r]?.map) };
});
const registry = page => page.evaluate(() => ['test_rf_handler', 'test_rf_desk_line', 'test_rf_mender'].map(id => ({ id, reg: !!window.npcManager?.getNPC?.(id) })));
const shot = async (page, name) => { if (OUT) await page.screenshot({ path: `${OUT}/s0d-${name}.png` }).catch(() => {}); };
const phoneText = page => page.evaluate(() => { const s = window.__test.minigame?.getState?.(); return s ? { id: s.id || s.which, text: (s.text || '') } : null; }).catch(() => null);

async function openPhoneContact(page) {
  await page.evaluate(() => window.__test.openInventoryItem('phone'));
  await sleep(1200);
  return page.evaluate(() => { const s = window.__test.minigame.getState(); return { id: s.id, text: (s.text || '').slice(0, 800), controls: (s.controls || []).map(c => c.label || c.text).slice(0, 12) }; });
}

const browser = await chromium.launch();
try {
  // ---------- 1. fresh game: the phone NPCs register at boot and the handler rings ----------
  let page = await open(browser);
  // close the title screen only (a generic clearUi could decline the call), then watch for the ring
  for (let i = 0; i < 20; i++) {
    const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
    if (mg !== 'title-screen') break;
    await page.keyboard.press('Enter').catch(() => {}); await sleep(500);
  }
  const reg1 = await registry(page);
  check('1a start-room NPCs registered at boot (handler, desk line, mender)', reg1.every(r => r.reg), reg1);
  let ringing = false;
  const ANSWER = '.incoming-call-answer, .phone-incoming-call-answer';
  for (let i = 0; i < 60 && !ringing; i++) { ringing = await page.evaluate(sel => !!document.querySelector(sel), ANSWER); if (!ringing) await sleep(500); }
  const ringLog = consoleLog.some(t => /Timed conversation from test_rf_handler .*ring offer: ringing/.test(t));
  check('1b game_loaded timedConversation call rings on a fresh game (ring offer logged + answer button on screen)', ringLog && ringing, { ringLog, ringing });
  await shot(page, '1-ringing');
  const m1 = await menderProbe(page);
  check('1c fresh game: exactly one net-mender sprite, in the quay', m1.total === 1 && m1.spriteRoom === 'quay', m1);

  // answer the call and let the brief run
  await page.evaluate(sel => document.querySelector(sel)?.click(), ANSWER);
  await sleep(1500);
  for (let i = 0; i < 14; i++) {
    const g = await page.evaluate(() => window.__test.getState().globals?.test_briefed);
    if (g) break;
    await page.evaluate(() => window.__test.minigame?.continue?.()).catch(() => {});
    await sleep(700);
  }
  const briefed = await page.evaluate(() => window.__test.getState().globals?.test_briefed);
  check('1d answering the call runs the brief (test_briefed set)', briefed === true, { briefed });
  await clearUi(page);

  // ---------- 2. walk through the one-way door into the foyer ----------
  const enter = await page.evaluate(() => window.__test.enterRoom('foyer', { timeoutMs: 40000 }));
  await clearUi(page);
  await sleep(1500);
  let w = await where(page);
  check('2a walked into the foyer; the room_entered trigger set test_inside', w.room === 'foyer' && w.globals?.test_inside === true, { enter: enter?.ok, w });
  await shot(page, '2-foyer-first-entry');
  let sv = server();
  const unlockedLine = (sv.match(/.*[Uu]nlocked.*/g) || []).join(' | ');
  check('2b server: foyer is unlocked after the walk-in', /foyer/.test(unlockedLine), unlockedLine);
  // the door is shut behind: try to go back out
  const back = await page.evaluate(() => window.__test.enterRoom('quay', { timeoutMs: 8000 })).catch(e => ({ ok: false, err: String(e) }));
  w = await where(page);
  check('2c one-way door: cannot walk back out to the quay', w.room === 'foyer', { back: back?.ok, w });

  // ---------- 3. reload in the foyer ----------
  consoleLog.length = 0;
  await reload(page);
  await clearUi(page);
  await sleep(2500);
  w = await where(page);
  check('3a reload resumes in the foyer at the resumeSpawn point (2.0, 6.0)', w.room === 'foyer' && Math.abs(w.tx - 2) < 0.8 && Math.abs(w.ty - 6) < 0.8, w);
  await shot(page, '3-after-reload');
  const refused = consoleLog.filter(t => /refused/.test(t));
  check('3b the foyer was served on resume (no refused-room fallback)', refused.length === 0 && w.room === 'foyer', { refused });
  const reg3 = await registry(page);
  check('3c start-room NPC definitions register on resume (quay not built)', reg3.every(r => r.reg), reg3);
  const m3 = await menderProbe(page);
  check('3d net-mender: no duplicate and no sprite in the foyer after resume', m3.visible <= 1 && !m3.positions.some(p => p.room === 'foyer'), m3);
  // handler thread
  const ph = await openPhoneContact(page);
  const listOk = /Handler/.test(ph.text) && !/Missed call/.test(ph.text);
  await page.evaluate(() => window.__test.minigame.clickControl(2));
  await sleep(1500);
  const ph2 = await page.evaluate(() => { const s = window.__test.minigame.getState(); return { text: (s.text || '').slice(0, 900), controls: (s.controls || []).map(c => c.label || c.text).slice(0, 12) }; });
  check('3e handler thread restored after resume: contact listed with the answered call recorded (not a missed call), thread opens', listOk && /Handler/.test(ph2.text), { list: ph.text.slice(0, 200), thread: ph2 });
  const rep = await page.evaluate(() => window.__test.minigame.clickText('Anything to report?')).catch(e => ({ ok: false, err: String(e) }));
  await sleep(2500);
  const ph3 = await page.evaluate(() => (window.__test.minigame.getState().text || '').slice(-400));
  check('3e2 handler thread answers after resume (Anything to report? -> Nothing yet)', /Nothing yet/.test(ph3), { rep: rep?.ok, tail: ph3 });
  await shot(page, '3-handler-thread');
  await clearUi(page);
  // desk line: the foyer phone object
  const dl = await page.evaluate(() => window.__test.interact('lodge_phone', { timeoutMs: 20000 })).catch(e => ({ ok: false, err: String(e) }));
  await sleep(1500);
  const ds = await page.evaluate(() => { const s = window.__test.minigame?.getState?.(); return s ? { id: s.id, text: (s.text || '').slice(0, 600), controls: (s.controls || []).map(c => c.label || c.text) } : null; });
  check('3f foyer phone opens and shows the desk line contact', !!ds && /desk|Siobhan/i.test(JSON.stringify(ds)), { dl: dl?.ok, ds });
  await shot(page, '3-desk-phone');
  // try to dial
  await page.evaluate(() => window.__test.minigame.clickControl(2));
  await sleep(1500);
  await shot(page, '3-desk-thread');
  const dialed = await page.evaluate(() => { const b = document.querySelector('.call-button'); if (b) { b.click(); return b.textContent.trim(); } return null; });
  let connected = false;
  for (let i = 0; i < 30 && !connected; i++) { await sleep(1000); connected = await page.evaluate(() => /Saltgate lodge desk/i.test(document.body.innerText)); }
  const ds2 = await page.evaluate(() => { const s = window.__test.minigame?.getState?.(); return s ? { id: s.id, text: (s.text || '').slice(-500) } : null; });
  check('3g desk line answers the dialled call (desk_call text shown)', /Saltgate lodge desk/i.test(JSON.stringify(ds2)) || /Saltgate lodge desk/i.test(await page.evaluate(() => document.body.innerText)), { dialed, ds2 });
  await shot(page, '3-desk-call');
  await clearUi(page);

  // ---------- 4. KO in the foyer respawns at the foyer ----------
  async function koAndRespawn() {
    await page.evaluate(() => window.playerHealth.damage(500, 'test'));
    await page.waitForSelector('#game-over-respawn-btn', { state: 'visible', timeout: 20000 });
    await sleep(500);
    await page.evaluate(() => window.stateSync?.sync?.()).catch(() => {});
    await page.click('#game-over-respawn-btn');
    await page.waitForFunction(() => !window.__test || !window.__test.isReady?.() || true, null, { timeout: 2000 }).catch(() => {});
    await sleep(2500);
    await ready(page);
    await clearUi(page);
    await sleep(1500);
    return where(page);
  }
  consoleLog.length = 0;
  // move the player off the checkpoint first so the respawn point is a real move
  await page.evaluate(() => window.__test.moveTo(window.player.x + 90, window.player.y - 40)).catch(() => {});
  await sleep(1500);
  const pre = await where(page);
  const ko1 = await koAndRespawn();
  check('4a KO in the foyer respawns in the foyer at its checkpoint (2.0, 6.0), full HP', ko1.room === 'foyer' && Math.abs(ko1.tx - 2) < 0.8 && Math.abs(ko1.ty - 6) < 0.8 && ko1.hp === 100, { pre: { tx: pre.tx, ty: pre.ty }, ko1: { room: ko1.room, tx: ko1.tx, ty: ko1.ty, hp: ko1.hp } });
  await shot(page, '4-respawn-foyer');
  const m4 = await menderProbe(page);
  check('4a2 net-mender still single after the respawn reload', m4.visible <= 1 && !m4.positions.some(p => p.room === 'foyer'), m4);

  // ---------- 5. go below; KO respawns at the second checkpoint; reload resumes there ----------
  const e2 = await page.evaluate(() => window.__test.enterRoom('vestry', { timeoutMs: 40000 }));
  await clearUi(page);
  await sleep(1500);
  w = await where(page);
  check('5a walked on to the vestry; test_gone_below set', w.room === 'vestry' && w.globals?.test_gone_below === true, { e2: e2?.ok, w: { room: w.room, g: w.globals?.test_gone_below } });
  await page.evaluate(() => window.__test.moveTo(window.player.x + 60, window.player.y + 30)).catch(() => {});
  await sleep(1200);
  const ko2 = await koAndRespawn();
  check('5b KO after the second global respawns in the vestry at (4.0, 4.0) (last matching entry wins)', ko2.room === 'vestry' && Math.abs(ko2.tx - 4) < 0.8 && Math.abs(ko2.ty - 4) < 0.8, { room: ko2.room, tx: ko2.tx, ty: ko2.ty });
  await shot(page, '5-respawn-vestry');
  const reg5 = await registry(page);
  check('5c phone NPCs still registered after the vestry respawn', reg5.every(r => r.reg), reg5);
  await reload(page); await clearUi(page); await sleep(2000);
  w = await where(page);
  check('5d plain reload (no KO) resumes in the vestry too (list form of resumeSpawn)', w.room === 'vestry' && Math.abs(w.tx - 4) < 0.8 && Math.abs(w.ty - 4) < 0.8, { room: w.room, tx: w.tx, ty: w.ty });
  const m5 = await menderProbe(page);
  check('5e net-mender single, none in the vestry', m5.visible <= 1 && !m5.positions.some(p => p.room === 'vestry' || p.room === 'foyer'), m5);
  sv = server();
  console.log((sv.match(/.*[Uu]nlocked.*/g) || []).join('\n'));
  fs.writeFileSync(`${OUT || '/tmp'}/s0d-results-${gameId}.json`, JSON.stringify({ gameId, results, server: sv.slice(0, 4000) }, null, 1));
} catch (e) {
  console.log('ERROR', e && e.stack || e);
  check('harness', false, String(e));
} finally {
  await browser.close();
}
const bad = results.filter(r => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} passed`);
process.exit(bad.length ? 1 : 0);
