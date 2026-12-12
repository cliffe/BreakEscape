// t14_cafe_page_fake: the COPY's sign-in page (cafe_copy_ap portal), opened from the Wi-Fi list and held with the fields unfilled. Nothing is submitted (ca20_copy_signed_in stays false) and the page is
//   never closed (closing sets ca20_copy_closed and the portal never reopens), so EVERY t14 / t14n take is a fresh game. Must-read: the line "Sign in with your work email and password to get online."
//   and the field labels "Work email" and "Work password" (was "Password" until the Dec relabel). The page address (wifi-login.example) must be out of the window: the marks report where the game draws it.
// Entry state: tools/video/takes/run-take.sh ca20 t14_cafe_page_fake "<CAFE_FLAGS from _cafe.mjs>" "--hide-hud --zoom-step 1"
// Marks: laptop-menu, list-open, row_click (the edit's in-point: the page replaces the list), card-open, card-box (the .wifi-panel frame), card-lines (leaf text with boxes), addr-box (every element
//   holding the address, with boxes and visibility), window-16x9 (the 960x540 source window under the address bar: centre, addrOut, bodyIn; the edit's t14/t15 crop), addr-hidden (narrow: address text made transparent), frame:card (mid-hold), end. Hold from card-open is >= 6.0 s.
import { sleep, setupCafe, openWifiList, openPortal, holdCard } from './_cafe.mjs';

export const setup = setupCafe;

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  await openWifiList(page, bridge, mark);
  await sleep(1200);
  await openPortal(page, 'cafe_copy_ap', mark);
  await holdCard(page, mark, { narrowed, must: [/Sign in with your work email and password to get online\.$/, /^Work email$/, /^(Work )?password$/i], mustNot: [/Accept the terms/i] });
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
