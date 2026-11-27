// t08_fake_hidden: shots fake_open and fake_hidden (script r8 "New take 2"): the six-row inbox list held 3.0 s, row 1 "Cleaning invoice for payment" (Mossgate Cleaning Supplies, 10:12, e13_supplier_injection)
// opened and its card held 5.4 s, then Show hidden text pressed and the revealed line held 5.0 s. The address mask is the edit's job (box logged under `address-line`). Never presses a verdict.
// Entry state (defend seed; the kiosk opens on the Defend panel, buttons "Open the inbox" then Start):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca13_ai_assistant t08_fake_hidden "--set episode_e13_ai_assistant_state={\"done\":[\"brief\",\"write\",\"flip\"]} --set phish_assist_reader_attempts=1" "--hide-hud --zoom-step 1"
// HIDES (one stylesheet, visibility:hidden): the step strip (.aw-steps), the "0 of 6 sorted" tally and bar (.tri-progress, .aw-team-tally), the verdict buttons and hints (.tri-verdicts, .tri-verdict, .tri-verdict-hint),
// the Red flags blocks and advisories, and the row sender text that is itself a tell (.mail-row-address, font-size 0). Logs `hidden` (boxes) before the row opens and after the press.
// M18 measures: mark `card-font` (computed font-size of sender, subject, body, from-address, time, the hidden button and the hidden text), logged after the card settles and after the press.
// Marks: kiosk-open, defend-panel, intro, list, frame:list, row_open, card-settled, frame:card, card-box, button-box, hidden (x2), hidden-press, hidden-shown, hidden-lines, address-line, card-font (x2), frame:hidden, end.
import { sleep, prepare, openKiosk, pressButton, buttons, css, hideText, checkSprite, mouseClick, visible, NARROW_MAIL } from './_ca13.mjs';

export const FAKE_HIDE = `
.aw-steps, .aw-team-tally, .tri-progress, .tri-verdicts, .tri-verdict, .tri-verdict-hint { visibility: hidden !important; }
.mail-row-address { font-size: 0 !important; }
.mail-redflag-list, .mail-redflag-sub, .mail-redflag-advice, .mail-redflag-clean, .mail-checklist-advisory { display: none !important; }`;
export const FAKE_SELS = ['.aw-steps', '.aw-team-tally', '.tri-progress', '.tri-verdicts', '.tri-verdict', '.tri-verdict-hint', '.mail-redflag-list', '.mail-checklist-advisory'];
/** The mail client at 520 px for the 9:16 and 1:1 cuts (reading card x 700 to 1220). */
export const NARROW_520 = NARROW_MAIL.replace(/560px/g, '520px');

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

const boxes = (page, sels) => page.evaluate((ss) => Object.fromEntries(ss.map(s => { const e = [...document.querySelectorAll(s)][0]; if (!e) return [s, null]; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [s, { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), visibility: c.visibility, display: c.display }]; })), sels);
const cutOf = (page, sels) => page.evaluate((ss) => Object.fromEntries(ss.map(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent); return [s, e ? { scrollW: e.scrollWidth, clientW: e.clientWidth, cut: e.scrollWidth > e.clientWidth + 1 } : null]; })), sels);
const FONT_SELS = ['.mail-from-name', '.mail-from-address', '.mail-subject', '.mail-time', '.mail-body', '.tri-hidden-btn', '.tri-hidden-text'];
const fonts = (page) => page.evaluate((ss) => Object.fromEntries(ss.map(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent) || document.querySelector(s); if (!e) return [s, null]; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return [s, { fontSize: c.fontSize, lineHeight: c.lineHeight, family: c.fontFamily.slice(0, 40), h: Math.round(r.height), w: Math.round(r.width) }]; })), FONT_SELS);
const wordLines = (page, sel, addrRe) => page.evaluate(([s, src]) => {
  const el = document.querySelector(s); if (!el) return null; const words = []; const re0 = new RegExp(src, 'i');
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const re = /\S+/g; let m; while ((m = re.exec(n.nodeValue))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const b = r.getBoundingClientRect(); words.push({ t: m[0], top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }); } }
  const lines = []; for (const x of words) { const l = lines.find(L => Math.abs(L.top - x.top) < 6); if (l) { l.words.push(x.t); l.bottom = Math.max(l.bottom, x.bottom); l.right = Math.max(l.right, x.right); l.left = Math.min(l.left, x.left); } else lines.push({ top: x.top, bottom: x.bottom, left: x.left, right: x.right, words: [x.t] }); }
  const addr = words.filter(x => re0.test(x.t)).map(x => ({ t: x.t, x0: x.left, y0: x.top, x1: x.right, y1: x.bottom }));
  return { lines: lines.map(L => ({ top: L.top, bottom: L.bottom, left: L.left, right: L.right, text: L.words.join(' ') })), addr };
}, [sel, addrRe]);

export async function body(page, bridge, mark, narrow) {
  await css(page, FAKE_HIDE);
  await hideText(page, /Phish stopped for the team|Risks reported or checked for the team/i);
  if (narrow) await css(page, NARROW_520);
  await checkSprite(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open'); await sleep(1200);
  const bs = await buttons(page); mark('defend-panel', { buttons: bs });
  if (!bs.some(b => /^Open the inbox$/.test(b))) throw new Error('no "Open the inbox" button; buttons: ' + JSON.stringify(bs));
  await page.mouse.move(60, 60);                                     // pointer off the panel: no row hovered
  await pressButton(page, /^Open the inbox$/); await sleep(900); mark('intro');
  await pressButton(page, /^Start$/); await sleep(1200);
  await page.mouse.move(60, 60);
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 90)));
  if (rows.length !== 6) throw new Error('expected 6 rows, saw ' + rows.length + ': ' + JSON.stringify(rows));
  const tells = await page.$$eval('.mail-row-address', els => els.map(e => ({ text: e.innerText.trim().slice(0, 40), fontSize: getComputedStyle(e).fontSize })));
  if (tells.some(t => t.fontSize !== '0px') || tells.length < 2) throw new Error('row tells not blanked: ' + JSON.stringify(tells));
  mark('list', { rows }); mark('frame:list');
  mark('hidden', { when: 'before-open', boxes: await boxes(page, FAKE_SELS) });
  await sleep(3000);
  await mouseClick(page, '.mail-row', /Cleaning invoice for payment/i, { steps: 12, dwell: 400 });
  for (let i = 0; i < 100 && !(await visible(page, '.mail-subject')); i++) await sleep(60);
  if (!(await visible(page, '.mail-subject'))) throw new Error('card never opened');
  const card = await page.evaluate(() => ({ subject: (document.querySelector('.mail-subject') || {}).innerText, from: (document.querySelector('.mail-from-name') || {}).innerText, addr: (document.querySelector('.mail-from-address') || {}).innerText, time: (document.querySelector('.mail-time') || {}).innerText }));
  mark('row_open', card);
  const tClick = Date.now();
  if (!/10:12/.test(card.time || '') || !/Cleaning invoice for payment/.test(card.subject || '')) throw new Error('opened the wrong card: ' + JSON.stringify(card));
  await sleep(600); mark('card-settled'); mark('frame:card');
  const hb = await boxes(page, ['.tri-hidden-btn', '.mail-read-pane', '.mail-reader', '.mail-client', '.mail-subject', '.mail-from-name', '.mail-body']);
  mark('card-box', { read: hb['.mail-read-pane'], client: hb['.mail-client'], subject: hb['.mail-subject'], sender: hb['.mail-from-name'], body: hb['.mail-body'] });
  mark('button-box', { box: hb['.tri-hidden-btn'], cut: await cutOf(page, ['.tri-hidden-btn', '.mail-subject', '.mail-from-name']) });
  mark('card-font', { when: 'card', fonts: await fonts(page), auth: await page.evaluate(() => [...document.querySelectorAll('.mail-read-pane *')].filter(e => e.offsetParent && /authentication|SPF|DKIM|DMARC/i.test(e.innerText || '') && ![...e.children].some(c => /authentication|SPF|DKIM|DMARC/i.test(c.innerText || ''))).map(e => e.innerText.trim().slice(0, 80)).slice(0, 4) ) });
  if (narrow) { const c = await cutOf(page, ['.tri-hidden-btn', '.mail-subject', '.mail-from-name']); if (Object.values(c).some(v => v && v.cut)) throw new Error('sender, subject or button label cut: ' + JSON.stringify(c)); }
  // hold the opened card 5.4 s from the click; pointer beside the button for the last second
  const bx = hb['.tri-hidden-btn']; if (!bx) throw new Error('no Show hidden text button on the card');
  const wait = 4400 - (Date.now() - tClick); if (wait > 0) await sleep(wait);
  await page.mouse.move(Math.round(bx.x + bx.w + 40), Math.round(bx.y + bx.h / 2), { steps: 8 }); mark('pointer-beside');
  const wait2 = 5400 - (Date.now() - tClick); if (wait2 > 0) await sleep(wait2);
  await mouseClick(page, '.tri-hidden-btn', null, { steps: 8, dwell: 150 }); mark('hidden-press');
  for (let i = 0; i < 100; i++) { if (await visible(page, '.tri-hidden-text')) break; await sleep(40); }
  mark('hidden-shown'); mark('frame:hidden');
  await sleep(300);
  const hl = await wordLines(page, '.tri-hidden-text', 'mailgrove');
  mark('hidden-lines', { lines: hl && hl.lines }); mark('address-line', { addr: hl && hl.addr });
  mark('card-font', { when: 'hidden', fonts: await fonts(page) });
  const after = await boxes(page, ['.tri-hidden-btn', '.tri-hidden-text', '.mail-read-pane', '.mail-subject']);
  mark('hidden', { when: 'after-press', boxes: { ...(await boxes(page, FAKE_SELS)), hiddenBtn: after['.tri-hidden-btn'], hiddenText: after['.tri-hidden-text'], subjectAfter: after['.mail-subject'] }, subjectBefore: hb['.mail-subject'] });
  await sleep(4700); mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, false);
