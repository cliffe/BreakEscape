// r4 (11 Dec): the day chips now read the first three letters ("Tue") with the pick word, so the tile is found by /Tue/ or its title; the call card still shows "Tuesday".
// t09_week_desk (r7, 28 Nov): the defender seat at the week scene, Tuesday's tile selected. Entry state (kiosk through the episode state global; the flip screen is skipped):
// the launch must read "Your week at that desk" with "Open the desk".
//   tools/video/takes/run-take.sh ca17_acceptable_use_defend t09_week_desk '--set episode_e17_acceptable_use_defend_state={"done":["brief","play","flip"]} --set kit_quiet=true' "--hide-hud --zoom-step 1"
// Body: hold the launch panel 1.0 s; press "Open the desk" (`week-open` when the scene is up); click Tuesday's tile in the strip (`select()` only sets the selection and marks nothing);
// park the cursor off the card and the strip; hold the scene 6.0 s. Nothing is set, nothing is run.
// r7 framing (DOM and CSS only, text unchanged): Tuesday's prompt is one `.shd-line` paragraph of four sentences. The take rebuilds that paragraph as text node + <span> + text node, with the
// span around "A search result offers a free converter with an Install button." only; the paragraph gets `font-size: 0` (the three other sentences, bare text nodes, vanish) and the span
// `font-size: 16px` (restored). The call card is capped at 480 source px (in the style of NARROW_SORT_CSS) so the sentence wraps inside a box of 500 px or less. The options row, the run row and
// the results are hidden by CSS (the options point at the safe choice). Marks: the span's getClientRects(), its rendered text height in take pixels (scale 2 needs >= 32 output px, so lines of
// >= 16), the card width.
// Marks: kiosk-open, practice-launch, week-open, tuesday-selected, span-rects, span-text-height, card-width, boxes, cursor-parked, end; frame:week.
import { sleep, prepare, openKiosk, pressButton, buttons, waitVisible, addCss, textShowing, checkSprite } from './_ca17.mjs';

export const SENTENCE = 'A search result offers a free converter with an Install button.';
export const HIDE = `
.shd-options, .shd-runrow, .shd-results { display: none !important; }
.shd-tracker { display: none !important; }
`;
export async function setup(page, bridge) {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  if (!(await textShowing(page, /Your week at that desk/))) throw new Error('entry state wrong: launch heading is not "Your week at that desk"; buttons: ' + JSON.stringify(await buttons(page)));
  if (!(await buttons(page)).some(b => /^Open the desk/.test(b))) throw new Error('no "Open the desk"; buttons: ' + JSON.stringify(await buttons(page)));
  await addCss(page, HIDE);
  await sleep(500);
}
const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; };
export default async (page, bridge, mark) => {
  await checkSprite(page, mark, { strict: false });
  mark('kiosk-open', { buttons: await buttons(page) });
  await page.mouse.move(40, 40);
  mark('practice-launch'); await sleep(1000);
  await pressButton(page, /^Open the desk/);
  await waitVisible(page, '.shd-tile');
  mark('week-open');
  await sleep(300);
  // Tuesday's tile.
  const pt = await page.evaluate(() => {
    const t = [...document.querySelectorAll('.shd-tile')].find(e => e.offsetParent && (/Tue/i.test(e.innerText) || /Tuesday/.test(e.title || '')));
    if (!t) return null; t.scrollIntoView({ block: 'nearest' }); const b = t.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  if (!pt) throw new Error('no Tuesday tile');
  await page.mouse.move(pt.x, pt.y, { steps: 6 }); await sleep(150);
  await page.mouse.click(pt.x, pt.y);
  await sleep(300);
  const sel = await page.evaluate(() => ({ day: (document.querySelector('.shd-callcard .shd-day') || {}).innerText, prompt: (document.querySelector('.shd-callcard .shd-line') || {}).innerText }));
  if (!/Tuesday/.test(sel.day || '') || !sel.prompt || !sel.prompt.includes('free converter')) throw new Error('Tuesday is not selected: ' + JSON.stringify(sel));
  mark('tuesday-selected', sel);
  // Narrow card: at most 480 take px. The kiosk draws the desk at a scale (a 480 CSS px card measured 1000 take px), so the CSS width is 480 / scale.
  const sc = await page.evaluate(() => { const c = document.querySelector('.shd-callcard'); const s = c.getBoundingClientRect().width / c.offsetWidth; const cs = getComputedStyle(c); const pad = c.offsetWidth - parseFloat(cs.width); const w = Math.floor(480 / s - pad); c.style.setProperty('max-width', w + 'px', 'important'); c.style.setProperty('width', w + 'px', 'important'); return { scale: s, cssW: w }; });
  mark('card-narrowed', sc);
  // The span edit (text unchanged: text node + span + text node), then the paragraph at font-size 0 and the span back at 16 px.
  const edit = await page.evaluate((S) => {
    const p = document.querySelector('.shd-callcard .shd-line'); const full = p.textContent; const i = full.indexOf(S);
    if (i < 0) return { error: 'sentence not found in: ' + full };
    p.textContent = '';
    p.appendChild(document.createTextNode(full.slice(0, i)));
    const sp = document.createElement('span'); sp.className = 'take-sentence'; sp.textContent = S; p.appendChild(sp);
    p.appendChild(document.createTextNode(full.slice(i + S.length)));
    // `.shd-line` has max-width 64ch, and ch is 0 at font-size 0 (the first attempt gave a 19 px paragraph): lift it.
    p.style.setProperty('max-width', 'none', 'important'); p.style.setProperty('font-size', '0', 'important'); sp.style.setProperty('font-size', '16px', 'important');
    return { full, textUnchanged: p.textContent === full };
  }, SENTENCE);
  if (edit.error) throw new Error(edit.error);
  if (!edit.textUnchanged) throw new Error('paragraph text changed by the edit');
  await sleep(200);
  await page.mouse.move(40, 40); // off the card and the strip
  mark('cursor-parked');
  const m = await page.evaluate(() => {
    const sp = document.querySelector('.take-sentence'); const rects = [...sp.getClientRects()].map(r => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }));
    const card = document.querySelector('.shd-callcard').getBoundingClientRect();
    const cs = getComputedStyle(sp);
    return { rects, fontSize: cs.fontSize, lineHeight: cs.lineHeight, cardW: Math.round(card.width), cardBox: { x: Math.round(card.x), y: Math.round(card.y), w: Math.round(card.width), h: Math.round(card.height) },
      strip: (() => { const e = document.querySelector('.shd-stripwrap'); const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })(),
      pFont: getComputedStyle(document.querySelector('.shd-callcard .shd-line')).fontSize, optionsShown: !!document.querySelector('.shd-options')?.offsetParent, runShown: !!document.querySelector('.shd-runrow')?.offsetParent };
  });
  mark('span-rects', { rects: m.rects, fontSize: m.fontSize, paragraphFontSize: m.pFont });
  const textH = m.rects.reduce((a, r) => a + r.h, 0);
  mark('span-text-height', { totalH: textH, lines: m.rects.length, lineH: m.rects.map(r => r.h), fontPx: parseFloat(m.fontSize), widest: Math.max(...m.rects.map(r => r.w)) });
  mark('card-width', { cardW: m.cardW });
  mark('boxes', { card: m.cardBox, strip: m.strip, optionsShown: m.optionsShown, runShown: m.runShown });
  if (m.cardW > 480) throw new Error('card wider than 480: ' + m.cardW);
  if (parseFloat(m.fontSize) < 16 || parseFloat(m.pFont) !== 0) throw new Error('font sizes wrong: span ' + m.fontSize + ' paragraph ' + m.pFont);
  if (m.optionsShown || m.runShown) throw new Error('options or run row still showing');
  mark('frame:week');
  await sleep(6000);
  mark('end');
};
