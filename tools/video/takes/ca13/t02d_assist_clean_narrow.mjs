// t02d_assist_clean_narrow: t02c_assist_clean with the window body at 520 px (x 700 to 1220, injected CSS CLEAN_NARROW) for the 9:16 and 1:1 cuts. Same entry state, marks and proofs; throws if the title bar or the
// "Summarise my emails" button is cut.
//   tools/video/takes/run-take.sh ca13_ai_assistant t02d_assist_clean_narrow "<t02c seed>" "--hide-hud --zoom-step 1"
import { sleep, prepare } from './_ca13.mjs';
import { body } from './t02c_assist_clean.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }
export default (page, bridge, mark) => body(page, bridge, mark, true);
