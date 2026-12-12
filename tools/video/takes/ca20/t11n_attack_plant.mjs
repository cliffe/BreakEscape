// t11n_attack_plant: t11's console part for 9:16 and 1:1 (the .rogue-ap panel capped to 520 px). Recording starts as the console opens; the box is hidden in setup.
import { prepare } from './_ca20.mjs';
import { frameCafe, toCafe, hides, hideBox } from './_attack.mjs';
import { run } from './t11_attack_plant.mjs';
export async function setup(page, bridge) { await prepare(page, bridge); await toCafe(page, bridge, () => {}); await frameCafe(page); await hides(page); await hideBox(page, bridge, () => {}); }
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: true });
