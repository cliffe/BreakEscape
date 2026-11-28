// t09b_graham_reply_narrow: t09_graham_reply for the 9:16 and 1:1 windows. The script holds the column at 520 px in both takes (script r8), so this is the same body, recorded separately.
//   tools/video/takes/run-take.sh ca13_ai_assistant t09b_graham_reply_narrow "<same --set flags as t09_graham_reply>" "--hide-hud --zoom-step 1"
import { setup, body } from './t09_graham_reply.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark);
