// t05d_inbox_same_narrow: narrowed variant of t05c_inbox_same for the 9:16 and 1:1 crops (.mail-client capped at 560 px, centred, as t05b). Same entry state, setup, asserts and marks.
// Required for 9:16 (no 9:16 window clears the tally in t05b) and used for 1:1.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t05d_inbox_same_narrow \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"play\"]}" "--hide-hud --zoom-step 1"
import { run, setup } from './t05c_inbox_same.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
