// t10n_inbox_narrow: narrowed-panel (760 px) variant of t10_inbox for the 9:16 and 1:1 crops. Same entry state, sections and marks.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca02_cv_lures t10n_inbox_narrow "--set episode_e2_cv_lures_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_recruiter_contact_attempts=1" "--hide-hud --zoom-step 1"
import { sleep, prepare } from './_ca02.mjs';
import { run } from './t10_inbox.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }
export default (page, bridge, mark) => run(page, bridge, mark, { narrow: true });
