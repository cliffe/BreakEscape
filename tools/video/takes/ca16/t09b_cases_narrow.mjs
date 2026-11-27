// t09b_cases_narrow: narrowed-bezel variant of t09_cases for the 9:16 and 1:1 crops (.epr-kiosk-bezel capped at 520 px, centred). Same entry state, body, marks.
// The panel-box mark's height decides the 1:1 zoom (zoom 2 if 540 px or less, else zoom 1; see the script's Framing table).
//   BE_NARROW_PX=520 BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t09b_cases_narrow "" "--hide-hud --zoom-step 1"
import { sleep, prepare } from './_ca16.mjs';
import { run } from './t09_cases.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
