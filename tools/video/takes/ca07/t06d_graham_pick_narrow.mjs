// t06d_graham_pick_narrow: t06c_graham_pick with the talk column at 520 px (NARROW_CHAT, from t06b) for the 9:16 and 1:1 windows. Same entry state and marks.
//   tools/video/takes/run-take.sh ca07_voice_ceo t06d_graham_pick_narrow "<same --set flags as t06c_graham_pick>" "--hide-hud --zoom-step 1"
import { setup, body } from './t06_graham_pick.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark, true);
