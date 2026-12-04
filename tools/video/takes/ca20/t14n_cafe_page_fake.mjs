// t14n_cafe_page_fake: t14 with the Wi-Fi panel frame capped to 520 px for 9:16 and 1:1; same entry state (a fresh game), marks and assertions.
import { setup, run } from './t14_cafe_page_fake.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
