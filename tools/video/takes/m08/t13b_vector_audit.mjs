// t13b_vector_audit (m08): the t13 beat re-shot with the new ops floor map and background; the target line is held 1.2 s.
// Entry: --imports=none --start-room operations_floor --set briefing_played=true --set brief_taken=true --set vector_interviewed=true --set found_badge_audit=true
// Record: BE_SPRITE=marcus_hale tools/video/takes/run-take.sh m08 t13b_vector_audit "<flags>" "--hide-hud --zoom-step 1"
import { setPlayerName } from '../lib/lib.mjs';
import { makeBeat } from '../m05/_beat.mjs';
import { holdOnLine } from '../m02/_line.mjs';
const RE = /Eight minutes\. I went in for a hardware token/i;
const b = makeBeat({ npcId: 'agent_vector', start: [70, 90], stop: [30, 45], order: 'xy', lingerMs: 1200, preMs: 600, steps: [/door audit has you in the Crypto Lab/i], targets: [{ name: 'eight-minutes', re: RE }] });
export async function setup(page, bridge) { await b.setup(page, bridge); await setPlayerName(page); await holdOnLine(page, RE); }
export default b.run;
