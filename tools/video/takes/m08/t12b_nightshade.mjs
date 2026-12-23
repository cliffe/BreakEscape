// t12b_nightshade (m08, optional): the t12 walk and Nightshade's opening line (m08_suspect_nightshade.ink:64), clean HUD. No choice picked.
// Entry: --imports=none --start-room cryptography_lab --set briefing_played=true --set brief_taken=true
// Record: BE_SPRITE=harjit_singh tools/video/takes/run-take.sh m08 t12b_nightshade "<flags>" "--hide-hud --zoom-step 1"
import { setPlayerName } from '../lib/lib.mjs';
import { makeBeat } from '../m05/_beat.mjs';
import { holdOnLine } from '../m02/_line.mjs';
const RE = /There you are\./i;
const b = makeBeat({ npcId: 'agent_nightshade', start: [70, 90], stop: [30, 45], order: 'xy', lingerMs: 1200, preMs: 600, steps: [], targets: [{ name: 'there-you-are', re: RE }] });
export async function setup(page, bridge) { await b.setup(page, bridge); await setPlayerName(page); await holdOnLine(page, RE); }
export default b.run;
