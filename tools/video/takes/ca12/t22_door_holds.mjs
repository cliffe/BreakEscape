// t22_door_holds (r10 "Takes", topic shot): static camera on the studio door; the learner (courier, hi-vis on) waits at the desk end of the lobby, out of the crop and more than 60 px from the reader.
// Records Jun's return approach (the door opens as he comes within 64 px), his reader tap, his walk through, and the door holding open then swinging shut with nobody behind him.
// Entry state and setup() are t23's (kit bag, hi-vis, the real desk call, which sets ca12_world_on / ca12_runner_go):
//   tools/video/takes/run-take.sh ca12_visitor_tailgater t22_door_holds "--set episode_e12_visitor_tailgater_state={\"done\":[\"brief\",\"osint\"]}" "--hide-hud --zoom-step 1"
// Every world speech bubble (Jun, Jo, Yusuf) is hidden (M12); toasts matching /first layer|held door beat both/ are hidden by a MutationObserver. The learner does not move.
// Window: topic in = jun-through - 0.2 s, 5.452 s. door_gate_closed must fall inside the shot, >= 0.5 s before its out (jun-through + 5.252 - 0.5); Jun's bark must have ended before the in.
// Marks: setup-state, wait-spot, reader-rect, gate-rect, yusuf-rect, jun-pos (samples), event:* (door_gate_opened/closed, npc_used_object, room_entered), gate-open (the return approach), tap (Jun's reader tap),
//   line-start / line-end (Jun's bark, hidden), jun-through, door_gate_closed, window-check (the r10 gates), frame:wait, frame:door-open, frame:jun-at-reader, frame:jun-through, frame:door-shut, toast-hidden, end.
import { sleep, watchBubbles } from './_ca12b.mjs';
import { setup as t23setup, watchEvents } from './t23_tailgate.mjs';
export const setup = t23setup;

const JUN = 'ca12_jun_watanabe', YUSUF = 'ca12_yusuf_demir', JO = 'ca12_jo';
const WINDOW_S = 5.452, PRE_S = 0.2, MARGIN_S = 0.5;

export default async (page, bridge, mark) => {
  await page.evaluate(([ids]) => {
    const hide = new Set(ids);
    window.__hideTick = setInterval(() => { const nb = window.npcWorldBubbles; if (!nb || !nb.bubbles) return; for (const [id, bb] of nb.bubbles.entries()) { const b = bb && bb.box; if (!b || b.__t22 || !hide.has(id)) continue; b.__t22 = true; b.setVisible = function () { this.visible = false; return this; }; b.setAlpha = function () { this.alpha = 0; return this; }; b.visible = false; b.alpha = 0; } }, 20);
    window.__toastHits = [];
    const re = /first layer|held door beat both/i;
    const sweep = (n) => { if (!n || n.nodeType !== 1) return; const t = n.innerText || n.textContent || ''; if (re.test(t)) { n.style.setProperty('display', 'none', 'important'); window.__toastHits.push({ text: t.trim().slice(0, 80) }); } };
    window.__toastObs = new MutationObserver((ms) => { for (const m of ms) { m.addedNodes.forEach(sweep); if (m.type === 'characterData') sweep(m.target.parentElement); } });
    window.__toastObs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }, [[JUN, JO, YUSUF]]);
  const pageT0epoch = await page.evaluate(() => performance.timeOrigin);
  const bw = await watchBubbles(page, mark);
  const ew = watchEvents(page, mark, pageT0epoch);
  const posOf = (id) => page.evaluate((nid) => { { const e = window.npcManager && window.npcManager.getNPC && window.npcManager.getNPC(nid); const sp = e && (e._sprite || e.sprite); if (sp && sp.x != null) return { x: Math.round(sp.x), y: Math.round(sp.y), room: sp.roomId || e.roomId || null, visible: sp.visible }; } for (const room of Object.values(window.rooms || {})) { const s = room.npcs && (room.npcs[nid] || Object.values(room.npcs).find(n => n && (n.npcId === nid || n.id === nid))); if (s) return { x: Math.round(s.x), y: Math.round(s.y), room: s.roomId || null, visible: s.visible }; } return null; }, id).catch(() => null);
  const rectOf = (what) => page.evaluate((w) => {
    const cv = document.querySelector('#game-container canvas') || document.querySelector('canvas'); const cr = cv.getBoundingClientRect();
    const cam = window.game?.scene?.scenes?.[0]?.cameras?.main; const wv = cam ? cam.worldView : { x: 0, y: 0 }; const sx = cam ? cr.width / cam.width : 1, sy = cam ? cr.height / cam.height : 1;
    const scr = (b) => ({ x: Math.round(cr.left + (b.left - wv.x) * sx), y: Math.round(cr.top + (b.top - wv.y) * sy), w: Math.round(b.width * sx), h: Math.round(b.height * sy) });
    if (w === 'reader') { for (const room of Object.values(window.rooms || {})) for (const s of Object.values(room.objects || {})) if (s && (s.scenarioData?.id === 'ca12_badge_reader' || s.objectId === 'ca12_badge_reader')) return { world: { x: Math.round(s.x), y: Math.round(s.y) }, screen: scr(s.getBounds()) }; return null; }
    if (w === 'yusuf') { { const e = window.npcManager && window.npcManager.getNPC && window.npcManager.getNPC('ca12_yusuf_demir'); const sp = e && (e._sprite || e.sprite); if (sp && sp.getBounds) return { world: { x: Math.round(sp.x), y: Math.round(sp.y) }, screen: scr(sp.getBounds()) }; } for (const room of Object.values(window.rooms || {})) { const s = room.npcs && Object.values(room.npcs).find(n => n && (n.npcId === 'ca12_yusuf_demir' || n.id === 'ca12_yusuf_demir')); if (s) return { world: { x: Math.round(s.x), y: Math.round(s.y) }, screen: scr(s.getBounds()) }; } return null; }
    if (w === 'gate') { const g = window.doorGates; const groups = g && (g.groups instanceof Map ? [...g.groups.values()] : Object.values(g.groups || {})); const x = groups && groups[0]; if (!x) return { raw: String(g && Object.keys(g)).slice(0, 120) }; return { cx: x.cx, cy: x.cy, keys: Object.keys(x).slice(0, 14), screen: { x: Math.round(cr.left + (x.cx - 16 - wv.x) * sx), y: Math.round(cr.top + (x.cy - 32 - wv.y) * sy), w: Math.round(32 * sx), h: Math.round(64 * sy) } }; }
    return null;
  }, what).catch(() => null);
  const p0 = (await bridge.getState()).player;
  const reader = await rectOf('reader'), gate = await rectOf('gate'), yusuf = await rectOf('yusuf');
  const dReader = reader ? Math.round(Math.hypot(p0.x - reader.world.x, p0.y - reader.world.y)) : null;
  mark('wait-spot', { room: p0.room, world: { x: Math.round(p0.x), y: Math.round(p0.y) }, distToReaderPx: dReader, outsideYusufRadius60: dReader == null ? null : dReader > 60 });
  mark('reader-rect', reader); mark('gate-rect', gate); mark('yusuf-rect', yusuf);
  mark('start-hold'); mark('frame:wait');
  const gateX = gate && gate.cx ? gate.cx : null;
  const startEpoch = Date.now(); const fresh = (e) => e.epoch >= startEpoch;
  const jun = []; let throughEpoch = null, lastX = null;
  const samp = setInterval(async () => { const p = await posOf(JUN); if (!p) return; jun.push({ t: Date.now(), x: p.x, y: p.y, room: p.room }); lastX = p.x; if (!throughEpoch && gateX != null && p.x < gateX - 24 && jun.some(j => j.x > gateX + 16)) { throughEpoch = Date.now(); mark('jun-through', { x: p.x, y: p.y, room: p.room }); mark('frame:jun-through'); } }, 100);
  // wait for the return approach: a door_gate_opened while Jun is on the lobby side (the first opening, when he leaves the studio, is skipped)
  const t0 = Date.now(); let open = null, junAtOpen = null;
  while (Date.now() - t0 < 90000) {
    const o = ew.log.filter(e => fresh(e) && /door_gate_opened/.test(e.label))[0];
    if (o && !open) { junAtOpen = jun.length ? jun[jun.length - 1] : null; open = o; mark('door_gate_opened:first', { junAtOpen }, o.epoch); }
    if (open && junAtOpen && gateX != null && junAtOpen.x > gateX + 16) break;      // already the return approach
    if (open && ew.log.filter(e => fresh(e) && /door_gate_opened/.test(e.label)).length > 1) { open = ew.log.filter(e => fresh(e) && /door_gate_opened/.test(e.label))[1]; break; }
    if (open && gateX == null) break;                                                    // gate position unknown: take the first opening, read the marks
    await sleep(40);
  }
  if (!open) { clearInterval(samp); await ew.stop(); throw new Error('no door opening seen in 90 s'); }
  mark('gate-open', null, open.epoch); mark('frame:door-open');
  // the tap, Jun's walk through, and the door shutting
  const tt = Date.now();
  while (Date.now() - tt < 30000 && !(ew.log.some(e => fresh(e) && e.epoch >= open.epoch && /door_gate_closed/.test(e.label)) && throughEpoch)) {
    const tap = ew.log.find(e => fresh(e) && /^npc_used_object/.test(e.label) && /jun/i.test(JSON.stringify(e.detail || '') + e.label) && e.epoch >= open.epoch - 8000);
    if (tap && !jun.tapMarked) { jun.tapMarked = true; mark('tap', null, tap.epoch); mark('frame:jun-at-reader'); }
    await sleep(40);
  }
  const closed = ew.log.find(e => fresh(e) && e.epoch >= open.epoch && /door_gate_closed/.test(e.label));
  if (closed) { mark('door_gate_closed', null, closed.epoch); mark('frame:door-shut'); }
  await sleep(1000);
  clearInterval(samp); await bw.drain(); await bw.stop(); await ew.stop();
  const jb = bw.seen.filter(e => e.id === JUN);
  mark('jun-barks', jb.map(e => ({ text: String(e.text).slice(0, 60), t: e.t })));
  mark('jun-track', jun.filter((_, i) => i % 5 === 0).map(j => ({ dt: +((j.t - startEpoch) / 1000).toFixed(1), x: j.x, y: j.y, room: j.room })));
  const TOE = throughEpoch ? (throughEpoch - startEpoch) / 1000 : null, CLS = closed ? (closed.epoch - startEpoch) / 1000 : null;
  mark('window-check', { juntThroughS: TOE, inS: TOE != null ? +(TOE - PRE_S).toFixed(2) : null, outS: TOE != null ? +(TOE - PRE_S + WINDOW_S).toFixed(2) : null, closedS: CLS, closedMarginBeforeOutS: TOE != null && CLS != null ? +((TOE - PRE_S + WINDOW_S) - CLS).toFixed(2) : null, needMarginS: MARGIN_S, pass: TOE != null && CLS != null && (TOE - PRE_S + WINDOW_S) - CLS >= MARGIN_S && CLS > TOE, note: 'slide the in later if closedMargin < 0.5, as long as Jun is still in frame at the in' });
  mark('toast-hidden', { hits: await page.evaluate(() => window.__toastHits || []) });
  mark('end');
  if (!throughEpoch) throw new Error('jun-through never detected (gate x ' + gateX + ', last Jun x ' + lastX + '); read jun-track');
};
