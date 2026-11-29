// t05d_pages_sso_narrow: t05c with the panel narrowed to 560 px (t05's NARROW CSS) for the 9:16 and 1:1 cuts. Same entry state, hides and marks.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05 t05d_pages_sso_narrow "--set episode_e5_signin_pages_state={\"done\":[\"brief\",\"osint\",\"build\",\"write\",\"flip\"]} --set phish_sso_staff_attempts=1" "--hide-hud --zoom-step 1"
import { setup, body } from './t05c_pages_sso.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark, true);
