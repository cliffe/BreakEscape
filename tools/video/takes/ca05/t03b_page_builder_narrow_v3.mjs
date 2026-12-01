// t03b_page_builder_narrow_v3: t03_page_builder narrowed to 560 px (as t03b_page_builder_narrow) on the post-29-Nov padlock and logo CSS, with the
// builder's step row (the "3 Score" tab among it) hidden by CSS (layout unchanged), and the padlock held 6 s. Same entry state and hazards as t03.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05 t03b_page_builder_narrow_v3 "" "--hide-hud --zoom-step 1"
import { setup, body, NARROW, HIDE } from './t03_page_builder.mjs';
import { css, sleep } from './_ca05.mjs';
export { setup };
export default async (page, bridge, mark) => {
  await css(page, '.lpb-steps { visibility: hidden !important; }');
  await body(page, bridge, mark, true);
  await sleep(2000);   // body holds 4.8 s after the padlock; the cut needs 5.2 s or more
  mark('end-extra');
};
