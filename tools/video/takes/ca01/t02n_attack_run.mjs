// t02n_attack_run (R1, narrow): t02_attack_run with the mail client capped at 560 px (NARROW_MAIL) from the moment it opens. Same entry state, body and marks.
// The take is the whole run; the edit cuts 4.0 s around pretext-set (wide 20.5 to 24.5 s).
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t02n_attack_run "" "--hide-hud --zoom-step 1"
import { NARROW_MAIL, css } from '../ca07/_ca07.mjs';
import { setup, default as run } from './t02_attack_run.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, (n, d, t) => { if (n === 'mail-open') css(page, NARROW_MAIL).catch(() => {}); return mark(n, d, t); });
