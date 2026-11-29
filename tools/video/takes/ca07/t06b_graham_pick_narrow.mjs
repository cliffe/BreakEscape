// t06b_graham_pick_narrow: t06_graham_pick with the talk column narrowed to 520 px and centred under Graham's portrait (NARROW_CHAT), for the 9:16 and 1:1 windows.
//   tools/video/takes/run-take.sh ca07_voice_ceo t06b_graham_pick_narrow "<same --set flags as t06_graham_pick>" "--hide-hud --zoom-step 1"
import { setup, body } from './t06_graham_pick.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark, true);
