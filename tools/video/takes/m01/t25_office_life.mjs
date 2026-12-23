// t25_office_life (optional): the new main office with staff going about their routines. HUD hidden, the player stands still low
// in the room so the north wall (whiteboards, post-its, safe) is out of frame. No voice target, no interaction.
// Entry state: head-start in main_office_area.
// Record: BE_SPRITE=harjit_singh tools/video/takes/run-take.sh m01 t25_office_life "--start-room main_office_area --set briefing_played=true" "--hide-hud --zoom-step 2"
// setup(): move to STAND, then wait WAIT_MS for routines to start. Marks: hold-start, hold-end.
import { sleep, clearScreen } from '../lib/lib.mjs';
import { placeAt } from './_pos.mjs';
// SCOUTED 22 Dec: STAND is between the two lower desk blocks, by the cooler. About 35 s after placement both seated staff get
// up, walk to the cooler, chat (small talk bubbles) and are back by about 65 s; WAIT_MS and HOLD_MS cover that round trip.
const SCOUT = { STAND: { x: 160, y: 222 }, WAIT_MS: 28000, HOLD_MS: 24000 };
export async function setup(page, bridge) {
  await clearScreen(page, bridge, () => {});
  await placeAt(bridge, SCOUT.STAND.x, SCOUT.STAND.y);
  await sleep(SCOUT.WAIT_MS);
  await clearScreen(page, bridge, () => {});
}
export default async (page, bridge, mark) => {
  mark('hold-start', (await bridge.getState()).player);
  await sleep(SCOUT.HOLD_MS);
  mark('hold-end');
  if ((await bridge.getState()).dialogue) throw new Error('a dialogue opened during the hold');
};
