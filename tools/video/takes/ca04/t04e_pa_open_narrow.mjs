// t04e_pa_open_narrow (narrow, mail client capped at 500 px, the R4 panel size as t04n_pa_inbox_c): the same shot as t04d_pa_open.
// Same beats: list held 1.5 s, cursor to the 09:41 Catherine Merrin row, click (mark click), message-shown mark, 5 s hold. No reply or verdict pressed.
// Entry state as t04_pa_inbox (SEED_DEFEND):
//   CA04_RUN=C BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca04_exec_whaling t04e_pa_open_narrow '--set episode_e4_exec_whaling_state={"done":["brief","osint","write","flip"]} --set phish_exec_pa_attempts=1' "--hide-hud --zoom-step 1"
// CA04_RUN is not read by this script; it is kept in the usage line to match t04n_pa_inbox_c. The body is runOpen() in t04d_pa_open.mjs.
import { runOpen, setup } from './t04d_pa_open.mjs';
export { setup };
export default (page, bridge, mark) => runOpen(page, bridge, mark, { narrow: true, px: 500 });
