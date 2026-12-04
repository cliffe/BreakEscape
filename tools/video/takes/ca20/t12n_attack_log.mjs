// t12n_attack_log: t12 with the .rogue-ap panel capped to 520 px for 9:16 and 1:1. Same setup, marks and keep-outs.
import { setup, run } from './t12_attack_log.mjs';
export { setup };
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
