// t24d (ca12 r11, owner round 6): t24c with two fixes. (1) Camila arrives by a scenario fade-in (npc_arrived how:"faded") a fraction of a second into the take, so any in point has to be after the fade;
//   the learner's interact is held until her world bubble has gone plus BE_T24D_HOLD ms (default 1400), so her portrait line does not start inside a door_ask cut that begins after the fade.
//   (2) the learner no longer walks into the closed gate: after the chat the walk is up to the door row and right to BE_T24D_STOP (world x, default 268), then the learner stands still facing the gate while Camila walks on to reception.
// t24c: t24b plus the visitor-escort fix (ca12 r10g). In the scenario Camila walks to the studio door tile, an npc_arrived mapping then setVisible(false)s her, so she popped out of existence at the gate
//   and the next cut showed an empty reception desk. The scenario is untouched: this take wraps window.npcBehaviorManager.setNPCVisible so a hide of Camila is skipped (the mappings' setGlobals still run, so Delphine's sign-in bark fires),
//   and the take walks Camila on through the gate to the lobby reception desk (BE_T24C_DESK="x,y" world px, feet) where she stands. The learner follows her a few tiles.
// t24b: retake of t24 with Delphine's bark muted (default) and the learner walking to the door inner tile (304,80) after chat-closed.
// t24_studio_door (R2 retake spec, ca12 r10 "t24_studio_door"): the visitor walks in through the badge door, speaks (door_ask), the learner picks "Reception's just through there.
// They'll sign you in.", Camila replies "Oh, of course. I'll do that." (door_reply, portrait view), the chat closes, the learner's figure walks to the door's inner tile (door_walk).
// Entry state: fresh game, as t09 (kiosk opens on the step-away panel) plus kit_quiet=true (Camila's arrival line and the send-in only fire while it is true):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca12_visitor_tailgater t24_studio_door \
//     "--set episode_e12_visitor_tailgater_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\",\"defend\"]} --set episode_e12_visitor_tailgater_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e12_visitor_tailgater_defend_percent=100 --set kit_quiet=true" \
//     "--hide-hud --zoom-step 1"
// DRY RUN FIRST (env, none of it needed for a real take once the numbers are known):
//   BE_T24_MUTE=1   mute Delphine's sign-in bark (POST /tts by pathname, text "Pop your name in the book...", fulfilled with a 10 s silent MP3) and hide #npc-speech-container
//   BE_T24_DOOR="x,y"   world px of the door's inner tile, BE_T24_START="x,y"  world px of learner-start (5 tiles = 160 px from the door's inner tile, far side of the step-in tile);
//   with neither set the take logs positions and does not walk the learner (first dry run).
// setup() (unrecorded): open the kiosk, "Look up", wait for Thandiwe's bubble/chat ("Anything I should know?") and answer + close it. Recording starts as that exchange closes.
// Marks: setup-state, kit_quiet (three readings: after load, at visitor-go, at npc_arrived), visitor-go, event:<door_gate*/npc_arrived/room_entered>, npc_arrived, visitor-visible (first sample she is visible),
//   line-start / line-end (every voice), bubble-start/end (every world bubble), chat-opened (+ view), choice-list-shown, pick, visitor-walk-start, visitor-hidden, chat-closed, door_gate_closed,
//   learner-walk-start, learner-at-door, muted, tts (every POST /tts with status), bark-release, toast (any child of #npc-speech-container with its display), lag (line-end to chat-closed, pick to hidden/gate-closed),
//   frame:visitor-in, frame:ask, frame:portrait, frame:chat-closed, frame:learner-start, frame:at-door, end.
import fs from 'node:fs';
import { waitSel, pressSel } from '../_stepaway.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sleep, prepare, openKiosk, pressButton, waitButton, interactRetry, watchBubbles, waitNpcPortrait } from './_ca12b.mjs';
import { watchVoice, awaitChoice, setPlayerName } from '../lib/lib.mjs';
import { keyLegs } from '../lib/walklib.mjs';

const CAMILA = 'kit_camila_ospina', THANDIWE = 'kit_thandiwe_moyo';
const SPEED = 150;
const SILENCE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../../public/break_escape/assets/music/Silence/Silence.mp3');
const MUTE = process.env.BE_T24_MUTE !== '0';
const pair = (s) => { if (!s) return null; const [x, y] = s.split(',').map(Number); return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null; };
// defaults from the Map-fixed probe (game 14061): gate dg.groups.s40,10 cx 320 cy 80, dir west, so the studio-side inner tile is one tile (16 px) west of the gate centre and learner-start is 160 px further west
const DOOR = pair(process.env.BE_T24_DOOR || '304,80'), START = pair(process.env.BE_T24_START || '144,80');
const DESK = pair(process.env.BE_T24C_DESK || '496,222');
const kq = (page) => page.evaluate(() => window.gameState?.globalVariables?.kit_quiet);
const gv = (page, k) => page.evaluate((k) => window.gameState?.globalVariables?.[k], k);
const posOf = (page, id) => page.evaluate((nid) => { const bs = window.npcBehaviorManager && window.npcBehaviorManager.behaviors && window.npcBehaviorManager.behaviors.get(nid); if (bs && bs.sprite) return { x: Math.round(bs.sprite.x), y: Math.round(bs.sprite.y), bx: Math.round(bs.sprite.body ? bs.sprite.body.center.x : bs.sprite.x), by: Math.round(bs.sprite.body ? bs.sprite.body.center.y : bs.sprite.y), room: bs.sprite.roomId || null, visible: bs.sprite.visible }; for (const room of Object.values(window.rooms || {})) { const s = room.npcs && (room.npcs[nid] || Object.values(room.npcs).find(n => n && (n.npcId === nid || n.id === nid))); if (s) return { x: Math.round(s.x), y: Math.round(s.y), room: s.roomId || null, visible: s.visible }; } return null; }, id).catch(() => null);

export async function setup(page, bridge, mark = () => {}) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_defend_done !== true) throw new Error('entry state wrong: kit_defend_done is not true; pass the --set list from the header; saw ' + JSON.stringify(Object.fromEntries(Object.entries(g).filter(([k]) => /^kit_|episode_e12/.test(k)))).slice(0, 500));
  if (g.kit_quiet !== true) throw new Error('entry state wrong: kit_quiet is not true (--set kit_quiet=true); got ' + JSON.stringify(g.kit_quiet));
  mark('kit_quiet', { reading: 1, value: g.kit_quiet });
  await openKiosk(page, bridge, () => {});
  if (!(await waitSel(page, '.epr-look-up', 12000))) throw new Error('step-away panel never showed');
  await sleep(800); await pressSel(page, '.epr-look-up');
  // Thandiwe: A1, leaves, sits (kit_ca12_sat), then asks "Anything I should know?" (a bark with targetKnot ca12_screen). Open it and answer it, off camera.
  const t0 = Date.now(); let asked = false;
  while (Date.now() - t0 < 120000) {
    if (await gv(page, 'kit_ca12_screen_asked')) { asked = true; break; }
    await sleep(500);
  }
  if (!asked) throw new Error('kit_ca12_screen_asked never became true within 120 s');
  mark('setup:screen-asked');
  await sleep(1500);
  let d = (await bridge.getState()).dialogue;
  for (let i = 0; i < 4 && !d; i++) { await interactRetry(bridge, THANDIWE, () => {}, 2).catch(() => {}); await sleep(1500); d = (await bridge.getState()).dialogue; }
  if (!d) throw new Error('the screen question (Thandiwe) never opened');
  // answer: first choice each time until the chat ends
  for (let i = 0; i < 6; i++) {
    if (await gv(page, 'kit_ca12_screen_done')) break;   // the chat closed: recording must start now (the visitor is sent in 3 s later)
    const c = await awaitChoice(bridge, 6000).catch(() => null);
    if (!c) break;
    const label = (c.choices && c.choices[0] && (c.choices[0].text || c.choices[0])) || '';
    mark('setup:answer', { label: String(label).slice(0, 60) });
    await sleep(700); await bridge.minigame.choose(new RegExp('^' + String(label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 25)));
    await sleep(2500);
  }
  for (let i = 0; i < 8; i++) { if (await gv(page, 'kit_ca12_screen_done')) break; const st = await bridge.getState(); if (!st.dialogue && !st.activeMinigame) break; await bridge.minigame.close().catch(() => {}); await sleep(300); }
  if (!(await gv(page, 'kit_ca12_screen_done'))) throw new Error('kit_ca12_screen_done never set after the screen exchange');
  // CA0 ruling: Thandiwe's "Right, that's me back. Anything I should know?" bark fires just after the exchange closes; wait it out so it is over before recording starts.
  const said = () => page.evaluate(() => !!(window.npcWorldBubbles && window.npcWorldBubbles.says && [...window.npcWorldBubbles.says.entries()].some(([, v]) => /that's me back/i.test((v && v.pages || []).join(' ')))));
  let tb = Date.now(), sawBark = false;
  while (Date.now() - tb < 9000) { if (await said()) { sawBark = true; break; } await sleep(100); }
  tb = Date.now(); while (sawBark && Date.now() - tb < 12000 && await said()) await sleep(100);
  await sleep(sawBark ? 600 : 0);
  mark('setup-bark-waited', { sawBark });
  const st = await bridge.getState();
  mark('setup-state', { x: Math.round(st.player.x), y: Math.round(st.player.y), room: st.player.room });
}

export default async (page, bridge, mark) => {
  await setPlayerName(page, mark);
  const pageT0 = await page.evaluate(() => performance.timeOrigin);
  if (process.env.BE_T24_PROBE) console.log('PROBE', JSON.stringify(await page.evaluate(() => {
    const out = []; const walk = (o, p, d) => { if (!o || typeof o !== 'object' || d > 3) return; if (o instanceof Map) { for (const [k, v] of o) walk(v, p + '.' + String(k), d + 1); return; } if (typeof o.cx === 'number' && typeof o.cy === 'number') { out.push({ p, cx: o.cx, cy: o.cy, x: o.x, y: o.y, room: o.roomId || o.room || null, dir: o.direction || null }); return; } for (const k of Object.keys(o).slice(0, 60)) walk(o[k], p + '.' + k, d + 1); };
    walk(window.doorGates, 'dg', 0); return { gates: out.slice(0, 12), player: (window.__test.getState().player || {}) };
  })));
  const epochNow = () => Date.now();
  // --- muting (dry run: off) and TTS log ---
  const SIGN_RE = /Pop your name in the book/i;
  let muted = 0;
  await page.route(/\/tts(\?|$)/, async (route) => {
    const req = route.request();
    if (req.method() !== 'POST') return route.continue();
    let body = ''; try { body = req.postData() || ''; } catch (_) {}
    if (MUTE && SIGN_RE.test(body)) { muted++; mark('muted', { text: body.slice(0, 100), bytes: fs.statSync(SILENCE).size }); return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: fs.readFileSync(SILENCE) }); }
    mark('tts-request', { text: body.slice(0, 80) }); return route.continue();
  }).catch((e) => mark('route-failed', { err: String(e).slice(0, 100) }));
  page.on('response', (r) => { try { if (/\/tts(\?|$)/.test(new URL(r.url()).pathname + '?') && r.request().method() === 'POST') mark('tts-status', { status: r.status() }); } catch (_) {} });
  if (MUTE) await page.addStyleTag({ content: '#npc-speech-container{display:none !important}' });
  // toasts: log any child of #npc-speech-container with its computed display
  await page.evaluate(() => {
    window.__toastLog = []; const seen = new WeakSet();
    window.__toastTick = setInterval(() => { const c = document.getElementById('npc-speech-container'); if (!c) return; for (const k of c.children) { if (seen.has(k)) continue; seen.add(k); window.__toastLog.push({ t: performance.timeOrigin + performance.now(), text: (k.innerText || k.textContent || '').trim().slice(0, 80), display: getComputedStyle(k).display, contDisplay: getComputedStyle(c).display }); } }, 60);
  });
  // --- t24c: keep Camila visible when the scenario's mappings hide her ---
  await page.evaluate((id) => {
    const m = window.npcBehaviorManager; window.__camHideSkipped = 0; window.__camKeep = true;
    if (!m.__origSetVis) m.__origSetVis = m.setNPCVisible.bind(m);
    m.setNPCVisible = (npcId, visible) => { if (npcId === id && visible === false && window.__camKeep) { window.__camHideSkipped++; return; } return m.__origSetVis(npcId, visible); };
  }, CAMILA);
  mark('hide-guard-armed');
  const dl = await posOf(page, 'delphine_reception'); mark('delphine-pos', dl);
  // --- watchers ---
  const vw = await watchVoice(page, mark);
  const bw = await watchBubbles(page, mark);
  const events = []; const seenSeq = new Set(); let alive = true;
  const tick = async () => {
    const evs = await page.evaluate(() => (window.__test.peekLog ? window.__test.peekLog(400) : []).map(e => ({ seq: e.seq, t: e.t, event: e.event, action: e.action, message: e.message, detail: e.detail ?? e.data }))).catch(() => []);
    for (const e of evs) {
      if (seenSeq.has(e.seq)) continue; seenSeq.add(e.seq);
      const label = String(e.event || e.action || e.message || ''); const dj = JSON.stringify(e.detail || '').slice(0, 140);
      if (/door_gate|npc_arrived|room_entered|global_variable_changed:kit_ca12|conversation_closed|playBarkSound|bark/.test(label + ' ' + dj)) { const ep = pageT0 + e.t; events.push({ label, ep, dj }); mark('event:' + label, { detail: dj }, ep); }
    }
  };
  const timer = setInterval(() => { if (alive) tick(); }, 120);
  const find = (re) => events.find(e => re.test(e.label + ' ' + e.dj));
  mark('kit_quiet', { reading: 2, value: await kq(page) });
  const p0 = (await bridge.getState()).player;
  mark('start-hold', { player: { x: Math.round(p0.x), y: Math.round(p0.y), room: p0.room }, door: DOOR, start: START, muted: MUTE });
  mark('frame:visitor-in');
  // --- wait for visitor-go, her entrance, her line ---
  let t0 = Date.now(); let seenVisible = false;
  while (Date.now() - t0 < 60000) {
    await tick(); await bw.drain();
    if (!seenVisible) { const c = await posOf(page, CAMILA); if (c && c.visible !== false) { seenVisible = true; mark('visitor-visible', c); } }
    if (find(/npc_arrived.*kit_camila|kit_camila.*npc_arrived/)) break;
    if (await gv(page, 'kit_ca12_visitor_there')) break;
    await sleep(60);
  }
  mark('kit_quiet', { reading: 3, value: await kq(page), visitorGo: await gv(page, 'kit_ca12_visitor_go'), there: await gv(page, 'kit_ca12_visitor_there') });
  if ((await kq(page)) !== true) { alive = false; clearInterval(timer); throw new Error('kit_quiet is not true at npc_arrived'); }
  mark('npc_arrived', await posOf(page, CAMILA));
  // her line: a world bubble, "Hi, I'm Camila..."
  t0 = Date.now(); let ask = null;
  while (Date.now() - t0 < 15000) { await bw.drain(); ask = bw.seen.find(e => e.id === CAMILA && /here for Yasmin/i.test(e.text)); if (ask) break; await sleep(60); }
  mark('frame:ask', { bubble: !!ask });
  if (!ask) { alive = false; clearInterval(timer); throw new Error('Camila\'s arrival line never showed; bubbles ' + JSON.stringify(bw.seen.map(e => [e.id, e.text.slice(0, 40)]))); }
  // learner to learner-start if given
  if (START) { await keyLegs(bridge, [['up', START.y], ['left', START.x]], SPEED, mark); mark('frame:learner-start'); }
  const ps = (await bridge.getState()).player; mark('learner-start', { x: Math.round(ps.x), y: Math.round(ps.y), room: ps.room });
  // t24d: hold the interact until her bubble is gone, plus a pause, so her portrait line starts well after the door_ask in point
  { const said = () => page.evaluate(() => !!(window.npcWorldBubbles && window.npcWorldBubbles.says && [...window.npcWorldBubbles.says.entries()].some(([, v]) => /here for Yasmin/i.test((v && v.pages || []).join(' ')))));
    const tb = Date.now(); while (Date.now() - tb < 8000 && await said()) { await bw.drain(); await sleep(60); }
    await sleep(Number(process.env.BE_T24D_HOLD || 1400)); mark('t24d-hold-done'); }
  // --- open the conversation ---
  const tOpen = Date.now(); mark('chat-open-request');
  const up = waitNpcPortrait(page, bridge, mark, /Camila/i, 30000); up.catch(() => {});
  await interactRetry(bridge, CAMILA, mark, 3).catch((e) => mark('interact-error', { err: String(e).slice(0, 100) }));
  await up.catch(() => {});
  const view = await page.evaluate(() => { const mg = window.MinigameFramework && window.MinigameFramework.currentMinigame; return { mg: mg ? (mg.constructor && mg.constructor.name) : null, portrait: !!document.querySelector('.person-chat-portrait, [class*=person-chat]') }; }).catch(() => null);
  mark('chat-opened', { view, blockedMs: Date.now() - tOpen });
  mark('frame:portrait');
  const choice = await awaitChoice(bridge, 30000);
  if (!choice) { alive = false; clearInterval(timer); throw new Error('no choice list'); }
  mark('choice-list-shown', { choices: (choice.choices || []).map(c => String(c.text || c).slice(0, 60)) });
  await sleep(600);
  const rc = await bridge.minigame.choose(/Reception's just through there/);
  const tPick = Date.now(); mark('pick', rc);
  const reply = await vw.waitForLine(/Oh, of course/, 20000);
  if (!reply) mark('reply-missing', { lines: vw.lines.map(l => l.text) });
  await sleep(100);
  let t1 = Date.now();
  // close the chat as soon as her line-end is logged
  const tLineEnd = reply ? reply.end : Date.now();
  await bridge.minigame.close().catch(() => {}); const tClosed = Date.now(); mark('chat-closed', { lagFromLineEndMs: Math.round(tClosed - tLineEnd) });
  mark('frame:chat-closed');
  mark('lag', { pickToChatClosedMs: tClosed - tPick });
  // learner to the door, then Camila goes on to the desk
  mark('learner-walk-start');
  const STOP = Number(process.env.BE_T24D_STOP || 268);
  const walkP = DOOR ? keyLegs(bridge, [['up', DOOR.y], ['right', STOP]], SPEED, mark).then(() => { mark('learner-at-door'); mark('frame:at-door'); }) : Promise.resolve();
  // wait for the scenario's arrival at the studio door (her hide is skipped), then send her on to the desk
  t0 = Date.now(); let sent = false, hidden = false; const camLog = [];
  while (Date.now() - t0 < 14000) {
    await tick(); await bw.drain();
    const c = await posOf(page, CAMILA); camLog.push(c);
    if (c && c.visible === false) { hidden = true; mark('visitor-hidden', c); }
    if (!sent && (await gv(page, 'kit_ca12_done'))) {
      sent = true; const sk = await page.evaluate(() => window.__camHideSkipped); mark('hide-skipped', { count: sk, pos: c });
      if (DESK) { await page.evaluate(([id, x, y]) => window.npcBehaviorManager.goToAndStay(id, x, y, 90), [CAMILA, DESK.x, DESK.y]); mark('camila-to-desk', DESK); }
    }
    if (sent && DESK && c && Math.hypot(c.x - DESK.x, c.y - DESK.y) < 14 && !(await page.evaluate((id) => !!window.npcBehaviorManager.walks?.get?.(id), CAMILA))) { mark('camila-at-desk', c); break; }
    if (Math.floor((Date.now() - t0) / 700) !== (camLog.last || 0)) { camLog.last = Math.floor((Date.now() - t0) / 700); mark('cam-pos', c); }
    await sleep(100);
  }
  await walkP.catch(() => {});
  await sleep(1500); mark('cam-final', await posOf(page, CAMILA));
  await page.evaluate(() => { window.__camKeep = false; });
  const gclosed = events.find(e => /door_gate_closed|door_gate.*clos/i.test(e.label + ' ' + e.dj));
  if (gclosed) mark('door_gate_closed', { pickToMs: Math.round(gclosed.ep - tPick) }, gclosed.ep);
  const gopen = events.find(e => /door_gate_opened|door_gate.*open/i.test(e.label + ' ' + e.dj));
  if (gopen) mark('door_gate_opened', null, gopen.ep);
  mark('toast', { entries: await page.evaluate(() => window.__toastLog || []) });
  mark('bark-lines', { lines: vw.lines.map(l => ({ text: l.text, speaker: l.speaker, start: l.start, end: l.end })) });
  alive = false; clearInterval(timer); await bw.stop(); await vw.stop();
  mark('end', { muted });
  if (MUTE && !muted) throw new Error('mute was on but Delphine\'s sign-in request never came through /tts');
  if (hidden) mark('warn', { note: 'Camila became hidden' });
};
