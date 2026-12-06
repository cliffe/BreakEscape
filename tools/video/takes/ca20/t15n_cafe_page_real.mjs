// t15n_cafe_page_real: t15 with the Wi-Fi panel frame capped to 520 px for 9:16 and 1:1; same entry state, marks and assertions.
import { setup, run } from './t15_cafe_page_real.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
