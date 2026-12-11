// t15_cafe_page_real: the café's OWN portal (cafe_guest_ap), opened from the Wi-Fi list and held: "Accept the terms to get online.", one "Accept and connect" button, no fields. The button is never
//   pressed (no ca20_venue_accepted). Entry: a fresh game (the script records it after t14, but the portal does not depend on t14).
// Entry state: tools/video/takes/run-take.sh ca20 t15_cafe_page_real "<CAFE_FLAGS from _cafe.mjs>" "--hide-hud --zoom-step 1"
// Marks as t14: laptop-menu, list-open, row_click, card-open, card-box, card-lines, addr-box, frame:card, end.
import { sleep, setupCafe, openWifiList, openPortal, holdCard } from './_cafe.mjs';

export const setup = setupCafe;

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  await openWifiList(page, bridge, mark);
  await sleep(1200);
  await openPortal(page, 'cafe_guest_ap', mark);
  await holdCard(page, mark, { narrowed, must: [/Accept the terms to get online\.$/, /^Accept and connect$/], mustNot: [/Work email/i, /^(Work )?password$/i, /Sign in/i] });
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
