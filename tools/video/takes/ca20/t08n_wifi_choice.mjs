// t08n_wifi_choice: t08 with the choices panel (.epr-sbx-root) capped to 520 px and its frame to 560 px for 9:16 and 1:1 (M15 inset); same entry state, marks and assertions. Marks panel-box, root-box
// and text-box after the re-wrap: the edit checks them against the pass marks in Framing.
import { setup, run } from './t08_wifi_choice.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
