// t08b_fake_hidden_narrow: t08_fake_hidden with the mail client at 520 px (NARROW_520, injected CSS) so the reading card is x 700 to 1220, for the 9:16 and 1:1 cuts. Same entry state, marks and proofs;
// throws if the sender, subject or button label is cut.
//   tools/video/takes/run-take.sh ca13_ai_assistant t08b_fake_hidden_narrow "<t08 seed>" "--hide-hud --zoom-step 1"
import { sleep, prepare } from './_ca13.mjs';
import { body } from './t08_fake_hidden.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }
export default (page, bridge, mark) => body(page, bridge, mark, true);
