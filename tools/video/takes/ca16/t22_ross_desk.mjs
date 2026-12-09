// t22_ross_desk (desk_seat, 5.056 s, drop about 3.2 s in): you are Ross at his desk. Lift "USB stick (account notes)" and drop it in "Ross's box"; the handover folder is in frame.
// Entry state (the Ross's-desk world beat after `mistake`): the kiosk's step-away panel offers "Be Ross for a minute" (.epr-look-up); it sets ca16_w1_live and the Ross costume and the player walks into open_plan.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t22_ross_desk \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\"]}" "--hide-hud --zoom-step 1"
// HUD: --hide-hud hides #inventory-container, so the item's menu ("Put in Ross's box") cannot be reached; the take removes that one selector from <style id="be-hide-hud"> after load. The objectives panel and task tracker stay hidden.
// Craig's world bubble ("Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it.") shows 1.5 s after entering open_plan as Ross: the take waits for it to clear before `frame:hold`, and marks it (bubble-start/end).
// "I'm done out there" is never pressed (t23 does that, off the shot). Never on screen: task tracker, "I'm done out there".
// Marks: look_up, entered, desk (player spot), craig_bubble_start/end, hud-inventory-on, item_in_hand, box_label, frame:hold (stick in hand, label shown), drop, frame:dropped, scene (screen px of stick, box, folder), end.
import { sleep, prepare, openKiosk, buttons, spriteCheck } from './_ca16.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.ca16_w1_live === true || g.ca16_ross_usb_to) throw new Error('entry state wrong: the Ross beat is already live; retake on a fresh game');
}

// World positions from the scenario (open_plan, px); screen px (1920x1080) are computed from the main camera. Objects that are hidden or in the tray are still listed by their desk spot.
const SPOTS = { ca16_ross_usb: [400, 137], ca16_ross_box: [464, 150], ca16_handover_folder: [464, 109], mug: [370, 123] };
const objs = (page) => page.evaluate((SPOTS) => {
  const c = window.game.cameras.main; const o = {};
  for (const [id, [x, y]] of Object.entries(SPOTS)) o[id] = { w: [x, y], s: [Math.round((x - c.scrollX) * 3), Math.round((y - c.scrollY) * 3)] };
  return { cam: [Math.round(c.scrollX), Math.round(c.scrollY)], player: [Math.round(window.player.x), Math.round(window.player.y)], playerScr: [Math.round((window.player.x - c.scrollX) * 3), Math.round((window.player.y - c.scrollY) * 3)], o };
}, SPOTS).catch(() => null);

export default async (page, bridge, mark) => {
  await spriteCheck(page, mark);
  // the HUD-hide style hides the inventory tray; bring the tray back only (objectives and tracker stay hidden)
  const fixed = await page.evaluate(() => { const st = document.getElementById('be-hide-hud'); if (!st) return null; const before = st.textContent.length; st.textContent = st.textContent.replace('#inventory-container,', ''); return before - st.textContent.length; });
  mark('hud-inventory-on', { removedChars: fixed });
  await openKiosk(page, bridge, mark);
  if (!(await waitSel(page, '.epr-look-up', 10000))) throw new Error('step-away panel never showed; buttons ' + JSON.stringify(await buttons(page)));
  await sleep(500); mark('look_up'); await pressSel(page, '.epr-look-up'); await sleep(1500);
  const r = await bridge.enterRoom('open_plan', { timeoutMs: 40000 });
  const tEnter = Date.now(); mark('entered', { ok: r && r.ok !== false });
  // Craig's bubble: log its start and wait for it to clear (the framed hold must not carry it)
  await page.evaluate(() => { window.__ch = []; const o = new Map(); window.__chw = setInterval(() => { const wb = window.npcWorldBubbles; if (!wb) return; const ep = performance.timeOrigin + performance.now(); const cur = new Map(); for (const [id, l] of wb.chatterShown) cur.set(id, l); if (wb.says) for (const [id, st] of wb.says) cur.set(id, (st.pages || []).join(' ')); for (const [id, l] of cur) if (o.get(id) !== l) { o.set(id, l); window.__ch.push({ t: ep, type: 'start', id, l }); } for (const id of [...o.keys()]) if (!cur.has(id)) { window.__ch.push({ t: ep, type: 'end', id, l: o.get(id) }); o.delete(id); } }, 30); });
  const chat = () => page.evaluate(() => (window.__ch || []).slice()).catch(() => []);
  // stand at the desk: between the stick (400,137), the box (464,150) and the folder (464,109)
  const mv = await bridge.moveTo(436, 168, { timeoutMs: 20000 }).catch(e => ({ err: String(e).slice(0, 100) }));
  mark('desk', { mv: JSON.stringify(mv).slice(0, 120), pos: await objs(page) });
  // wait for the bubble (up to 6 s after entering) and then for it to clear
  let b = null; const tw = Date.now();
  while (Date.now() - tw < 6000 && !b) { b = (await chat()).find(x => x.type === 'start' && /Leaving do's at six/.test(x.l)); await sleep(50); }
  if (b) { mark('craig_bubble_start', { l: b.l }, b.t); }
  let bEnd = null; const te = Date.now();
  while (b && Date.now() - te < 14000 && !bEnd) { bEnd = (await chat()).find(x => x.type === 'end' && x.id === b.id && x.t >= b.t); await sleep(50); }
  if (b && !bEnd) throw new Error('Craig bubble never cleared');
  if (b) mark('craig_bubble_end', { shownS: +((bEnd.t - b.t) / 1000).toFixed(2) }, bEnd.t);
  await sleep(800);
  // lift the stick
  mark('frame:before'); await sleep(500);
  const near = (await bridge.getState()).nearby.filter(n => n.inRange).map(n => n.id); mark('in-range', { near });
  mark('pickup_start');
  const it = await bridge.interact('ca16_ross_usb'); await sleep(700);
  const inv = await page.evaluate(() => (window.inventory && window.inventory.items || []).map(i => i.scenarioData && i.scenarioData.name).filter(Boolean)).catch(() => null);
  const g = (await bridge.getState()).globals || {};
  mark('item_in_hand', { ok: it && it.ok !== false, to: g.ca16_ross_usb_to, inv });
  if (g.ca16_ross_usb_to !== 'held') throw new Error('the stick is not held: ' + JSON.stringify({ to: g.ca16_ross_usb_to, it: JSON.stringify(it).slice(0, 160) }));
  await sleep(300);
  let lab = [];
  for (let i = 0; i < 40 && !(lab.some(l => /Ross's box/i.test(l.t)) && lab.some(l => /handover folder/i.test(l.t))); i++) {
    lab = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().width > 0 && /^(Ross's box|the handover folder|IT and security returns|confidential waste)$/i.test((e.innerText || '').trim()) && ![...e.children].length).map(e => { const r = e.getBoundingClientRect(); return { t: e.innerText.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })).catch(() => []);
    await sleep(100);
  }
  if (!lab.some(l => /Ross's box/i.test(l.t)) || !lab.some(l => /handover folder/i.test(l.t))) throw new Error('receptacle labels missing: ' + JSON.stringify(lab));
  mark('box_label', { labels: lab });
  mark('scene', await objs(page));
  await sleep(1000); mark('frame:hold'); await sleep(500);
  mark('drop');
  const d = await bridge.inventoryAct('USB stick', 'Put in Ross'); await sleep(900);
  const g2 = (await bridge.getState()).globals || {};
  mark('dropped', { ok: d && d.ok, to: g2.ca16_ross_usb_to, r: JSON.stringify(d).slice(0, 160) });
  if (g2.ca16_ross_usb_to !== 'box') throw new Error('the stick did not land in the box: ' + JSON.stringify({ to: g2.ca16_ross_usb_to, d }));
  mark('frame:dropped'); await sleep(1000);
  await page.evaluate(() => clearInterval(window.__chw));
  mark('end');
};
