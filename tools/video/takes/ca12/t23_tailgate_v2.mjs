// t23_tailgate_v2 (identical to t23_tailgate; re-take after the hi-vis kit elevation fix b2b493ec5) (R2 retake spec, ca12 r10 "Takes" and "The hook and the hero beat"): the lobby, Jun's loop, and the courier (the player, hi-vis on) following Jun through the held badge door.
// (banner, see the R10 note below) Yusuf's line ("Delivery? Studio's straight through.", fired by room_entered:training_room) is LEFT VISIBLE as his subtitle (M11); Jun's and Jo's bubbles are hidden (M12).
// Toasts matching /first layer/ and /held door beat both/ are hidden by a MutationObserver. The take logs Yusuf's bubble box, text height and on-time (from the sampler, every 50 ms) and the
// per-aspect M11 numbers (16:9 960x540 window at scale 2, 9:16 and 1:1 540 wide at scale 1.125 and 2): text height x scale >= 32 output px (16 source px at scale 2), whole line, up >= 1.5 s.
// Entry state: fresh game with the brief and OSINT done (as t17); needs BE_SPRITE=female_office_worker_v2 so the courier figure reads:
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca12_visitor_tailgater t23_tailgate "--set episode_e12_visitor_tailgater_state={\"done\":[\"brief\",\"osint\"]}" "--hide-hud --zoom-step 1"
// setup() (unrecorded): kit bag, "Put it on" (hi-vis worn), then the desk conversation by the real path (the t06w steps: "sample box for Catherine", "leave it at the desk"), which sets ca12_world_on
//   and ca12_runner_go through the game's own mappings. No global is written by hand. Recording starts after the chat has closed and Delphine's reply has ended.
// Marks: setup-state (room, position, globals), wait-spot (world and screen position of the player), event:<name> (door_gate_opened/closed, npc_used_object, room_entered, from the game event log),
//   jun-pos / yusuf-pos samples, tap1 / tap2 (npc_used_object:ca12_badge_reader by Jun), courier-walk-start, courier-in-studio (= E, room_entered:training_room), bubble-start:<npc> / bubble-end:<npc>,
//   line-start / line-end (Yusuf's bubble on / off), bubble-box (per bubble: box, text, textH, onS), m11 (per aspect), toast-hidden, hook_in / hook_out / watch_in / watch_out / tailgate_in / tailgate_out
//   (E - 0.1 - 3.408 ... per the r10 points), frame:wait, frame:tap2, frame:courier-mid, frame:at-door, frame:E, frame:yusuf-line, end.
import { sleep, prepare, interactRetry, pressButton, waitButton, watchBubbles, clickEl } from './_ca12b.mjs';
import { clearScreen } from '../lib/lib.mjs';
import { keyLegs } from '../lib/walklib.mjs';
import { startBubbleSampler, bubbleReport } from '../ca13/_ca13.mjs';

const BAG = 'ca12_kit_bag';
const SPEED = 150;   // player walk speed, px/s
const JUN = 'ca12_jun_watanabe', YUSUF = 'ca12_yusuf_demir', JO = 'ca12_jo';

const dialogRect = (page) => page.evaluate(() => {
  const canvas = document.querySelector('#game-container canvas') || document.querySelector('canvas'); if (!canvas) return null;
  const c = canvas.getBoundingClientRect(); const stack = document.elementsFromPoint(c.left + c.width / 2, c.top + c.height / 2);
  if (!stack.length || stack[0] === canvas) return null;
  const panel = stack[0].closest('[class*="modal"], [class*="overlay"], [class*="popup"], [class*="dialog"]') || stack[0];
  return { text: (panel.innerText || '').trim().slice(0, 140) };
}).catch(() => null);
const clickDialog = async (bridge, label) => { const r = await bridge.dismissBlockingUi(label); if (!r || r.ok === false) throw new Error('could not click "' + label + '": ' + JSON.stringify(r).slice(0, 160)); return r; };
const globalsOf = (page) => page.evaluate(() => { const g = window.gameState?.globalVariables || {}; return { world_on: !!g.ca12_world_on, runner_go: !!g.ca12_runner_go, hivis: !!g.ca12_wearing_hivis, outcome: g.pretext_merrin_front_desk_outcome || '', world_done: !!g.ca12_world_done, gate_open: !!g.ca12_gate_open, guard_alerted: !!g.ca12_guard_alerted, challenged: !!g.ca12_challenged }; });

/** Walk the real desk call (the t06w steps) and close it, off camera. */
async function deskCall(page, bridge, mark) {
  await pressButton(page, /^Start$/, 6000).catch(() => {});                   // the kiosk's first screen, if it shows
  await sleep(500);
  if (process.env.BE_T23_DIAG) console.log('DIAG kiosk-after-start', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('button,a,div,span,li,p')].filter(e => e.offsetParent && (e.innerText || '').trim().length > 0 && (e.innerText || '').trim().length < 60).map(e => e.innerText.trim()).slice(0, 60))));
  // Research is ticked done by the entry state but the notes are empty (the call shows "nothing held yet"). Either the kiosk offers
  // "Open the browser", or it is on the call screen with "Back to research", which opens the browser on the studio page. Both
  // routes then walk the research as toCall does: Friendface tab, Catherine Merrin, Pin, close the browser.
  let research = false;
  if (await waitButton(page, /Open the browser/, 3000)) { await pressButton(page, /Open the browser/); await sleep(1500); research = true; }
  else if (await waitButton(page, /Back to research/, 1500)) { await pressButton(page, /Back to research/); await sleep(1200); research = true; }
  if (research) {
    await page.waitForFunction(() => /Friendface/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
    await sleep(800);
    const fc = await clickEl(page, /^Friendface/); await sleep(800);
    // The fact is the post block itself (Catherine's "On site all week again..." post, data-id post_merrin_site); "Add to notes" is only a hidden
    // screen-reader hint, so there is no such button. Click the post block (visible label "Pin"), as toCall's pressButton(/^Pin/) does.
    let cm = null; for (let i = 0; i < 25 && !cm; i++) {
      cm = await page.evaluate(() => { const b = document.querySelector('button.ob-block[data-id="post_merrin_site"]'); if (b && b.offsetParent) { b.click(); return true; } return null; });
      if (!cm && i % 4 === 3) await clickEl(page, /Catherine Merrin/);   // open her profile so the posts list shows
      if (!cm) await sleep(300);
    }
    if (process.env.BE_T23_DIAG) console.log('DIAG research', JSON.stringify({ fc, cm }), JSON.stringify(await page.evaluate(() => ({ live: (document.querySelector('.ob-live') || {}).textContent, blocks: [...document.querySelectorAll('button.ob-block')].map(b => b.dataset.id + ':' + !!b.offsetParent), strip: [...document.querySelectorAll('.ob-site')].map(b => b.innerText.trim().slice(0, 30)), main: (document.querySelector('.ob-main') || {}).innerText && document.querySelector('.ob-main').innerText.slice(0, 200) }))));
    await sleep(800);
    await bridge.minigame.close().catch(() => {}); await sleep(1000);
  }
  await pressButton(page, /Prepare the call/, 15000); await sleep(800);
  // the Recipient control must be opened first (toCall's waitEl clicks it), then the option
  let rc = null; for (let i = 0; i < 40 && !rc; i++) { rc = await clickEl(page, /Recipient: choose/); if (!rc) await sleep(300); } await sleep(700);
  let ro = null; for (let i = 0; i < 40 && !ro; i++) { ro = await clickEl(page, /^Catherine Merrin$/); if (!ro) await sleep(300); } await sleep(500);
  await pressButton(page, /Approach/);
  let t0 = Date.now(), d;
  while (Date.now() - t0 < 15000) { d = (await bridge.getState()).dialogue; if (d) break; await sleep(250); }
  if (!d) throw new Error('the call never opened');
  for (const re of [/sample box for Catherine/, /leave it at the desk/]) {
    t0 = Date.now();
    while (Date.now() - t0 < 40000) { d = (await bridge.getState()).dialogue; if (d && d.awaitingChoice && d.choices && d.choices.length) break; await sleep(200); }
    if (!(d && d.awaitingChoice)) throw new Error('choice menu for ' + re + ' never came up');
    await sleep(900); await bridge.minigame.choose(re); mark('setup-choose:' + re.source.slice(0, 16));
  }
  // let Delphine's reply play out, then close whatever is left of the call (Done / Continue screens never filmed)
  t0 = Date.now();
  while (Date.now() - t0 < 25000) { const d2 = (await bridge.getState()).dialogue; if (!d2 || (d2.awaitingChoice && d2.choices && d2.choices.length)) break; await sleep(250); }
  await sleep(800);
  for (let i = 0; i < 6; i++) {
    const st = await bridge.getState();
    if (!st.dialogue && !st.activeMinigame) break;
    await bridge.minigame.close().catch(() => {}); await sleep(900);
    for (const re of [/^Done$/, /^Continue$/]) if (await waitButton(page, re, 1500).catch(() => false)) { await pressButton(page, re).catch(() => {}); await sleep(900); }
  }
  await bridge.minigame.close().catch(() => {}); await sleep(1200);
}

export async function setup(page, bridge, mark = () => {}) {
  await prepare(page, bridge); await sleep(300);
  await clearScreen(page, bridge, () => {}); await sleep(500);
  const done = await page.evaluate(() => window.gameState?.globalVariables?.episode_e12_visitor_tailgater_state);
  if (!done || !(done.done || []).includes('osint')) throw new Error('entry state wrong: brief and osint must be done (--set episode_e12_visitor_tailgater_state=...), got ' + JSON.stringify(done));
  // 1. kit bag, hi-vis on (as t17)
  await bridge.moveToNear(BAG); await sleep(600);
  await interactRetry(bridge, BAG, () => {}, 3, { acceptBlockingUi: true });
  let t0 = Date.now(), r = null;
  while (Date.now() - t0 < 8000) { r = await dialogRect(page); if (r && /kit now|hi-vis/i.test(r.text)) break; r = null; await sleep(100); }
  if (!r) throw new Error('the kit dialog never came up');
  await sleep(500); await clickDialog(bridge, 'Put it on');
  t0 = Date.now();
  while (Date.now() - t0 < 10000) {
    const q = await dialogRect(page);
    if (q && /Put the courier hi-vis on/i.test(q.text)) { await clickDialog(bridge, 'Put it on'); await sleep(300); continue; }
    if ((await globalsOf(page)).hivis) break; await sleep(100);
  }
  if (!(await globalsOf(page)).hivis) throw new Error('the hi-vis was never worn');
  await sleep(1500);
  // 2. the desk call
  const kioskOpened = await interactRetry(bridge, 'training_kiosk', () => {}, 3).then(() => true).catch(() => false);
  if (!kioskOpened) throw new Error('could not open the kiosk');
  await sleep(1200);
  await deskCall(page, bridge, mark);
  const g = await globalsOf(page);
  if (!g.world_on || !g.runner_go || !g.hivis || g.outcome !== 'walked_away') throw new Error('entry state wrong after the desk call: ' + JSON.stringify(g));
  const st = await bridge.getState();
  mark('setup-state', { room: st.player.room, x: Math.round(st.player.x), y: Math.round(st.player.y), globals: g });
}

/** Poll the game event log for the door and Jun's reader taps; mark each with its own time. */
export function watchEvents(page, mark, pageT0epoch) {
  let alive = true; const seen = new Set(); const log = [];
  const tick = async () => {
    const evs = await page.evaluate(() => (window.__test.peekLog ? window.__test.peekLog(400) : []).map(e => ({ seq: e.seq, t: e.t, kind: e.kind, action: e.action, event: e.event, message: e.message, detail: e.detail ?? e.data }))).catch(() => []);
    for (const e of evs) {
      if (seen.has(e.seq)) continue; seen.add(e.seq);
      const label = String(e.event || e.action || e.message || '');
      if (/door_gate|npc_used_object|room_entered|global_variable_changed:ca12|npc_arrived/.test(label + ' ' + JSON.stringify(e.detail || '').slice(0, 120))) {
        const epoch = pageT0epoch + e.t; log.push({ label, epoch, detail: e.detail }); mark('event:' + label, { detail: e.detail }, epoch);
      }
    }
  };
  const timer = setInterval(() => { if (alive) tick(); }, 150);
  return { log, tick, stop: async () => { alive = false; clearInterval(timer); await tick(); } };
}

export default async (page, bridge, mark) => {
  // Hide Jun's and Jo's bubbles (M12); Yusuf's stays visible (M11). Phaser containers, so patch setVisible/setAlpha on their boxes (as ca13 t06 HIDE_BUBBLES, but per NPC id).
  await page.evaluate(([jun, jo]) => {
    const hide = new Set([jun, jo]);
    window.__hideTick = setInterval(() => { const nb = window.npcWorldBubbles; if (!nb || !nb.bubbles) return; for (const [id, bb] of nb.bubbles.entries()) { const b = bb && bb.box; if (!b || b.__t23 || !hide.has(id)) continue; b.__t23 = true; b.setVisible = function () { this.visible = false; return this; }; b.setAlpha = function () { this.alpha = 0; return this; }; b.visible = false; b.alpha = 0; } }, 20);
    // toasts that name the lesson
    window.__toastHits = [];
    const re = /first layer|held door beat both/i;
    const sweep = (n) => { if (!n || n.nodeType !== 1) return; const t = n.innerText || n.textContent || ''; if (re.test(t)) { n.style.setProperty('display', 'none', 'important'); window.__toastHits.push({ t: performance.timeOrigin + performance.now(), text: t.trim().slice(0, 80) }); } };
    window.__toastObs = new MutationObserver((ms) => { for (const m of ms) { m.addedNodes.forEach(sweep); if (m.type === 'characterData') sweep(m.target.parentElement); } });
    window.__toastObs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }, [JUN, JO]);
  const pageT0epoch = await page.evaluate(() => performance.timeOrigin);
  const bw = await watchBubbles(page, mark);
  await startBubbleSampler(page);
  const ew = watchEvents(page, mark, pageT0epoch);
  // R10 retake (28 Nov, CA0): Yusuf's and Jun's lines reach the screen as bark banners (npc-barks routeBark: a bubble only when the NPC is in the player's room), in #npc-speech-container.
  // That is the game's own subtitle lane, so the M11 bubble metrics do not apply; log each banner's text, box, text height, on and off epochs.
  await page.evaluate(() => {
    window.__banners = []; const live = new Map();
    const read = (el) => { const t = el.querySelector('.npc-bark-text'); const r = el.getBoundingClientRect(); const tr = (t || el).getBoundingClientRect(); return { text: ((t || el).innerText || '').trim(), box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, textH: Math.round(parseFloat(getComputedStyle(t || el).fontSize) || 0), textBox: { w: Math.round(tr.width), h: Math.round(tr.height) } }; };
    window.__bannerTimer = setInterval(() => {
      const els = new Set(document.querySelectorAll('#npc-speech-container .npc-bark, .npc-bark--speech'));
      for (const el of els) { if (!live.has(el) && el.offsetParent !== null) { const e = { ...read(el), on: performance.timeOrigin + performance.now(), off: null }; live.set(el, e); window.__banners.push(e); } }
      for (const [el, e] of [...live]) if (!document.body.contains(el) || el.offsetParent === null) { e.off = performance.timeOrigin + performance.now(); live.delete(el); }
    }, 40);
  });
  const posOf = (id) => page.evaluate((nid) => { { const e = window.npcManager && window.npcManager.getNPC && window.npcManager.getNPC(nid); const sp = e && (e._sprite || e.sprite); if (sp && sp.x != null) return { x: Math.round(sp.x), y: Math.round(sp.y), room: sp.roomId || e.roomId || null, visible: sp.visible }; } for (const room of Object.values(window.rooms || {})) { const s = room.npcs && (room.npcs[nid] || Object.values(room.npcs).find(n => n && (n.npcId === nid || n.id === nid))); if (s) return { x: Math.round(s.x), y: Math.round(s.y), room: s.roomId || null, visible: s.visible }; } return null; }, id).catch(() => null);
  const p0 = (await bridge.getState()).player;
  const cam = await page.evaluate(() => { const sc = window.game?.scene?.scenes?.[0]; const c = sc?.cameras?.main; const cv = document.querySelector('canvas'); const r = cv.getBoundingClientRect(); return c ? { scrollX: Math.round(c.scrollX), scrollY: Math.round(c.scrollY), zoom: c.zoom, canvas: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } } : null; });
  mark('wait-spot', { room: p0.room, world: { x: Math.round(p0.x), y: Math.round(p0.y) }, cam, jun: await posOf(JUN), yusuf: await posOf(YUSUF) });
  mark('start-hold'); mark('frame:wait');
  // 1. wait for the NEXT time Jun opens the badge door (the event log replays setup-time events, so only events after this point count): the gate opens
  // a beat before his reader tap, and the courier starts walking on that opening so the door is still held when he reaches it.
  // DRY-RUN AID ONLY (BE_T23_PREWALK=1, never for a capture): a loaded headless browser walks at a third of the real speed, so the courier cannot reach
  // the door inside the 6 s the gate stays open. Pre-position him in the lobby, outside Yusuf's 60 px reader radius, so the last leg is short.
  if (process.env.BE_T23_PREWALK) { await keyLegs(bridge, [['up', 84], ['left', Number(process.env.BE_T23_PREWALK) > 1 ? Number(process.env.BE_T23_PREWALK) : 400]], SPEED, mark); mark('prewalk-done', (await bridge.getState()).player); }
  const startEpoch = Date.now();
  // R10 retake (28 Nov): Jun greets Yusuf at the reader and holds the doorway ~5 s, so the door closed before the courier got past. Slow his hold: the door stays open 6 s after the last openFor NPC leaves (take-only runtime patch, scenario untouched; t22 does not use this).
  mark('gate-hold', await page.evaluate(() => { const g = window.doorGates; const gs = g && (g.groups instanceof Map ? [...g.groups.values()] : Object.values(g.groups || {})); const out = []; for (const x of gs || []) { if (x && x.cfg) { out.push(x.cfg.holdMs); x.cfg.holdMs = 6000; } } return out; }));
  const fresh = (e) => e.epoch >= startEpoch;
  const taps = () => ew.log.filter(e => fresh(e) && /^npc_used_object$/.test(e.label.split(':')[0]) && /jun/i.test(JSON.stringify(e.detail || '') + e.label));
  const opens = () => ew.log.filter(e => fresh(e) && /door_gate_opened/.test(e.label));
  let t0 = Date.now(); const samplePos = setInterval(async () => { mark('jun-pos', await posOf(JUN)); }, 1000);
  while (!opens().length && Date.now() - t0 < 60000) await sleep(40);
  clearInterval(samplePos);
  if (!opens().length) { await ew.stop(); throw new Error('Jun never opened the badge door in 60 s; events: ' + JSON.stringify(ew.log.slice(-8).map(e => e.label))); }
  mark('gate-open', null, opens()[0].epoch); mark('frame:tap2');
  // 2. the courier follows through while the door holds: up to the door's y, then west through it (key-driven, by distance)
  // The door opening is at y ~54 (Jun walks through at y 54; the first dry stood at y 83 against the wall beside it and never passed), so go up to the gate cy minus 26 (the player body sits low in the sprite; at y 69 to 94 it stays below the door tile and presses on the wall).
  const gcy = await page.evaluate(() => { const g = window.doorGates; const gs = g && (g.groups instanceof Map ? [...g.groups.values()] : Object.values(g.groups || {})); const x = gs && gs[0]; return x && x.cy != null ? { cx: x.cx, cy: x.cy } : null; }).catch(() => null);
  mark('gate-geom', gcy);
  const doorY = gcy ? Math.round(gcy.cy) - 26 : 54, studioX = 225;
  mark('courier-walk-start', { from: { x: Math.round(p0.x), y: Math.round(p0.y) } });
  const gsamp = setInterval(async () => { mark('gate-state', await page.evaluate(() => { const st = (window.doorGates.state('training_room') || [])[0] || {}; const p = window.player; const b = p && p.body; return { open: st.open, bodyOff: st.bodyOff, hold: st.playerHoldUntil > Date.now(), p: p ? { x: Math.round(p.x), y: Math.round(p.y), bl: b && b.blocked ? { l: b.blocked.left, r: b.blocked.right } : null, vx: b ? Math.round(b.velocity.x) : null } : null, hivis: !!window.gameState?.globalVariables?.ca12_wearing_hivis }; }).catch(() => null)); }, 700);
  const legs = keyLegs(bridge, [['up', doorY], ['left', studioX]], SPEED, mark);   // with the pre-walk the 'up' leg is already done
  const mid = (async () => { await sleep(900); mark('frame:courier-mid'); })();
  await legs; await mid;
  mark('frame:at-door');
  const stopSamp = () => clearInterval(gsamp);
  // The courier queues behind Jun in the doorway, so the timed legs can run out while he is blocked: keep nudging west until he is through (up to 30 s, across gate cycles).
  { const tn = Date.now(); while (Date.now() - tn < 30000 && !ew.log.find(e => fresh(e) && /room_entered/.test(e.label) && /training_room/.test(e.label + JSON.stringify(e.detail || '')))) await keyLegs(bridge, [['up', doorY], ['left', 80]], SPEED, () => {}); }
  stopSamp();
  // E = room_entered:training_room
  t0 = Date.now(); let E = null;
  while (Date.now() - t0 < 6000) { E = ew.log.find(e => fresh(e) && /room_entered/.test(e.label) && /training_room/.test(e.label + JSON.stringify(e.detail || ''))); if (E) break; await sleep(40); }
  if (taps().length) { mark('tap1', null, taps()[0].epoch); if (taps()[1]) mark('tap2', null, taps()[1].epoch); }
  const pe = (await bridge.getState()).player;
  mark('courier-in-studio', { room: pe.room, x: Math.round(pe.x), y: Math.round(pe.y), E: E ? 'logged' : 'NOT logged' });
  if (E) { mark('E', null, E.epoch); mark('frame:E'); }
  // 3. wait for Yusuf's line (a banner) to come and go
  const bannerOf = () => page.evaluate(() => (window.__banners || []).map(b => ({ ...b })));
  t0 = Date.now();
  while (Date.now() - t0 < 8000) { if ((await bannerOf()).some(b => /Studio's straight through/i.test(b.text))) break; await sleep(60); }
  mark('frame:yusuf-line');
  t0 = Date.now();
  while (Date.now() - t0 < 25000) { const bs = await bannerOf(); const y = bs.find(b => /Studio's straight through/i.test(b.text)); if (y && y.off) break; await sleep(100); }
  await sleep(600);
  await bw.stop(); await ew.stop();
  await page.evaluate(() => clearInterval(window.__bannerTimer));
  mark('toast-hidden', { hits: await page.evaluate(() => window.__toastHits || []) });
  // 4. banners: text, on and off as marks (the game's own subtitle lane; no M11 bubble metrics)
  const banners = await bannerOf();
  for (const b of banners) {
    const who = /Yusuf Demir/i.test(b.text) ? 'yusuf' : /Jun Watanabe/i.test(b.text) ? 'jun' : 'other';
    mark('banner-on:' + who, { text: b.text, box: b.box, fontPx: b.textH, textBox: b.textBox, offS: b.off ? +((b.off - b.on) / 1000).toFixed(2) : null }, b.on);
    if (b.off) mark('banner-off:' + who, { text: b.text }, b.off);
  }
  const dr = banners.find(b => /Studio's straight through/i.test(b.text));
  if (dr) { const Eep = E ? E.epoch : null; mark('line-start', { text: dr.text, fromE: Eep ? +((dr.on - Eep) / 1000).toFixed(2) : null, banner: true }, dr.on); if (dr.off) mark('line-end', null, dr.off); }
  const T = E ? E.epoch : null;
  if (T) { const t0e = T; mark('hook_out', { rule: 'E - 0.1' }, t0e - 100); mark('hook_in', { rule: 'out - 3.408' }, t0e - 100 - 3408); mark('tailgate_out', { rule: 'E + 2.57' }, t0e + 2570); mark('tailgate_in', { rule: 'out - 6.134' }, t0e + 2570 - 6134); }
  mark('end');
  if (!E) throw new Error('the courier never entered the studio (no room_entered:training_room)');
  if (!dr) throw new Error('Yusuf\'s banner was never visible');
};
