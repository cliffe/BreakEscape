// t04d_settlement_narrow (script r6, changed take): t04c at 760 px for the 9:16 triage_card crop (1.125, source window x 600 to 1140, y 120 to 1080). Same body and entry state
// (see t04c). Extra marks (card-boxes, card-lines): the end of "claim.", the From line box, the body's line wrap and the reader box, so the patches start at the end of "claim."; the
// dry run confirms the patch from there to the pane's bottom covers the verdict cards (y 468 to 715 in this layout).
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca08_after_the_click t04d_settlement_narrow \
//     "--set episode_e8_after_the_click_state={\"done\":[\"brief\",\"play\",\"flip\"]} --set phish_takeover_victim_attempts=1" "--hide-hud --zoom-step 1"
import { run, setup } from './t04c_settlement.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark, { narrow: true, px: 760 });
