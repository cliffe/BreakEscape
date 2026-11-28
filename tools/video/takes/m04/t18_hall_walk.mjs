// t18_hall_walk (m04), keyless: walking shot for the LtH game trailer (owner r7: the 0:06 walk cut goes through the battery hall).
// The agent walks east along the top aisle of Battery Hall 1, past the racks, stopping short of the Hall 2 door; nothing is opened.
// Entry state: new-game.rb m04_critical_failure --imports=none --start-room battery_hall_1 --set briefing_played=true --set cipher_walked=true
// Record: BE_SPRITE=mei_lin_chow tools/video/takes/run-take.sh m04 t18_hall_walk "<same flags>" "--hide-hud --zoom-step 1"
// Marks: walk-start, leg:*, walk-end, linger-end. Run 1: spawn (320,160); the Hall 2 door is at about x 590 on the top aisle (y ~71) and a bin blocks
// the aisle at x ~498, so the walk runs along the top aisle from x 170 to 460, past the right-hand rack block.
import { sleep, clearScreen } from '../lib/lib.mjs';
import { keyLegs } from '../lib/walklib.mjs';
const FROM_X = 170, TO_X = 460, AISLE_Y = 72;
export async function setup(page, bridge) {
  await clearScreen(page, bridge, () => {});
  const s0 = await bridge.getState();
  console.error('SPAWN', JSON.stringify(s0.player), 'NEARBY', JSON.stringify((s0.nearby || []).map((n) => [n.id, Math.round(n.x), Math.round(n.y)]).slice(0, 16)));
  const m = await bridge.moveTo(FROM_X, AISLE_Y, { timeoutMs: 20000 });
  console.error('START', JSON.stringify(m).slice(0, 200), JSON.stringify((await bridge.getState()).player));
  await sleep(1500);
};
export default async (page, bridge, mark) => {
  await sleep(1000);
  const s = await bridge.getState();
  mark('walk-start', { player: s.player });
  await keyLegs(bridge, [['right', TO_X]], 145, mark);
  mark('walk-end', { player: (await bridge.getState()).player });
  await sleep(1500);
  if ((await bridge.getState()).activeMinigame) throw new Error('a minigame opened on the walk');
  mark('linger-end');
};
