// t21b_walk_chair: the new main office. The player walks up, then in a straight line west, and knocks a swivel chair on the
// way (one leg alone is only 1.3 s; the up leg brings the walk to 2 s). Lower chair row on purpose: the camera stays low, so the north wall (whiteboards, post-its, safe) is out of frame.
// Entry state: head-start in main_office_area.
// Record: BE_SPRITE=marcus_hale tools/video/takes/run-take.sh m01 t21b_walk_chair "--start-room main_office_area --set briefing_played=true" "--hide-hud --zoom-step 2"
// Marks: walk-start, leg:up, leg:left, contact (first chair movement), walk-end, linger-end.
import { sleep, clearScreen } from '../lib/lib.mjs';
import { keyLegs } from '../lib/walklib.mjs';
import { SPEED, placeAt } from './_pos.mjs';
// SCOUTED 22 Dec: CHAIR is the lower-left swivel chair (top-left 99,196). The walk starts START_DX px right of its wheel row and
// START_DOWN px below the knock row, feet OFF px below the wheels (off-centre knock). Zoom 2 shows no whiteboard or safe.
const SCOUT = { CHAIR: { x: 99, y: 196 }, START_DX: 89, START_DOWN: 74, OFF: 7, END_X: 56 };
const chairAt = (page) => page.evaluate(({ x, y }) => {
  let best = null, bd = 1e9;
  for (const c of (window.chairs || []).filter(c => c.isSwivelChair)) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } }
  const p = window.player;
  return best ? { x: Math.round(best.x), y: Math.round(best.y), bx: Math.round(best.body.center.x), by: Math.round(best.body.center.y), pdy: Math.round(p.body.center.y - p.y), pdx: Math.round(p.body.center.x - p.x) } : null;
}, SCOUT.CHAIR);
let start = null;
export async function setup(page, bridge) {
  await clearScreen(page, bridge, () => {});
  start = await chairAt(page);
  if (!start) throw new Error('no swivel chair found');
  console.error('SETUP chair', JSON.stringify(start), JSON.stringify(bridge.doorways ? await bridge.doorways('main_office_area') : []));
  await placeAt(bridge, start.bx + SCOUT.START_DX - start.pdx, start.by + SCOUT.OFF - start.pdy + SCOUT.START_DOWN);
  await sleep(1200);
  start = await chairAt(page);
}
export default async (page, bridge, mark) => {
  await sleep(800);
  mark('walk-start', { chair: start, player: (await bridge.getState()).player });
  const watch = (async () => { for (let i = 0; i < 80; i++) { const c = await chairAt(page); if (c && (Math.abs(c.x - start.x) > 2 || Math.abs(c.y - start.y) > 2)) { mark('contact', c); return true; } await sleep(50); } return false; })();
  await keyLegs(bridge, [['up', start.by + SCOUT.OFF - start.pdy], ['left', SCOUT.END_X]], SPEED, mark);
  mark('walk-end', { player: (await bridge.getState()).player, chair: await chairAt(page) });
  if (!(await watch)) throw new Error('the chair never moved');
  await sleep(1500);
  mark('linger-end', await chairAt(page));
  if ((await bridge.getState()).dialogue) throw new Error('a dialogue opened during the walk');
};
