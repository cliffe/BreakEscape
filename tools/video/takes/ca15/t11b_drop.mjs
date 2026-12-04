// t11b_drop: beats 9a and 9b of the ca15 r11 trailer. The t11 opening ("Drop the stick", Nilesh gives the stick, "On it."), the learner walks into the open-plan and
// drops the unlabelled stick by the kettle ("Drop here"), Joanne finds it, walks to her PC and says "I'll just plug it in and see whose it is." (erb :1614).
// Differences from t11: Joanne's speech bubble is LEFT VISIBLE and logged (M11: box, text height, whole line, on-time, per aspect); the kettle pair's chatter is off
// (chattiness 0 on Joanne and Niamh from the start); the walk starts where the camera has settled and is timed (>= 2.4 s before the menu); no HUD fiddling, no session-note
// wait; the menu header must read "Unlabelled USB stick" (assert); no click-path line or ring marker (moveTo pointer:false).
// Entry state: a fresh game from the normal start (training_room). setup() plays the picks off camera (as t11). No globals set.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca15_shadow_it t11b_drop "" "--hide-hud --zoom-step 1"
// Pass 2 (default, the intended 9b): no hold; the PC line fires, hold 4.0 s after it. Pass 1 (the find, the fallback): env T11B_PASS=1 - asserts the erb :1596 bark text and
//   holds 4.2 s after it; HOLDING JOANNE AT THE KETTLE IS NOT SCRIPTED (needs a follow-up: nothing in the code pauses the carry to the PC).
// Edit windows: 9a in = drop_land - 3.03, out + 4.42. 9b (pass 2) in = pc_line - 0.05, out + 3.16. (pass 1) in = find_line - 0.05, out + 3.16.
// Marks: player-sprite, lookup, line87_start/end, chosen_on_it, needs_forced, door_through, walk_start, walk_end, menu_open, menu-header, drop_click, drop_land, cam-settle,
//   picked_up, find_line (bubble text, bubble-measure), walk_to_pc, pc_line (bubble-measure with fits), stick-check, frame:pc_line+0.5, hold-end, end.
import { sleep, prepare, toWorldBeatPanel, pressButton, checkSprite, watchBubbles, watchTts } from './_ca15.mjs';
import { pressSel } from '../_stepaway.mjs';
import { J, N, ORIGIN, KETTLE_STAND, setChattiness, bubbleInfo, spriteBox, fitPerAspect, assertNoWording, hudNoise, npcPos } from './_kettle.mjs';
import { watchVoice, awaitChoice, setPlayerName } from '../lib/lib.mjs';
import { triggerNeed, camState } from '../lib/camlib.mjs';

const STAND = { x: ORIGIN.x + 12.4 * 32, y: ORIGIN.y + 6.3 * 32 };
const FIND = "Someone's dropped a memory stick. Whose is this?", PCLINE = "I'll just plug it in and see whose it is.";
const PASS1 = process.env.T11B_PASS === '1';

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const a = await bridge.enterRoom('open_plan', { timeoutMs: 20000 });
  if (!a || !a.ok) throw new Error('preload: could not enter open_plan ' + JSON.stringify(a).slice(0, 200));
  await sleep(800);
  const b = await bridge.enterRoom('training_room', { timeoutMs: 20000 });
  if (!b || !b.ok) throw new Error('preload: could not return to training_room ' + JSON.stringify(b).slice(0, 200));
  await sleep(500);
  await setChattiness(page, [J, N], 0);
  await toWorldBeatPanel(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (Object.keys(g).some(k => /^ca15_drop_/.test(k) && g[k] === true)) throw new Error('entry state wrong: a ca15_drop_ global is already set');
}

const pl = (page) => page.evaluate(() => [Math.round(window.player.x), Math.round(window.player.y)]);
const globals = async (bridge) => (await bridge.getState()).globals || {};
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const objBox = (page, id) => page.evaluate((id) => {
  const s = window.npcNeedsSystem; const o = s.world.getObject(id); const sc = window.player.scene; if (!o) return null;
  const cam = sc.cameras.main, z = cam.zoom, wv = cam.worldView; const sp = (o.getBounds ? o : (o.sprite && o.sprite.getBounds ? o.sprite : null));
  const raw = { x: o.x, y: o.y, keys: Object.keys(o).slice(0, 14) };
  if (!sp) return { raw };
  const b = sp.getBounds(); return { raw: { x: Math.round(sp.x), y: Math.round(sp.y), vis: sp.visible }, x0: Math.round((b.x - wv.x) * z), y0: Math.round((b.y - wv.y) * z), x1: Math.round((b.x + b.width - wv.x) * z), y1: Math.round((b.y + b.height - wv.y) * z) };
}, id);

export default async (page, bridge, mark) => {
  await setPlayerName(page, mark);
  watchTts(page, mark);
  const vw = await watchVoice(page, mark);
  const bw = await watchBubbles(page, mark);
  const cams = []; const camTimer = setInterval(() => { camState(page).then(c => { if (c) cams.push({ t: Date.now(), x: c.scrollX, y: c.scrollY }); }).catch(() => {}); }, 100);
  await checkSprite(page, mark);
  await page.evaluate(() => { const s = document.createElement('style'); s.id = 'be-t11-hide-choices'; s.textContent = '.person-chat-choices-container{visibility:hidden !important}'; document.head.appendChild(s); });
  await sleep(1500);
  mark('lookup'); await pressSel(page, '.epr-look-up');
  const l87 = await vw.waitForLine(/Leave it next door/i, 60000);
  if (!l87) throw new Error('line 87 never voiced; heard: ' + JSON.stringify(vw.lines.map(x => x.text)));
  mark('line87_start', { text: l87.text }, l87.start); mark('line87_end', { durMs: l87.durMs }, l87.end);
  await sleep(Math.max(0, l87.end + 2000 - Date.now()));
  await page.evaluate(() => { const s = document.getElementById('be-t11-hide-choices'); if (s) s.remove(); });
  await awaitChoice(bridge, 30000); await sleep(900);
  const c = await bridge.minigame.choose(/^On it/); mark('chosen_on_it', { ok: c && c.ok });
  if (!c || !c.ok) throw new Error('On it. not chosen: ' + JSON.stringify(c));
  const nj = await triggerNeed(page, J, 'caffeine', 10), nn = await triggerNeed(page, N, 'caffeine', 10);
  mark('needs_forced', { j: nj, n: nn, jp: await npcPos(page, J), np: await npcPos(page, N) });
  await sleep(1200);
  for (let i = 0; i < 8; i++) { const s = await bridge.getState(); if (!s.dialogue && !s.activeMinigame) break; await bridge.minigame.close().catch(() => {}); await sleep(600); }
  if ((await globals(bridge)).ca15_drop_given !== true) throw new Error('ca15_drop_given not set after On it.');
  await sleep(800);

  // Into the room, let the camera settle, then the timed walk to the drop spot.
  const w0 = Date.now();
  const e = await bridge.enterRoom('open_plan', { timeoutMs: 20000 });
  mark('door_through', { ok: e && e.ok, ms: Date.now() - w0, p: await pl(page) });
  if (!e || !e.ok) throw new Error('enterRoom open_plan failed ' + JSON.stringify(e).slice(0, 200));
  await sleep(2500);
  const c0 = await camState(page); mark('cam-settle', { cam: c0 });
  mark('walk_start', { p: await pl(page) }); const ws = Date.now();
  let m = await bridge.moveTo(STAND.x, STAND.y, { timeoutMs: 20000, pointer: false });
  for (let i = 0; i < 3; i++) { const q = await pl(page); if (Math.hypot(q[0] - STAND.x, q[1] - (STAND.y - 32)) < 24) break; mark('walk_retry', { p: q }); m = await bridge.moveTo(STAND.x, STAND.y, { timeoutMs: 15000, pointer: false }); }
  const sp = await pl(page);
  mark('walk_end', { ok: m && m.ok, walkMs: Date.now() - ws, p: sp, kettleDist: Math.round(dist({ x: sp[0], y: sp[1] + 32 }, KETTLE_STAND)), jp: await npcPos(page, J), np: await npcPos(page, N) });
  const walkMs = Date.now() - ws;

  // The bridge refuses a tray item that is hidden (item-off-screen under --hide-hud), as in t11: show the inventory bar (same override as t11 hudInvOn), mark it.
  mark('hud_inv_on', { ok: await page.evaluate(() => { const e = document.getElementById('be-hide-hud'); if (!e) return false; e.textContent = e.textContent.replace('#inventory-container,', '') + '#inventory-container{justify-content:center !important}'; return true; }) });
  await sleep(300);
  const o = await bridge.openInventoryItem('ca15_red_stick');
  if (!o || !o.ok || !o.menu) throw new Error('stick menu did not open ' + JSON.stringify(o).slice(0, 240));
  mark('menu_open'); const tMenu = Date.now();
  const hdr = await page.evaluate(() => { const m = document.getElementById('be-interaction-menu'); const h = m && (m.querySelector('.be-im-header, .be-im-title, header, h3, h4') || m.firstElementChild); return { header: h ? (h.innerText || '').trim().slice(0, 60) : null, all: m ? (m.innerText || '').trim().slice(0, 120) : null }; });
  mark('menu-header', hdr);
  if (!/Unlabelled USB stick/i.test((hdr.all || '') + (hdr.header || ''))) throw new Error('menu header does not read "Unlabelled USB stick": ' + JSON.stringify(hdr));
  await sleep(700); mark('drop_click');
  const d = await page.evaluate(() => {
    const b = [...document.querySelectorAll('#be-interaction-menu .be-im-item')].find(x => /drop here/i.test(x.innerText));
    if (!b) return { ok: false, reason: 'no drop entry' };
    if (b.getAttribute('aria-disabled') === 'true') return { ok: false, reason: 'disabled' };
    b.click(); return { ok: true };
  });
  if (!d.ok) throw new Error('Drop here failed: ' + d.reason);
  const dt0 = Date.now(); let landed = false;
  while (Date.now() - dt0 < 6000) { const g = await globals(bridge); if (g.ca15_drop_dropped === true) { landed = true; break; } await sleep(50); }
  if (!landed) throw new Error('drop never landed');
  const tLand = Date.now(); mark('drop_land', { p: await pl(page), menuToLandMs: tLand - tMenu });
  // camera: any movement from drop_land - 3.8 s to now?
  const pre = cams.filter(x => x.t >= tLand - 3800); const mv = pre.length ? Math.max(...pre.map(x => Math.abs(x.x - pre[0].x) + Math.abs(x.y - pre[0].y))) : null;
  mark('cam-settled-check', { samples: pre.length, maxScrollDelta: mv, walkMs, walkOkFor9a: walkMs >= 2400 });

  // 9a/9b: wait for the find bark and the PC line; log Joanne's bubble each time.
  let found = false, tFound = 0, pcSeen = false, tPc = 0, measuredFind = false, measuredPc = false, pcAt = 0, stickChecked = false, framed = false;
  const T_END = Date.now() + 110000; const noise = [];
  while (Date.now() < T_END) {
    const now = Date.now(); const g = await globals(bridge);
    if (!found && g.ca15_drop_found === true) { found = true; tFound = now; mark('picked_up', { jp: await npcPos(page, J) }); }
    const bi = await bubbleInfo(page, J);
    const txt = bi && bi.says ? String(bi.line || bi.page || '') : '';
    if (bi && bi.says && /Someone's dropped/i.test(txt) && !measuredFind && bi.visible) {
      measuredFind = true; const at = (bw.seen.find(b => /Someone's dropped/i.test(b.text)) || {}).t || now; mark('find_line', { text: txt }, at);
      await sleep(150); const bi2 = await bubbleInfo(page, J); const jb = await spriteBox(page, J);
      mark('bubble-measure-find', { bubble: bi2, joanne: jb, fits: fitPerAspect([jb], bi2 && bi2.box, bi2 && bi2.textH), wholeLine: !!bi2 && bi2.pages === 1 && /Someone's dropped a memory stick\. Whose is this\?/.test(String(bi2.line || '')) });
      if (PASS1) { if (txt.replace(/\s+/g, ' ').trim() !== FIND) throw new Error('find bark text differs from erb :1596: ' + txt); }
    }
    if (bi && bi.says && /plug it in/i.test(txt) && !measuredPc && bi.visible) {
      measuredPc = true; pcAt = (bw.seen.find(b => /plug it in/i.test(b.text)) || {}).t || now; mark('pc_line', { text: txt }, pcAt); tPc = now;
      if (txt.replace(/\s+/g, ' ').trim() !== PCLINE) throw new Error('PC bark text differs from erb :1614: ' + txt);
      await sleep(150); const bi2 = await bubbleInfo(page, J); const jb = await spriteBox(page, J); const pcb = await objBox(page, 'ca15_ops_pc');
      mark('bubble-measure-pc', { bubble: bi2, joanne: jb, pc: pcb, fits: fitPerAspect([jb, pcb && pcb.x0 !== undefined ? pcb : null], bi2 && bi2.box, bi2 && bi2.textH), fitsJoanneOnly: fitPerAspect([jb], bi2 && bi2.box, bi2 && bi2.textH), wholeLine: !!bi2 && bi2.pages === 1 && String(bi2.line || '').replace(/\s+/g, ' ').trim() === PCLINE });
    }
    if (measuredPc && !stickChecked && now - pcAt >= 1000) { stickChecked = true; mark('stick-check', { stick: await objBox(page, 'ca15_red_stick'), jp: await npcPos(page, J), pc: await objBox(page, 'ca15_ops_pc'), globals: { found: g.ca15_drop_found, used: g.ca15_drop_used } }); }
    if (measuredPc && !framed && now - pcAt >= 500) { framed = true; mark('frame:pc_line+0.5'); }
    const hud = await hudNoise(page); if (hud.toasts.length || hud.objectives) noise.push({ t: +((now - tLand) / 1000).toFixed(1), ...hud });
    await assertNoWording(page).catch(e => { noise.push({ wording: String(e.message).slice(0, 120) }); });
    if (measuredPc && now - pcAt >= 4000) break;
    if (PASS1 && measuredFind && now - tFound >= 6000) break;
    await sleep(60);
  }
  clearInterval(camTimer); await vw.stop(); await bw.stop();
  mark('hud-noise', { noise: noise.slice(0, 12), count: noise.length });
  if (!PASS1 && !measuredPc) throw new Error('PC line never fired (found ' + found + ', measuredFind ' + measuredFind + ')');
  if (!found) throw new Error('stick never picked up');
  mark('end');
};
