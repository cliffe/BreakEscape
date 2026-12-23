// t12b_maya_line: Maya Chen in her office (dialogue view, portrait, game subtitle bar). Replaces t12 (old line gone). Target:
//   "They're planning to kill people. On purpose." (m01_npc_maya.ink:130, first two sentences; the clip goes on after a gap with
//   the operation's name, so mark the end of "On purpose." from the audio: about 4.41 s into the clip).
// Entry state: head-start in maya_office.
// Record: BE_SPRITE=frank_callahan tools/video/takes/run-take.sh m01 t12b_maya_line "--start-room maya_office --set briefing_played=true" ""
// Path: first meeting 'That's right...' (:71) > 'SAFETYNET sent me' (:109) > lines :125 and :128 (skipped) > the target.
import { sleep, clearScreen, watchVoice, setPlayerName } from '../lib/lib.mjs';
import { runDialogue } from '../lib/dlg.mjs';
import { hideToasts } from './_pos.mjs';
export async function setup(page, bridge) { await clearScreen(page, bridge, () => {}); await setPlayerName(page); await hideToasts(page); await sleep(500); }
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark);
  await sleep(800);
  mark('interact-maya');
  const r = await bridge.interact('maya_chen', { timeoutMs: 20000 });
  mark('interact-result', { ok: r && r.ok, reason: r && r.reason });
  const w = await bridge.waitForMinigame('person-chat', { timeoutMs: 10000 });
  if (!w || w.ok === false) throw new Error('person-chat did not open ' + JSON.stringify(r).slice(0, 300));
  mark('conversation-open');
  await runDialogue(page, bridge, mark, vw, {
    steps: [/^That's right/i, /^SAFETYNET sent me/i],
    targets: [{ name: 'maya_kill', re: /planning to kill people/i }],
    dwellMs: 900, lingerMs: 900,
  });
  await sleep(400);
};
