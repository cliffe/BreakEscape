// t06b_inbox_list_narrow (r5): t06_inbox_list with .mail-client capped at 920 px (centred; the spec said 520, but at 520 the read pane is 228 px wide: From wraps to 3 lines, tell-anyone to 3 lines, Priya line to 4. At 920: tell-anyone 520 x 42, Priya 516 x 42, From 421 x 18 one line; 1035 px at 1.125 fits 1080), for the 9:16 and 1:1 crops. Same entry state, timeline and marks.
//   tools/video/takes/run-take.sh ca11_misdirected_data t06b_inbox_list_narrow \
//     "--set episode_e11_misdirected_data_state={\"done\":[\"brief\",\"play\",\"flip\"],\"practice\":{\"done\":true}}" "--hide-hud --zoom-step 1"
// The cap is applied in setup() (right after Start) by narrowPanel; this file sets NARROW=1 before t06's setup runs.
import { setup as setup6, run } from './t06_inbox_list.mjs';
export async function setup(page, bridge) { process.env.NARROW = '1'; return setup6(page, bridge); }
export default (page, bridge, mark) => run(page, bridge, mark, { narrow: true });
