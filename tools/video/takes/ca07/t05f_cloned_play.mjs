// t05f_cloned_play (N3 narrow): t05e with the mail client capped at 560 px (NARROW_MAIL) for the 9:16 and 1:1 cuts. Same entry state and marks.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca07_voice_ceo t05f_cloned_play "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_ceo_voice_target_attempts=1" "--hide-hud --zoom-step 1"
import { setup, body } from './t05e_cloned_play.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark, true);
