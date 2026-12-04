// t23b_week_later_narrow: t23 with a real narrow panel for the 9:16 / 1:1 crops (.epr-kiosk-bezel forced to 520 px, centred; BE_NARROW_PX overrides). Same entry state, body, marks.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t23b_week_later_narrow \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\"]}" "--hide-hud --zoom-step 1"
import { narrow } from './_ca16.mjs';
import { setup } from './t23_week_later.mjs';
import t23 from './t23_week_later.mjs';
export { setup };
export default async (page, bridge, mark) => {
  // the bezel exists only once the kiosk opens, so the style tag is added up front (it matches on arrival)
  await narrow(page, '.epr-kiosk-bezel', 520);
  return t23(page, bridge, mark);
};
