// t06b_push_unstarted_narrow: t06_push_unstarted with the mail client capped at 560 px (injected NARROW_CSS) for the 9:16 and 1:1 edits.
// Same entry state, order, hides, asserts and marks as t06_push_unstarted (see there).
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca09 t06b_push_unstarted_narrow "--set episode_e9_passwords_state={\"done\":[\"brief\",\"osint\",\"guess\",\"flip\"]} --set guess_e9_landed=true" "--hide-hud --zoom-step 1"
import { makeSetup, makeRun } from './t06_push_unstarted.mjs';
export const setup = makeSetup(true);
export default makeRun();
