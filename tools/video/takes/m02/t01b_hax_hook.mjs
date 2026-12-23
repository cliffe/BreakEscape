// t01b_hax_hook (m02): the opening briefing (opens by itself on load) to Agent HaX's first line, "St. Catherine's Regional went dark at quarter to three."
// The two narrator lines and Netherton's line play first; no choice is picked and none is expected before the target. The edit uses sentence 1 only.
// Entry state: fresh game, no flags.   Record: BE_SPRITE=vivian_ashby tools/video/takes/run-take.sh m02 t01b_hax_hook "" ""
// Marks: briefing-open, line, line-start:/line-end:, hax-done, hold-end.
import { sleep, watchVoice, setPlayerName } from '../lib/lib.mjs';
import { holdOnLine, playTo } from './_line.mjs';
const RE = /went dark at quarter to three/i;
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark);
  await setPlayerName(page, mark);
  await holdOnLine(page, RE);
  let d = null;
  for (let i = 0; i < 200; i++) { d = (await bridge.getState()).dialogue; if (d) break; await sleep(100); }
  if (!d) throw new Error('briefing never opened');
  mark('briefing-open', { speaker: d.speaker });
  await playTo(page, bridge, mark, vw, { re: RE, name: 'hax', holdMs: 1200 });
};
