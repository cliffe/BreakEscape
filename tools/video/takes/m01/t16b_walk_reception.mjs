// t16b_walk_reception: the new reception (VDM sign, sofa, sign-in stand). 1 s hold, then the player walks up, then left along the front of the counter towards
// Sarah's counter and stops before her talk icon or any dialogue. No voice, no interaction. Also the series cut's reception shot (W1).
// Entry state: fresh game, briefing flagged as played (player starts in reception).
// Record: BE_SPRITE=vivian_ashby tools/video/takes/run-take.sh m01 t16b_walk_reception "--set briefing_played=true" "--hide-hud --zoom-step 1"
// setup(): move to START off camera. Marks: walk-start, leg:up, leg:left, walk-end.
import { sleep, clearScreen } from '../lib/lib.mjs';
import { keyLegs } from '../lib/walklib.mjs';
import { SPEED, placeAt } from './_pos.mjs';
// SCOUT: from room_m01_reception.json, the column x=244 is clear between the right club chair (x 196..232) and the coffee
// station (x 260..282); the counter's lower edge is y=90. Check in the live room, and that END_Y shows no talk icon.
const SCOUT = { START: { x: 243, y: 276 }, END_Y: 122, END_X: 170 };
export async function setup(page, bridge) {
  await clearScreen(page, bridge, () => {});
  await placeAt(bridge, SCOUT.START.x, SCOUT.START.y);
  await sleep(1200);
}
export default async (page, bridge, mark) => {
  await sleep(1000);
  mark('walk-start', (await bridge.getState()).player);
  await keyLegs(bridge, [['up', SCOUT.END_Y], ['left', SCOUT.END_X]], SPEED, mark);   // two legs: straight up alone is under 1.5 s of walking
  mark('walk-end', (await bridge.getState()).player);
  await sleep(2000);
  if ((await bridge.getState()).dialogue) throw new Error('a dialogue opened during the walk');
};
