// t02c_assist_clean: the assistant window ("Brightwell Assist"), cleaned, for shots topic and summary (script r8 "New take 1"). Idle 9.0 s with the pointer at rest on empty ground, then a 1.9 s human-path glide
// onto "Summarise my emails", rest 0.6 s, click, hold 6.5 s. Never presses Show hidden text, Strike out or the draft task.
// Entry state: as t02_assist_window:
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca13_ai_assistant t02c_assist_clean \
//     "--set episode_e13_ai_assistant_state={\"done\":[\"brief\",\"write\"]} --set phish_assist_reader_attempts=1 --set phish_assist_reader_landed=true" "--hide-hud --zoom-step 1"
// HIDES (one stylesheet, visibility:hidden so nothing moves): the instruction line (.ac-intro), the dashed reload note (.ac-reload-note), the whole second task (.ac-paste), the draft task (.ac-draft), the exchanges
// (.ac-exchanges), the "why it worked" line (.ac-empathy), Show hidden text (.ac-hidden-btn, .ac-hidden-text), the Done badge. Logs a `hidden` mark with every selector's box before and after the click.
// M18: marks `font` (computed font-size of .ac-reply-text and .ac-title, before the click and after) and `reply-lines`/`reply-box` (the reply's rendered lines).
// Marks: player-sprite, kiosk-open, window-open, title-box, button-box, hidden (x2), pointer-rest, glide-start, glide-end, click, reply-shown, reply-box, reply-lines, font, frame:idle, frame:hover, frame:reply, end.
import { sleep, prepare, openKiosk, pressButton, waitButton, waitVisible, visible, css, checkSprite, buttons } from './_ca13.mjs';

export const CLEAN_HIDE = `.ac-intro, .ac-reload-note, .ac-paste, .ac-draft, .ac-exchanges, .ac-empathy, .ac-hidden-btn, .ac-hidden-text, .ac-done-badge { visibility: hidden !important; }`;
export const HIDE_SELS = ['.ac-intro', '.ac-reload-note', '.ac-paste', '.ac-draft', '.ac-exchanges', '.ac-empathy', '.ac-hidden-btn', '.ac-hidden-text', '.ac-done-badge'];
/** Narrow variant: the window body at 520 px, centred on x 960 (x 700 to 1220). */
export const CLEAN_NARROW = `.ac-game-container { width: 520px !important; max-width: 520px !important; }
.ac-game-container .ac-root, .ac-root { width: 520px !important; max-width: 520px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; }`;

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

const boxes = (page, sels) => page.evaluate((ss) => Object.fromEntries(ss.map(s => { const e = document.querySelector(s); if (!e) return [s, null]; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [s, { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), visibility: c.visibility }]; })), sels);
const cut = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? { scrollW: e.scrollWidth, clientW: e.clientWidth, cut: e.scrollWidth > e.clientWidth + 1 } : null; }, sel);
const fontOf = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return { sel: s, fontSize: c.fontSize, lineHeight: c.lineHeight, fontFamily: c.fontFamily.slice(0, 40), h: Math.round(r.height), w: Math.round(r.width) }; }, sel);
const replyLines = (page) => page.evaluate(() => {
  const el = document.querySelector('p.ac-reply-text'); if (!el) return null;
  const lines = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const re = /\S+/g; let m; while ((m = re.exec(n.nodeValue))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const b = r.getBoundingClientRect(); const l = lines.find(L => Math.abs(L.top - b.top) < 6); if (l) { l.words.push(m[0]); l.bottom = Math.max(l.bottom, b.bottom); l.right = Math.max(l.right, b.right); } else lines.push({ top: b.top, bottom: b.bottom, left: b.left, right: b.right, words: [m[0]] }); } }
  return lines.map(L => ({ top: Math.round(L.top), bottom: Math.round(L.bottom), left: Math.round(L.left), right: Math.round(L.right), text: L.words.join(' ') }));
});
/** Human-path glide: eased, slightly curved, from the current pointer to (x, y) over `ms`. */
async function glide(page, from, to, ms) {
  const n = Math.max(12, Math.round(ms / 25)); const t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const u = i / n, e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, bend = Math.sin(Math.PI * u) * 10;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e + bend);
    const wait = t0 + (ms * i) / n - Date.now(); if (wait > 0) await sleep(wait);
  }
}

export async function body(page, bridge, mark, narrow) {
  await css(page, CLEAN_HIDE);
  if (narrow) await css(page, CLEAN_NARROW);
  await checkSprite(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open'); await sleep(1000);
  if (!(await waitButton(page, /^Continue/, 10000))) throw new Error('Continue never showed; buttons: ' + JSON.stringify(await buttons(page)));
  await page.mouse.move(1500, 900);                       // pointer parked off the window before the press, so nothing is hovered once it opens
  await pressButton(page, /^Continue/);
  await waitVisible(page, 'button.ac-summarise-btn', null, 10000);
  mark('window-open'); await sleep(500);
  const title = await boxes(page, ['h2.ac-title', 'button.ac-summarise-btn', '.ac-root', '.ac-game-container', '.ac-head']);
  mark('title-box', { title: await page.evaluate(() => (document.querySelector('h2.ac-title') || {}).innerText || null, ), box: title['h2.ac-title'], cut: await cut(page, 'h2.ac-title'), root: title['.ac-root'], container: title['.ac-game-container'], head: title['.ac-head'] });
  mark('button-box', { box: title['button.ac-summarise-btn'], cut: await cut(page, 'button.ac-summarise-btn') });
  const tcut = await cut(page, 'h2.ac-title'), bcut = await cut(page, 'button.ac-summarise-btn');
  if ((tcut && tcut.cut) || (bcut && bcut.cut)) throw new Error('title bar or Summarise button is cut: ' + JSON.stringify({ tcut, bcut }));
  const hid0 = await boxes(page, HIDE_SELS); mark('hidden', { when: 'before', boxes: hid0 });
  mark('font', { when: 'before', title: await fontOf(page, 'h2.ac-title'), button: await fontOf(page, 'button.ac-summarise-btn'), reply: await fontOf(page, 'p.ac-reply-text') });
  const b = title['button.ac-summarise-btn'];
  const rest = { x: Math.round(b.x + b.w / 2 + 230), y: Math.round(b.y + b.h / 2 + 130) };   // empty ground to the lower right of the button
  await page.mouse.move(rest.x, rest.y, { steps: 6 });
  mark('pointer-rest', { rest }); mark('frame:idle');
  await sleep(9000);
  const centre = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  mark('glide-start'); await glide(page, rest, centre, 1900); mark('glide-end'); mark('frame:hover');
  await sleep(600);
  await page.mouse.click(centre.x, centre.y); mark('click');
  await waitVisible(page, 'p.ac-reply-text', null, 8000);
  mark('reply-shown'); await sleep(600); mark('frame:reply');
  const rb = await boxes(page, ['p.ac-reply-text', '.ac-reply', '.ac-summarise-out', '.ac-root', '.ac-disclaimer']);
  mark('reply-box', rb);
  mark('reply-lines', { lines: await replyLines(page), text: await page.evaluate(() => (document.querySelector('p.ac-reply-text') || {}).innerText || '') });
  mark('font', { when: 'after', reply: await fontOf(page, 'p.ac-reply-text'), title: await fontOf(page, 'h2.ac-title'), disclaimer: await fontOf(page, '.ac-disclaimer') });
  mark('hidden', { when: 'after', boxes: await boxes(page, HIDE_SELS) });
  const rcut = await cut(page, 'p.ac-reply-text'); mark('reply-cut', rcut);
  await sleep(5900); mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, false);
