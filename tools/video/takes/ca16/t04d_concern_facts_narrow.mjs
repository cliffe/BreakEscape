// t04d_concern_facts_narrow: narrowed variant of t04c_concern_facts for the 9:16 and 1:1 crops (.epr-kiosk-bezel and .cf-root capped at 560 px, centred, as t04b). Same entry state, stylesheet, picks, asserts, marks.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t04d_concern_facts_narrow \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"play\"]}" "--hide-hud --zoom-step 1"
import { sleep, prepare } from './_ca16.mjs';
import { run } from './t04c_concern_facts.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
