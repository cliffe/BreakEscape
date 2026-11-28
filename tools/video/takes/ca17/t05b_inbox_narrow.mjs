// t05b_inbox_narrow (r7, 28 Nov): t05_inbox for the 9:16 and 1:1 cuts. Same action, same timing, same marks, same assertions (it runs t05's own setup and run), with take CSS
// that makes the mail client narrow and its read text large:
//   * the mail client is capped at 880 take px (the frame art and padding included), so it fits a 960 px window at zoom 1.125 (9:16) and a 1080 px window at zoom 1 (1:1);
//   * the opened card's subject, header lines and body are 30 take px (>= 29, so >= 32 output px at 1.125); the list column is 300 px, the card pane the rest.
// The mail client is not drawn through a scaled monitor (its 16 px text is 16 take px), so CSS px = take px; the take checks that and marks it.
// Extra mark `narrow-text` (fired just after `card-open`, while the card is held): the mail client box, the list pane and card pane boxes, the body's line rects (Range.getClientRects),
// the rendered text height of the body, the computed font sizes of subject, headers and body, and the scroll state of the card pane.
//   tools/video/takes/run-take.sh ca17_acceptable_use_defend t05b_inbox_narrow '--set episode_e17_acceptable_use_defend_state={"done":["brief","play","flip"],"practice":{"done":true},"drill":{"done":true,"total":9,"placed":9}}' "--hide-hud --zoom-step 1"
import { sleep, addCss } from './_ca17.mjs';
import { makeSetup, makeRun } from './t05_inbox.mjs';

export const NARROW_INBOX_READ_CSS = (w = 880, fs = 30) => `
.mail-client.triage-client { max-width: ${w}px !important; width: ${w}px !important; overflow-x: hidden !important; }
.epr-kiosk-bezel { max-width: ${w + 64}px !important; }
body:has(.mail-client) .epr-kiosk-bezel { visibility: hidden !important; }
.triage-client .mail-reader { grid-template-columns: 300px minmax(0, 1fr) !important; }
.triage-client .mail-read-pane .mail-subject { font-size: ${fs}px !important; line-height: ${fs + 6}px !important; }
.triage-client .mail-read-pane .mail-details, .triage-client .mail-read-pane .mail-headers { font-size: ${fs}px !important; line-height: ${fs + 6}px !important; }
.triage-client .mail-read-pane .mail-body { font-size: ${fs}px !important; line-height: ${Math.round(fs * 1.4)}px !important; }
`;

export async function setup(page, bridge) {
  await makeSetup(false)(page, bridge);
  await addCss(page, NARROW_INBOX_READ_CSS(880, 30));
  await sleep(300);
}
export default async (page, bridge, mark) => {
  const measure = async () => {
    try {
      const m = await page.evaluate(() => {
        const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; };
        const body = document.querySelector('.mail-body'), subj = document.querySelector('.mail-subject'), hdr = document.querySelector('.mail-headers') || document.querySelector('.mail-details');
        const lines = (el) => { if (!el) return []; const rg = document.createRange(); rg.selectNodeContents(el); return [...rg.getClientRects()].filter(r => r.width > 2).map(r => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) })); };
        const fs = (el) => el && getComputedStyle(el).fontSize;
        const mc = document.querySelector('.mail-client'); const pane = document.querySelector('.mail-read-pane'); const list = document.querySelector('.mail-list-pane');
        const bl = lines(body);
        const ys = [...new Set(bl.map(r => r.y))].sort((a, b) => a - b);
        return { client: R(mc), clientOffsetW: mc.offsetWidth, scale: +(mc.getBoundingClientRect().width / mc.offsetWidth).toFixed(3), listPane: R(list), readPane: R(pane), subj: R(subj), hdr: R(hdr), body: R(body),
          bodyLineCount: ys.length, bodyRects: bl.slice(0, 40), bodyTextH: bl.length ? Math.round(Math.max(...bl.map(r => r.y + r.h)) - Math.min(...bl.map(r => r.y))) : 0, bodyLineH: bl.length ? Math.max(...bl.map(r => r.h)) : 0,
          fontPx: { subject: fs(subj), headers: fs(hdr), body: fs(body) }, readPaneScroll: pane && { scrollH: pane.scrollHeight, clientH: pane.clientHeight },
          bodyWords: body ? body.innerText.trim().split(/\s+/).length : 0, bodyText: body && body.innerText.replace(/\s+/g, ' ').slice(0, 400) };
      });
      mark('narrow-text', m);
    } catch (e) { mark('narrow-text-error', { err: String(e.message || e) }); }
  };
  const m2 = (label, data) => { const r = mark(label, data); if (label === 'card-open') measure(); return r; };
  return makeRun(false)(page, bridge, m2);
};
