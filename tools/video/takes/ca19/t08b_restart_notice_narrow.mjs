// t08b_restart_notice_narrow: narrowed mail client (BE_NARROW_PX, default 520) for the 9:16 and 1:1 crops and the list shot in every aspect. Same entry state (defend seed), body and marks as t08_restart_notice.
//   BE_NARROW_PX=520 BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca19_malware_and_updates t08b_restart_notice_narrow "--set episode_e19_malware_and_updates_state={\"done\":[\"brief\",\"mistake\",\"flip\"]}" "--hide-hud --zoom-step 1"
import { sleep, prepare } from './_ca19.mjs';
import { body } from './t08_restart_notice.mjs';
import { NARROW_MAIL } from '../ca13/_ca13.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }
const W = Number(process.env.BE_NARROW_PX) || 520;
const NARROW = NARROW_MAIL.replace(/560px/g, `${W}px`);
export default (page, bridge, mark) => body(page, bridge, mark, NARROW);
