// t13b_sarah_line: Sarah O'Brien at reception (dialogue view, new reception background). Same line as t13. Target:
//   "Next thing you know, HR calls her in and she's gone." (4.18 s, m01_npc_sarah.ink:179)
// Entry state: fresh game, briefing flagged as played so the cutscene does not open.
// Record: BE_SPRITE=ngozi_adeyemi tools/video/takes/run-take.sh m01 t13b_sarah_line "--set briefing_played=true" ""
// Path: 'Thanks. I'm here to audit...' (:39) > hub 'I noticed the manager's office...' (:81) > 'That sounds suspicious' (:175).
// The "Influence" toast that overlapped t13's target is hidden.
import { sleep, clearScreen, watchVoice, setPlayerName } from '../lib/lib.mjs';
import { runDialogue } from '../lib/dlg.mjs';
import { hideToasts } from './_pos.mjs';
export async function setup(page, bridge) { await clearScreen(page, bridge, () => {}); await setPlayerName(page); await hideToasts(page); await sleep(500); }
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark);
  await sleep(800);
  mark('interact-sarah');
  const r = await bridge.interact('sarah_obrien', { timeoutMs: 20000 });
  mark('interact-result', { ok: r && r.ok, reason: r && r.reason });
  const w = await bridge.waitForMinigame('person-chat', { timeoutMs: 10000 });
  if (!w || w.ok === false) throw new Error('person-chat did not open ' + JSON.stringify(r).slice(0, 300));
  mark('conversation-open');
  await runDialogue(page, bridge, mark, vw, {
    steps: [/^Thanks\. I'm here to audit/i, /^I noticed the manager's office/i, /^That sounds suspicious/i],
    targets: [{ name: 'sarah_gone', re: /HR calls her in and she's gone/i }],
    dwellMs: 900, lingerMs: 900,
  });
  await sleep(400);
};
