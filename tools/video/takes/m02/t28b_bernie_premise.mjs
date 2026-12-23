// t28b_bernie_premise (m02): Bernie Nwosu at reception (dialogue view). The t28 path with the reworded, voiced line:
// opening lines > "I'm the security consultant Dr. Kim called in..." > "Ward 3's monitoring is down. The nurses are watching those patients by hand." Stop on it.
// Entry: fresh game, no flags (reception_lobby is the start room).   Record: BE_SPRITE=male_hacker_hood_v2 tools/video/takes/run-take.sh m02 t28b_bernie_premise "" ""
// Marks: interact, conversation-open, choices-shown, choice:*, line, line-start:/line-end:, premise-done, hold-end.
import { sleep, clearScreen, watchVoice, setPlayerName } from '../lib/lib.mjs';
import { holdOnLine, playTo } from './_line.mjs';
const RE = /Ward 3.s monitoring is down/i;
export async function setup(page, bridge) { await clearScreen(page, bridge, () => {}); await setPlayerName(page); await holdOnLine(page, RE); await sleep(500); }
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark);
  await sleep(1000);
  mark('interact');
  let r = await bridge.interact('receptionist', { timeoutMs: 20000 });
  let w = await bridge.waitForMinigame('person-chat', { timeoutMs: 5000 });
  if (!w || w.ok === false) { r = await bridge.interact('receptionist', { timeoutMs: 20000 }); w = await bridge.waitForMinigame('person-chat', { timeoutMs: 10000 }); }
  if (!w || w.ok === false) throw new Error('person-chat did not open ' + JSON.stringify(r).slice(0, 300));
  mark('conversation-open');
  await playTo(page, bridge, mark, vw, { re: RE, name: 'premise', steps: [/^I'm the security consultant Dr\. Kim called in/i], holdMs: 1200, forbid: /Convince me/i });
};
