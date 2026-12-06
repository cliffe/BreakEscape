// t05d_cloned_play_narrow: t05c_cloned_play with the mail client narrowed to 560 px (NARROW_MAIL) for the 9:16 and 1:1 cuts of beats 8 and 9.
//   tools/video/takes/run-take.sh ca07_voice_ceo t05d_cloned_play_narrow "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_ceo_voice_target_attempts=1" "--hide-hud --zoom-step 1"
import { setup, body } from './t05c_cloned_play.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark, true);
