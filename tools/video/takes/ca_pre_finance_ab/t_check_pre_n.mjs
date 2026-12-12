// t_check_pre_n (N1 narrow): t_check_pre with the triage mail client capped at 560 px (NARROW_MAIL, from ca07) for the 9:16 and 1:1 cuts.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca_pre_finance_ab t_check_pre_n "" "--hide-hud --zoom-step 1"
import { css } from '../ca07/_ca07.mjs';
import { NARROW_MAIL } from '../ca07/_ca07.mjs';
import { setup, default as wide } from './t_check_pre.mjs';
export { setup };
export default async (page, bridge, mark) => { await css(page, NARROW_MAIL); return wide(page, bridge, mark); };
