// Shared helpers for the ca08 Ayaan's-inbox takes (t04b, t04c, t04d): box measuring for marks and the entry-state setup.
// Boxes are page px in the 1920 x 1080 take frame (getBoundingClientRect of the visible element).
import { sleep, prepare, openKiosk, waitButton, buttons } from './_ca08.mjs';

export const ENTRY = '--set episode_e8_after_the_click_state={"done":["brief","play","flip"]} --set phish_takeover_victim_attempts=1';

export async function setupInbox(page, bridge) {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  if (!(await waitButton(page, /Open the inbox/, 10000))) throw new Error('kiosk is not on the Defend panel; buttons: ' + JSON.stringify(await buttons(page)));
  await page.mouse.move(40, 40);
  await sleep(500);
}

/** Box of the first visible element matching `sel` (and the text regex, if given); null if none. */
export const boxOf = (page, sel, re = null) => page.evaluate(([s, src, fl]) => {
  const r = src ? new RegExp(src, fl) : null;
  const e = [...document.querySelectorAll(s)].find(x => x.offsetParent && (!r || r.test((x.innerText || '').replace(/\s+/g, ' '))));
  if (!e) return null; const b = e.getBoundingClientRect();
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), x2: Math.round(b.right), y2: Math.round(b.bottom) };
}, [sel, re && re.source, re && re.flags]);

/** The smallest visible element whose text matches `re` (a leaf-most match), as a box. */
export const smallestBox = (page, re) => page.evaluate(([src, fl]) => {
  const r = new RegExp(src, fl); let best = null, ba = 1e12;
  for (const e of document.querySelectorAll('body *')) {
    if (!e.offsetParent) continue; const t = (e.innerText || '').replace(/\s+/g, ' ');
    if (!r.test(t)) continue; const b = e.getBoundingClientRect(); const a = b.width * b.height;
    if (a > 0 && a < ba) { ba = a; best = { tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 60), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), x2: Math.round(b.right), y2: Math.round(b.bottom), text: t.slice(0, 80) }; }
  }
  return best;
}, [re.source, re.flags]);

/** Every visible .mail-row as { text, box }, in DOM order. */
export const rowBoxes = (page) => page.evaluate(() => [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent).map(e => {
  const b = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 90), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), x2: Math.round(b.right), y2: Math.round(b.bottom) };
}));

/** The visual lines of text under the reader pane: for each text node with text, the rect of every line box, with its text. Used to find the end of "claim.". */
export const readerLines = (page) => page.evaluate(() => {
  const root = document.querySelector('.mail-reader'); if (!root) return null;
  const out = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const s = n.nodeValue; if (!s.trim()) continue; const p = n.parentElement; if (!p || !p.offsetParent || getComputedStyle(p).visibility === 'hidden') continue;
    const rg = document.createRange(); rg.selectNodeContents(n); const rs = [...rg.getClientRects()].filter(r => r.width > 0);
    out.push({ text: s.replace(/\s+/g, ' ').trim().slice(0, 120), cls: String(p.className).slice(0, 40), rects: rs.map(r => [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]) });
  }
  return out;
});

/** The end of the sentence "We're ready to settle your claim.": the box of the glyphs of the phrase "claim." (last occurrence in a text node containing it). */
export const claimEnd = (page) => page.evaluate(() => {
  const root = document.querySelector('.mail-reader'); if (!root) return null;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const i = n.nodeValue.indexOf('settle your claim.'); if (i < 0) continue;
    const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 'settle your claim.'.length);
    const rs = [...rg.getClientRects()]; const last = rs[rs.length - 1]; if (!last) return null;
    return { x: Math.round(last.left), y: Math.round(last.top), x2: Math.round(last.right), y2: Math.round(last.bottom), lines: rs.length, nodeText: n.nodeValue.replace(/\s+/g, ' ').trim().slice(0, 160) };
  }
  return null;
});
