// t26b_reply_board_narrow: t26_reply_board for the 9:16 and 1:1 windows. Same entry state, flags, body and marks as t26; the narrow crop is the edit's zoom (script r4 framing: 1.125, bezel about 520 px).
// A CSS narrowing of '.minigame-container.minigame-framed' to 520 px was tried in the dry run and BROKE the layout (panel pushed to the left edge, room visible beside it), so it is not used.
// OPEN: check the 16:9 panel (640 px wide, root y 358 to 722 on Send, rows to y 744 on the board) against the three-line caption footprint and the narrow windows once the edit sets the centre.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t26b_reply_board_narrow "<flags as t26>" "--hide-hud --zoom-step 1"
import { setup, run } from './t26_reply_board.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark);
