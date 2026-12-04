// t25_copier_bin (copier, 8.426 s): the spare client list on the copier tray is lifted and dropped into the confidential bin beside the copier, before the 60 s first warning (erb ca16_w2_t_warn1).
// Chips (edit): `LEAVE IT, OR BIN IT?` 0 to 5.0 s, then `INTO THE CONFIDENTIAL BIN`. v36 starts 1.6 s in, over the carry. No warning toast may be in frame.
// Entry state: the corner world beat. setup() (before recording) seeds nothing itself: it presses "Go out to the office" (starts ca16_w2_on and the 60 s clock), enters open_plan and walks to a spot just left of the copier.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t25_copier_bin \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"play\"]} --set kit_quiet=true" "--hide-hud --zoom-step 1"
// Live positions (open_plan, world px): ca16_client_list (846,202), photocopier (864,192), ca16_copier_bin (902,208). The scenario tiles (16.45,6.3 / 18.19,6.5) are not those numbers; the live object list governs.
// HUD: --hide-hud also hides #inventory-container, and inventoryAct needs the tray: setup() removes only that selector from <style id="be-hide-hud">. The tray is therefore in frame (bottom of the screen); it is outside the zoom-2 crop.
// Pacing: pickup about 2.2 s, carry from about 3.4 s, hold at the bin with the item in hand, drop about 6.5 s, end 8.5 s. The drop must be within 40 s of ca16_w2_on or the take throws.
// Camera: followed player is replaced by a fixed scroll (600,1) so the crop is static; zoom-2 crop centre (590, 650) source px (spans x 110-1070, y 380-920): copier, bin and tray above the caption footprint, east wall black bars outside.
// Marks: w2_on (plusS since the press, at start), at-copier, pickup, carry, at-bin, drop, scene (screen px of list, copier, bin, player; crop centre), frame:tray, frame:carry, frame:drop, end.
import { sleep, prepare, openKiosk, buttons, spriteCheck } from './_ca16.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';

const START = [770, 214];       // world px, left of the list
const LIMIT_S = 40;
const CAM = [600, 1];          // fixed camera scroll (world px): copier and bin sit left of the room's east wall, no black bars inside the zoom-2 crop (centre (590, 650) source px)

const scene = (page) => page.evaluate(() => {
  const c = window.game.cameras.main; const z = c.zoom;
  const toS = (x, y) => [Math.round((x - c.scrollX) * z * (1920 / (c.width * z))), Math.round((y - c.scrollY) * z * (1080 / (c.height * z)))];
  const o = window.rooms.open_plan.objects; const out = { cam: { sx: Math.round(c.scrollX), sy: Math.round(c.scrollY), z, w: c.width, h: c.height }, player: [Math.round(window.player.x), Math.round(window.player.y)], playerScr: toS(window.player.x, window.player.y) };
  for (const [k, id] of [['list', 'ca16_client_list'], ['copier', 'open_plan_photocopier1_59'], ['bin', 'ca16_copier_bin']]) { const s = o[id]; if (s) out[k] = { w: [Math.round(s.x), Math.round(s.y)], s: toS(s.x, s.y), visible: s.visible }; }
  return out;
}).catch(() => null);

const gl = async (bridge) => ((await bridge.getState()).globals || {});

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g0 = await gl(bridge);
  if (g0.ca16_w2_live === true) throw new Error('entry state wrong: ca16_w2_live already set; retake on a fresh game');
  // un-hide the inventory tray only (inventoryAct needs it)
  await page.evaluate(() => { const st = document.getElementById('be-hide-hud'); if (st) st.textContent = st.textContent.replace('#inventory-container,', ''); });
  await openKiosk(page, bridge, () => {});
  if (!(await waitSel(page, '.epr-look-up', 10000))) throw new Error('step-away panel never showed; buttons ' + JSON.stringify(await buttons(page)));
  await sleep(500);
  await pressSel(page, '.epr-look-up');
  await page.evaluate(() => { window.__t25_w2 = Date.now(); });
  await sleep(1200);
  const r = await bridge.enterRoom('open_plan', { timeoutMs: 40000 });
  if (!r || r.ok === false) throw new Error('enterRoom open_plan failed ' + JSON.stringify(r));
  const mv = await bridge.moveTo(START[0], START[1], { timeoutMs: 30000 });
  await sleep(500);
  await page.evaluate(([sx, sy]) => { const c = window.game.cameras.main; c.stopFollow(); c.setScroll(sx, sy); }, CAM);
  await sleep(300);
  const st = await bridge.getState();
  if (Math.hypot(st.player.x - START[0], st.player.y - START[1]) > 50) throw new Error('did not reach the start spot: ' + JSON.stringify([st.player, mv]).slice(0, 200));
}

export default async (page, bridge, mark) => {
  await spriteCheck(page, mark);
  const since = () => page.evaluate(() => +((Date.now() - window.__t25_w2) / 1000).toFixed(2));
  const g = await gl(bridge);
  mark('w2_on', { plusS: await since(), on: g.ca16_w2_on, live: g.ca16_w2_live, list_to: g.ca16_list_to });
  if (g.ca16_list_to !== '') throw new Error('list already moved: ' + g.ca16_list_to);
  const t0 = Date.now(); const at = (ms) => { const w = t0 + ms - Date.now(); return w > 0 ? sleep(w) : null; };
  mark('at-copier', { scene: await scene(page) });
  mark('frame:tray');
  await at(1300);
  const pk = await bridge.interact('ca16_client_list', { timeoutMs: 20000 });
  await sleep(500);
  let inv = (await bridge.getState()).inventory.map(x => x.name);
  mark('pickup', { ok: pk && pk.ok, inv, plusS: await since(), list_to: (await gl(bridge)).ca16_list_to });
  if (!inv.some(n => /client list/i.test(n))) throw new Error('client list not in inventory ' + JSON.stringify([inv, pk]).slice(0, 200));
  await at(3000);
  mark('carry', { plusS: await since() });
  await bridge.moveTo(884, 214, { timeoutMs: 15000 });
  mark('at-bin', { scene: await scene(page), labels: await page.evaluate(() => [...document.querySelectorAll('.receptacle-label-layer *')].map(e => (e.innerText || '').trim()).filter(Boolean)) });
  mark('frame:carry');
  await at(5900);
  let d = await bridge.inventoryAct('Client list', 'Put in');
  if (!d || d.ok === false) d = await bridge.inventoryAct('Client list (spare copy)', 'Put in');
  await sleep(500);
  const g2 = await gl(bridge);
  mark('drop', { ok: d && d.ok, r: JSON.stringify(d).slice(0, 200), list_to: g2.ca16_list_to, plusS: await since() });
  if (g2.ca16_list_to !== 'waste') throw new Error('drop did not set ca16_list_to=waste: ' + g2.ca16_list_to);
  if ((await since()) > LIMIT_S) throw new Error('drop later than ' + LIMIT_S + ' s after ca16_w2_on');
  const toast = await page.evaluate(() => /Someone will be along to the copier/i.test(document.body.innerText));
  if (toast) throw new Error('warning toast in frame');
  mark('frame:drop');
  mark('scene', await scene(page));
  await at(8500);
  mark('end', { plusS: await since() });
};
