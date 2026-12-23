// t17b_ghost_call (m02): Ghost's hooded video call to "Don't waste the effort on the hood. No name tonight, no face." (voiced, masked in the clip: no FX pass).
// SPOILER STOP: the target line is held; the offer ("standing at the recovery console", decryption keys) must never appear; no choice is picked.
// Entry: new-game m02_ransomed_trust --start-room server_room --set restore_manifest_obtained=true
// Record: BE_SPRITE=female_hacker_hood_v2 tools/video/takes/run-take.sh m02 t17b_ghost_call "--start-room server_room --set restore_manifest_obtained=true" "--hide-hud --zoom-step 1"
// Marks: interact, call-open, line, line-start:/line-end:, hood-done, hold-end.
import { sleep, clearScreen, watchVoice, setPlayerName } from '../lib/lib.mjs';
import { holdOnLine, playTo } from './_line.mjs';
const RE = /waste the effort on the hood/i;
export async function setup(page, bridge) { await clearScreen(page, bridge, () => {}); await setPlayerName(page); await bridge.moveToNear('hospital_recovery_console', { timeoutMs: 20000 }).catch(() => {}); await holdOnLine(page, RE); await sleep(800); }
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark);
  await sleep(1000);
  mark('interact');
  const r = await bridge.interact('hospital_recovery_console', { timeoutMs: 20000 });
  const w = await bridge.waitForMinigame('person-chat', { timeoutMs: 10000 });
  if (!w || w.ok === false) throw new Error('video call did not open ' + JSON.stringify(r).slice(0, 300));
  mark('call-open');
  await playTo(page, bridge, mark, vw, { re: RE, name: 'hood', holdMs: 5500, forbid: /standing at the recovery console|decryption keys|Upload them|Ghost's Keys/i });
  await sleep(300);
};
