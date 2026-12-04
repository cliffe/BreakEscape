// t13_cafe_wifi: the café-day Wi-Fi list on the player's laptop, held UNTOUCHED (no row clicked, no selected state, no connect confirmation). Rows, in real order: the copy "BeanBarrow Guest"
//   (signal 4, "Strong"), the café's own "BeanBarrow Guest" (signal 2, "Fair"), then the work phone hotspot ("Good", an extra row, always last in the real list). Record t13 first in its game: a click joins at once and the row then shows "Joined".
// Entry state: tools/video/takes/run-take.sh ca20 t13_cafe_wifi "<CAFE_FLAGS from _cafe.mjs>" "--hide-hud --zoom-step 1"   (see _cafe.mjs; no walk to the café, the beat's global is seeded)
// Marks: laptop-menu, list-open (the panel is up and the pointer parked), list-box (the .wifi-panel frame), row-lines (leaf text with boxes: both "BeanBarrow Guest" rows, signal words), row-boxes,
//   hidden-proof, frame:list (mid-hold), end. The hold from list-open is >= 6.0 s (script window 7.204 s of beat; the edit picks its in-point).
import { sleep, setupCafe, openWifiList, PANEL, boxOfSel, leafLines, checkKeepOut, narrow } from './_cafe.mjs';

export const setup = setupCafe;

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  await openWifiList(page, bridge, mark);
  if (narrowed) { await narrow(page, PANEL, 520); await sleep(400); }
  const rows = await page.$$eval(PANEL + ' .wifi-panel-row', els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, ' ').trim(), box: [r.x, r.y, r.width, r.height].map(Math.round), cls: e.className }; }));
  const guests = rows.filter(r => /^BeanBarrow Guest\b/i.test(r.text));
  if (rows.length !== 3 || guests.length !== 2) throw new Error('expected 3 rows with two BeanBarrow Guest: ' + JSON.stringify(rows.map(r => r.text)));
  // Real order (the script's table says copy, hotspot, café): the two access points sort by signal, the laptop's extra row (the work phone hotspot) is appended last.
  if (!/Strong/i.test(rows[0].text) || !/Fair/i.test(rows[1].text) || !/^Work phone hotspot.*Good/i.test(rows[2].text)) throw new Error('signal words / order unexpected: ' + JSON.stringify(rows.map(r => r.text)));
  if (rows.some(r => /Joined/i.test(r.text))) throw new Error('a row already shows Joined');
  mark('list-box', await boxOfSel(page, PANEL));
  mark('row-lines', await leafLines(page));
  mark('row-boxes', rows);
  await checkKeepOut(page);
  const hov = await page.$$eval(PANEL + ' .wifi-panel-row', els => els.filter(e => e.matches(':hover') || document.activeElement === e).length);
  mark('hidden-proof', { hovered: hov, joined: rows.filter(r => /Joined/i.test(r.text)).length });
  if (hov) throw new Error('a row is hovered or focused');
  await sleep(3000); mark('frame:list'); await sleep(3300);
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
