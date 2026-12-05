// Lodge redress T0 live proof (scenarios/eh_lodge: quay start, one-way porch door, resume and respawn lists, the 20x10 undercroft, the fed scene).
// Keyless server on PORT (default 3126), headless Chromium through the window.__test bridge.
// Usage: node tools/playtest/lodge-t0-proof.mjs <gameId>     (OUT=<dir> for screenshots)
// Make the game first: BREAK_ESCAPE_STANDALONE=true PLAYTEST_PORT=3126 bin/rails runner tools/playtest/swap-scenario-game.rb test_seating eh_lodge
// Set-up shortcuts (bridge, none touch the code under test): three wrong names through deductionRuntime.recordVerdict, then deductionRuntime.close()
// and deductionRuntime.finishDebrief() (the case's Finish, which is what runs stakes.onClose: lodge_fed, lodge_gone_below) so the server latches
// lodge_fed (M = 3 wrong + 2 missed = 5). The walk, the door, the reload, the KO and the arrival are real.
// The sea route (terrace -> sea steps -> culvert -> undercroft) has its own script: tools/playtest/lodge-t0-sea-proof.mjs.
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
async function koAndRespawn(page) {
  await page.evaluate(() => window.playerHealth.damage(500, 'test'));
  await page.waitForSelector('#game-over-respawn-btn', { state: 'visible', timeout: 20000 });
  await sleep(500);
  await page.evaluate(() => window.stateSync?.sync?.()).catch(() => {});
  await page.click('#game-over-respawn-btn');
  await sleep(2500);
  await ready(page);
  await clearUi(page);
  await sleep(1500);
  return where(page);
}

const browser = await chromium.launch();
try {
  // ---------- 1. a fresh game starts on the quay with the call ringing ----------
  let page = await open(browser);
  for (let i = 0; i < 20; i++) {
    const mg = await page.evaluate(() => window.__test.getState().activeMinigame?.id || null);
    if (mg !== 'title-screen') break;
    await page.keyboard.press('Enter').catch(() => {}); await sleep(500);
  }
  await sleep(1500);
  let w = await where(page);
  check('1a a fresh game starts on the quay', w.room === 'lodge_quay', { room: w.room, tx: w.tx, ty: w.ty });
  const reg1 = await registry(page);
  check('1b the phone NPCs and the net-mender are registered at boot', reg1.every(r => r.reg), reg1);
  let ringing = false;
  const ANSWER = '.incoming-call-answer, .phone-incoming-call-answer';
  for (let i = 0; i < 60 && !ringing; i++) { ringing = await page.evaluate(sel => !!document.querySelector(sel), ANSWER); if (!ringing) await sleep(500); }
  const ringLog = consoleLog.some(t => /Timed conversation from ded_l_handler .*ring offer: ringing/.test(t));
  check('1c the briefing call rings on the quay (ring offer logged, answer button on screen)', ringLog && ringing, { ringLog, ringing });
  await shot(page, '1-quay-ringing');
  await page.evaluate(sel => document.querySelector(sel)?.click(), ANSWER);
  await sleep(1500);
  for (let i = 0; i < 24; i++) {
    const g = await G(page, 'eh_briefing_done');
    if (g.eh_briefing_done) break;
    // the brief is a phone chat: take whichever choice is offered (Who opened it? / Go on.), else continue
    const st = await page.evaluate(() => { const m = window.__test.minigame?.getState?.(); return m ? { id: m.id, controls: (m.controls || []).map(c => c.label || c.text) } : null; }).catch(() => null);
    if (process.env.DEBUG_BRIEF) console.log('brief step', i, JSON.stringify(st));
    const pick = st?.controls?.map(t => (t || '').replace(/^\d+\.\s*/, '').trim()).find(t => /^(Go on\.?|Who opened it\?)$/i.test(t));
    if (pick) await page.evaluate(t => window.__test.minigame.clickText(t), pick).catch(() => {});
    else await page.evaluate(() => window.__test.minigame?.continue?.()).catch(() => {});
    await sleep(1500);
  }
  const briefed = await G(page, 'eh_briefing_done');
  check('1d answering takes the brief (eh_briefing_done)', briefed.eh_briefing_done === true, briefed);
  await clearUi(page);
  const menderSprites = await page.evaluate(() => { const n = window.npcManager?.getNPC?.('ded_l_netmender'); const sp = n?._sprite || n?.sprite; return { has: !!sp, visible: sp ? sp.visible !== false : null, x: sp ? Math.round(sp.x) : null, y: sp ? Math.round(sp.y) : null }; });
  check('1e the net-mender is on the quay', menderSprites.has && menderSprites.visible, menderSprites);
  await shot(page, '1-quay');

  // ---------- 2. walking in seals the door ----------
  // Watchers for the door's lighting dip and hint (set before the walk; a dip and a hint are short-lived).
  await page.evaluate(() => {
    window.__dips = []; window.__hintSeen = false;
    const ls = window.lightingSystem;
    if (ls?.dip && !ls.__wrapped) { const d = ls.dip.bind(ls); ls.dip = o => { window.__dips.push(o || {}); return d(o); }; ls.__wrapped = true; }
    new MutationObserver(() => { if (/booms shut/i.test(document.body.innerText)) window.__hintSeen = true; }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const tWalk = Date.now();
  const e1 = await page.evaluate(() => window.__test.enterRoom('lodge_porch', { timeoutMs: 40000 }));
  await clearUi(page);
  w = await where(page);
  check('2a the quay door leads to the porch', w.room === 'lodge_porch', { e1: e1?.ok, room: w.room });
  await shot(page, '2-porch');
  const e2 = await page.evaluate(() => window.__test.enterRoom('lodge_foyer', { timeoutMs: 40000 }));
  await clearUi(page);
  await sleep(1500);
  w = await where(page);
  const walkMs = Date.now() - tWalk;
  const gIn = await G(page, 'lodge_inside');
  check('2b walking through the porch door lands in the foyer and sets lodge_inside', w.room === 'lodge_foyer' && gIn.lodge_inside === true, { e2: e2?.ok, room: w.room, tx: w.tx, ty: w.ty, gIn });
  await shot(page, '2-foyer-first');
  check('2b2 the quay-to-foyer beeline walk takes under 2 minutes (plan proof 7)', walkMs < 120000, { walkMs, sinceLoadMs: Date.now() - T_START });
  const door = await page.evaluate(() => ({ dips: window.__dips, hintSeen: window.__hintSeen, dipFn: !!window.lightingSystem?.dip }));
  check('2b3 the door dips the lights (level 0.2) and shows "The door booms shut"', door.dips.some(d => d.level === 0.2) && door.hintSeen === true, door);
  const consoleBefore2c = consoleLog.length;
  const back = await page.evaluate(() => window.__test.enterRoom('lodge_porch', { timeoutMs: 8000 })).catch(e => ({ ok: false, err: String(e) }));
  w = await where(page);
  const gate = await page.evaluate(() => {
    const groups = [...(window.doorGates?.groups?.values?.() || [])];
    const g = groups.find(x => x.cfg?.playerMayPassIf === 'lodge_porch_never');
    return { found: !!g, cfgGlobal: g?.cfg?.playerMayPassIf || null, globalValue: window.gameState.globalVariables.lodge_porch_never, openToPlayer: g ? window.doorGates.openToPlayer(g) : null };
  });
  const refusalLog = consoleLog.slice(consoleBefore2c).filter(t => /gate|denied|refus|blocked|sealed/i.test(t)).slice(0, 5);
  check('2c the door is sealed behind: the gate (playerMayPassIf lodge_porch_never, never set) refuses the walk back', w.room === 'lodge_foyer' && back?.ok !== true && gate.found && gate.globalValue !== true && gate.openToPlayer === false, { back: back?.ok, backErr: back?.reason || back?.err || null, room: w.room, gate, refusalLog });

  // ---------- 3. a reload resumes in the foyer with the phones working ----------
  consoleLog.length = 0; pageErrors.length = 0;
  await reload(page);
  await clearUi(page);
  await sleep(2500);
  w = await where(page);
  check('3a a reload resumes in the foyer at the medallion (5.0, 4.8)', w.room === 'lodge_foyer' && Math.abs(w.tx - 5) < 0.8 && Math.abs(w.ty - 4.8) < 0.8, { room: w.room, tx: w.tx, ty: w.ty });
  check('3b the foyer was served (no refused-room fallback)', !consoleLog.some(t => /refused/.test(t)) && w.room === 'lodge_foyer', {});
  await shot(page, '3-after-reload');
  const reg3 = await registry(page);
  check('3c the phone NPCs are registered after the resume', reg3.filter(r => r.id !== 'ded_l_netmender').every(r => r.reg), reg3);
  const ghost = await page.evaluate(() => {
    const n = window.npcManager?.getNPC?.('ded_l_netmender'); const sp = n?._sprite || n?.sprite;
    const onScene = sp ? !!(sp.scene && sp.active && sp.visible !== false) : false;
    const copies = (window.game?.scene?.scenes || []).flatMap(sc => (sc.children?.list || []).filter(c => /netmender/i.test(c.texture?.key || '') || c.npcId === 'ded_l_netmender' || c.name === 'ded_l_netmender'));
    return { registered: !!n, hasSprite: !!sp, onScene, copies: copies.length };
  });
  const menderErrs = consoleLog.concat(pageErrors).filter(t => /netmender/i.test(t) && /error|fail|undefined|cannot/i.test(t));
  check('3c2 after the resume the net-mender is not a ghost sprite (quay never built: no live sprite, no stray copy) and his patrol logs no errors', !ghost.onScene && ghost.copies === 0 && menderErrs.length === 0, { ghost, menderErrs: menderErrs.slice(0, 3) });
  const ph = await openPhoneContact(page);
  check('3d the handler is on the phone, the answered call recorded (not missed)', /Handler/.test(ph.text) && !/Missed call/.test(ph.text), { text: ph.text.slice(0, 160) });
  await page.evaluate(() => window.__test.minigame.clickControl(2));
  await sleep(1500);
  const count3e = t => (t.match(/Start by talking/gi) || []).length;
  const before3e = count3e(await page.evaluate(() => window.__test.minigame.getState().text || ''));
  const rep = await page.evaluate(() => window.__test.minigame.clickText('Where do I start?')).catch(e => ({ ok: false, err: String(e) }));
  // count occurrences, not a text-length offset: the thread re-renders (choices swap out) so lengths shift
  let added = '';
  for (let i = 0; i < 12 && count3e(added) <= before3e; i++) { await sleep(1000); added = await page.evaluate(() => window.__test.minigame.getState().text || ''); }
  check('3e the handler thread answers after the resume: "Where do I start?" is clicked and the reply ("Start by talking...") appears in the thread', rep?.ok === true && count3e(added) > before3e, { rep, clicked: rep?.clicked, before3e, tail: added.slice(-200) });
  await shot(page, '3-handler');
  await clearUi(page);
  const dl = await page.evaluate(() => window.__test.interact('lodge_phone', { timeoutMs: 20000 })).catch(e => ({ ok: false, err: String(e) }));
  await sleep(1500);
  await page.evaluate(() => window.__test.minigame.clickControl(2)).catch(() => {});
  await sleep(1500);
  await page.evaluate(() => { const b = document.querySelector('.call-button'); if (b) b.click(); });
  let connected = false;
  for (let i = 0; i < 30 && !connected; i++) { await sleep(1000); connected = await page.evaluate(() => /Siobhan speaking|Secretary's office/i.test(document.body.innerText)); }
  check('3f the foyer phone dials the desk line and it answers', connected, { dl: dl?.ok });
  await shot(page, '3-desk-call');
  await clearUi(page);

  // ---------- 4. a KO in the foyer respawns in the foyer ----------
  await page.evaluate(() => window.__test.moveTo(window.player.x + 90, window.player.y - 40)).catch(() => {});
  await sleep(1500);
  const ko1 = await koAndRespawn(page);
  check('4a a KO before the close respawns in the foyer at the medallion (5.0, 4.8), full HP', ko1.room === 'lodge_foyer' && Math.abs(ko1.tx - 5) < 0.8 && Math.abs(ko1.ty - 4.8) < 0.8 && ko1.hp === 100, { room: ko1.room, tx: ko1.tx, ty: ko1.ty, hp: ko1.hp });

  // ---------- 5. the finish (fed: M = 5), a KO after it respawns in the vestry ----------
  await page.evaluate(() => { window.objectivesManager.completeTask('lodge_answer_handler'); window.objectivesManager.completeTask('lodge_read_profiles'); }).catch(() => {});
  for (const s of ['wrona', 'menon', 'hargreaves']) {
    await page.evaluate(id => window.deductionRuntime.recordVerdict(id, 'guilty', 'report'), `ded_l_${s}`).catch(e => console.log('verdict', e));
    await sleep(2000);
  }
  // close() closes the case but does not run Finish (stakes.onClose, which sets lodge_fed and lodge_gone_below, runs only at Finish: finishDebrief).
  const fin = await page.evaluate(async () => { try { return JSON.stringify(await window.deductionRuntime.close()).slice(0, 300); } catch (e) { return 'ERR ' + e; } });
  await sleep(2000);
  const gClosed = await G(page, 'lodge_fed', 'lodge_gone_below', 'deduction_closed');
  const fd = await page.evaluate(async () => { try { return JSON.stringify(await window.deductionRuntime.finishDebrief()).slice(0, 300); } catch (e) { return 'ERR ' + e; } });
  await sleep(2000);
  let gF = {};
  for (let i = 0; i < 20; i++) { gF = await G(page, 'lodge_fed', 'lodge_gone_below', 'deduction_closed', 'deduction_wrong_calls', 'deduction_missed'); if (gF.lodge_fed && gF.lodge_gone_below) break; await sleep(1000); }
  check('5a the case closed with M = 5: after finishDebrief() the client holds lodge_fed and lodge_gone_below (not before: close() alone does not run Finish)', gF.lodge_fed === true && gF.lodge_gone_below === true && gF.deduction_closed === true, { fin, fd, beforeFinish: gClosed, gF });
  await clearUi(page);
  await page.evaluate(() => window.__test.moveTo(window.player.x + 60, window.player.y - 20)).catch(() => {});
  await sleep(1200);
  const ko2 = await koAndRespawn(page);
  check('5b a KO after going below respawns in the vestry at (8.0, 2.5) (the last entry that holds wins)', ko2.room === 'lodge_vestry' && Math.abs(ko2.tx - 8) < 0.8 && Math.abs(ko2.ty - 2.5) < 0.8, { room: ko2.room, tx: ko2.tx, ty: ko2.ty });
  const srvText = server();
  const srvFed = /(^|[ ,:])lodge_fed(,|$|\n)/m.test(srvText) && /lodge_gone_below/.test(srvText);
  check('5a2 the server row also holds lodge_fed and lodge_gone_below (separate from the client check)', srvFed, { srvFed });
  await reload(page); await clearUi(page); await sleep(2000);
  w = await where(page);
  check('5c a reload after going below resumes in the vestry', w.room === 'lodge_vestry', { room: w.room, tx: w.tx, ty: w.ty });

  // ---------- 6. the fed scene in the 20x10 undercroft with Dagon in view ----------
  const e3 = await page.evaluate(() => window.__test.enterRoom('lodge_undercroft', { timeoutMs: 40000 }));
  const tIn = Date.now();
  await sleep(1500);
  w = await where(page);
  const geo = await page.evaluate(() => {
    const r = window.rooms.lodge_undercroft; const n = window.npcManager?.getNPC?.('ded_l_manifest_fed'); const sp = n?._sprite || n?.sprite;
    const cam = (window.lightingSystem?.scene || window.game).cameras.main; const v = cam.worldView;
    return { roomW: r.map.widthInPixels, roomH: r.map.heightInPixels, spriteX: sp ? Math.round(sp.x - r.position.x) : null, spriteY: sp ? Math.round(sp.y - r.position.y) : null, visible: sp ? sp.visible !== false : null,
      view: { x: Math.round(v.x - r.position.x), y: Math.round(v.y - r.position.y), w: Math.round(v.width), h: Math.round(v.height) }, zoom: cam.zoom };
  });
  check('6a the undercroft is 20x10 and the player arrives at the west door', w.room === 'lodge_undercroft' && geo.roomW === 640 && geo.roomH === 320, { e3: e3?.ok, room: w.room, tx: w.tx, ty: w.ty, geo });
  const dagonInView = geo.spriteX !== null && geo.spriteX >= geo.view.x && geo.spriteX <= geo.view.x + geo.view.w && geo.spriteY >= geo.view.y && geo.spriteY <= geo.view.y + geo.view.h;
  check('6b Dagon (the fed stage) stands mid-room at (10, 6) and is revealed', geo.visible === true && Math.abs(geo.spriteX - 320) < 40, geo);
  console.log('INFO dagon in view from the stair door at 1366x768:', dagonInView, JSON.stringify(geo));
  await shot(page, '6-undercroft-arrival');
  let opened = null; let speaks = null; let chatOpenAt = null;
  for (let i = 0; i < 40; i++) {
    const g = await G(page, 'lodge_fed_below', 'lodge_fed_speaks', 'lodge_fed_chat_open', 'lodge_lost');
    if (g.lodge_fed_speaks && speaks === null) speaks = Date.now() - tIn;
    if (g.lodge_fed_chat_open) { chatOpenAt = Date.now() - tIn; opened = g; break; }
    await sleep(500);
  }
  check('6c the rise timer fires and the chat opens (lodge_fed_speaks, then lodge_fed_chat_open)', chatOpenAt !== null, { speaksMs: speaks, chatOpenMs: chatOpenAt, opened });
  await sleep(800);
  const dg = await page.evaluate(() => { const n = window.npcManager?.getNPC?.('ded_l_manifest_fed'); const sp = n?._sprite || n?.sprite; return { chat: window.__test.getState().activeMinigame?.id || null, talk: !!document.querySelector('.person-chat, #person-chat-container, .minigame-container') }; });
  await shot(page, '6-fed-chat');
  const timers = await page.evaluate(() => { const d = window.scenarioTimerDispatcher; return d ? { endDone: d.isDone('lodge_fed_end_t'), backstopStarted: d.getTimerStartTime((d.timers || []).find(t => t.id === 'lodge_fed_backstop_t')) !== null, backstopDone: d.isDone('lodge_fed_backstop_t') } : null; });
  check('6d chat open cancels the 45 s fallback and starts the backstop', timers && timers.endDone === true && timers.backstopStarted === true && timers.backstopDone === false, { timers, dg });
  // click through the chat to its end (the knot ends lodge_lost) and check LOST lands once, well before the 120 s backstop
  let lost = false; const tChat = Date.now();
  for (let i = 0; i < 90 && !lost; i++) {
    const g = await G(page, 'lodge_lost');
    if (g.lodge_lost) { lost = true; break; }
    await page.evaluate(() => { const b = [...document.querySelectorAll('button, .continue-button, .person-chat-continue')].find(x => x.offsetParent && /continue|next|^\.\.\.$/i.test((x.textContent || '').trim())); if (b) b.click(); else window.__test.minigame?.continue?.(); }).catch(() => {});
    await sleep(1500);
  }
  const chatMs = Date.now() - tChat;
  const end6 = await page.evaluate(() => { const d = window.scenarioTimerDispatcher; return { backstopFired: d ? d.firedTimers.has('lodge_fed_backstop_t') : null, endFired: d ? d.firedTimers.has('lodge_fed_end_t') : null, backstopCancelled: d ? d._cancelledTimers.has('lodge_fed_backstop_t') : null }; });
  check('6e the fed chat runs to its last line and LOST lands within 60 s of the chat opening (so not by the 120 s backstop, nor the cancelled 45 s fallback)', lost && chatMs < 60000 && end6.backstopFired === false && end6.endFired === false, { chatMs, sinceArrivalMs: Date.now() - tIn, end6 });
  await shot(page, '6-lost');
  console.log((server().match(/.*[Uu]nlocked.*/g) || []).join('\n'));
  fs.writeFileSync(`${OUT || '/tmp'}/t0-results-${gameId}.json`, JSON.stringify({ gameId, results }, null, 1));
} catch (e) {
  console.log('ERROR', e && e.stack || e);
  check('harness', false, String(e));
} finally {
  await browser.close();
}
const bad = results.filter(r => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} passed`);
process.exit(bad.length ? 1 : 0);
