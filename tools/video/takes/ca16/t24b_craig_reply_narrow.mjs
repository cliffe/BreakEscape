// t24b_craig_reply_narrow: t24_craig_reply for the 9:16 and 1:1 windows (script r4: zoom 1.125, cx 0.5, cy 0.555556 for 9:16). Same entry state, flags, body and marks as t24; the column is already 520 px wide
// (x 700-1220), so the narrow crop is the edit's zoom, not a different capture. Mark times identical to t24.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t24b_craig_reply_narrow "<flags as t24>" "--hide-hud --zoom-step 1"
import { setup, run } from './t24_craig_reply.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark);
