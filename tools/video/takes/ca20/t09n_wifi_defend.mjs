// t09n_wifi_defend: t09 with the .mail-client panel capped to 560 px for 9:16 and 1:1; same entry state, marks and assertions.
import { setup, run } from './t09_wifi_defend.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
