// t04n_payments_inbox (R2, narrow): t04_payments_inbox with the mail client capped at 560 px (NARROW_MAIL) from Start. Same entry state, body and marks.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t04n_payments_inbox "--set episode_e1_invoice_fraud_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_supplier_contact_attempts=1" "--hide-hud --zoom-step 1"
import { NARROW_MAIL, css } from '../ca07/_ca07.mjs';
import { setup, default as run } from './t04_payments_inbox.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, (n, d, t) => { if (n === 'start') css(page, NARROW_MAIL).catch(() => {}); return mark(n, d, t); });
