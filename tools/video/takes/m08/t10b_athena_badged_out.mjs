// t10b_athena_badged_out (m08): main_lobby, ATHENA at reception. Greeting > "What have you seen tonight, ATHENA?" > "Nobody has badged out of the building tonight. ..." (the edit keeps sentence 1).
// Entry: new-game m08_the_mole --imports=none --set briefing_played=true
// Record: BE_SPRITE=ngozi_adeyemi tools/video/takes/run-take.sh m08 t10b_athena_badged_out "--imports=none --set briefing_played=true" "--hide-hud --zoom-step 1"
// Marks: interact, conversation-open, choices-shown, choice:*, line, line-start:/line-end:, badged-out-done, hold-end.
import { sleep, clearScreen, watchVoice, setPlayerName } from '../lib/lib.mjs';
import { holdOnLine, playTo } from '../m02/_line.mjs';
const RE = /Nobody has badged out of the building/i;
export async function setup(page, bridge) { await clearScreen(page, bridge, () => {}); await setPlayerName(page); await bridge.moveToNear('receptionist_ai', { timeoutMs: 20000 }); await holdOnLine(page, RE); await sleep(800); }
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark);
  await sleep(1000);
  mark('interact');
  let r = await bridge.interact('receptionist_ai', { timeoutMs: 20000 });
  let w = await bridge.waitForMinigame('person-chat', { timeoutMs: 5000 });
  if (!w || w.ok === false) { r = await bridge.interact('receptionist_ai', { timeoutMs: 20000 }); w = await bridge.waitForMinigame('person-chat', { timeoutMs: 10000 }); }
  if (!w || w.ok === false) throw new Error('person-chat did not open ' + JSON.stringify(r).slice(0, 300));
  mark('conversation-open');
  await playTo(page, bridge, mark, vw, { re: RE, name: 'badged-out', steps: [/What have you seen tonight/i], holdMs: 1200 });
};
