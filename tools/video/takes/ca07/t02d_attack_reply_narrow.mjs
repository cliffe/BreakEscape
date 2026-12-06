// t02d_attack_reply_narrow: t02c_attack_reply with the mail client narrowed to 560 px (NARROW_MAIL) for the 9:16 and 1:1 cuts of build and lands. Same entry state, marks and hides.
//   tools/video/takes/run-take.sh ca07_voice_ceo t02d_attack_reply_narrow "" "--hide-hud --zoom-step 1"
import { setup, body } from './t02c_attack_reply.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark, true);
