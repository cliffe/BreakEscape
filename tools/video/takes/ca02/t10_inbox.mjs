// t10_inbox (r4, 30 Nov): one take gives every inbox shot (define, item, choice, lesson_a, lesson_b) so the unread dots stay in step. Entry as t05_inbox_list run B.
// Sections (hold): list 9.0 s; item (row 4 Jordan Kerr, verdict row hidden) 7.0; choice (verdict row shown, pointer left of Trust) 4.5; real_pdf (row 3 Tendai) 4.5;
//   real_word (row 5 Darius) 4.5; trap (row 4 again) 7.0. "0 of 7 sorted" hidden with visibility:hidden throughout; no row focused in the list; the verdict row hidden in every section but choice.
// Presses no verdict, ticks nothing, never Esc.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca02_cv_lures t10_inbox "--set episode_e2_cv_lures_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_recruiter_contact_attempts=1" "--hide-hud --zoom-step 1"
// Marks: kiosk-open, inbox-open, start, list, list-box, row_boxes, click-item, card-open, card-box, label-box, line-boxes, ask-box, buttons-on, buttons-box, pointer-rest, click-real-pdf, real-card-open,
//   real-card-box, click-real-word, real-card-open (word), click-trap, trap-card-open (+ boxes), end; frame:* per section.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, mouseClick, waitVisible, addCss, narrowPanel } from './_ca02.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }

const HIDE = '.tri-per-flag-note,.tri-perflag-note,.aw-team-tally,.mail-tally,.tri-tally,.tri-progress{visibility:hidden !important}';
const HIDE_VERDICTS = '.tri-actions{visibility:hidden !important}';
const box = (page, sel, re) => page.evaluate(([sel, re]) => {
  const els = [...document.querySelectorAll(sel)].filter(e => e.offsetParent && (!re || new RegExp(re, 'i').test(e.textContent)));
  if (!els.length) return null;
  const r = els.map(e => e.getBoundingClientRect()); const x0 = Math.min(...r.map(b => b.left)), y0 = Math.min(...r.map(b => b.top)), x1 = Math.max(...r.map(b => b.right)), y1 = Math.max(...r.map(b => b.bottom));
  return { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0), n: els.length };
}, [sel, re ? re.source : null]);

async function dump(page, mark, tag) {
  const d = await page.evaluate(() => {
    const out = {};
    const pane = document.querySelector('.mail-read-pane, .tri-panel, .mail-reader');
    out.pane = pane ? pane.className : null;
    out.kids = pane ? [...pane.querySelectorAll('*')].filter(e => e.children.length === 0 && e.offsetParent && e.textContent.trim()).slice(0, 40).map(e => e.className.toString().slice(0, 40) + '|' + e.textContent.trim().slice(0, 50)) : null;
    out.btn = [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.className.toString().slice(0, 40) + '|' + b.textContent.trim().slice(0, 30));
    return out;
  });
  mark('dom-' + tag, d);
}

async function cardBoxes(page, mark, prefix, full) {
  mark(prefix + 'card-box', await box(page, '.mail-read-pane, .mail-reader'));
  if (full) {
    mark('label-box', await box(page, '.mail-chip-attachment, [class*="attach"]'));
    mark('ask-box', await box(page, '.mail-body'));
    const lines = await page.evaluate(() => {
      const b = document.querySelector('.mail-body'); if (!b) return [];
      const rg = document.createRange(); rg.selectNodeContents(b);
      const seen = new Map();
      for (const r of rg.getClientRects()) { const k = Math.round(r.top / 4); if (!seen.has(k)) seen.set(k, { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }); else { const o = seen.get(k); o.w = Math.max(o.w, Math.round(r.right - o.x)); } }
      return [...seen.values()].sort((a, b) => a.y - b.y);
    });
    mark('line-boxes', { lines });
  }
}

export async function run(page, bridge, mark, { narrow = false } = {}) {
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitButton(page, /Open the inbox/, 10000))) throw new Error('kiosk is not on the Defend panel; buttons: ' + JSON.stringify(await buttons(page)));
  await page.mouse.move(1750, 950); await sleep(1000);
  await pressButton(page, /Open the inbox/); mark('inbox-open'); await sleep(1200);
  await pressButton(page, /^Start$/); mark('start');
  await waitVisible(page, 'button.mail-row, .mail-row');
  await addCss(page, HIDE); await addCss(page, HIDE_VERDICTS);
  if (narrow) await narrowPanel(page, '.mail-client', 760);
  await page.mouse.move(1750, 950); await sleep(600);
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 90)));
  if (rows.length !== 7) throw new Error('expected 7 inbox rows, saw ' + rows.length + ': ' + JSON.stringify(rows));
  mark('list', { rows }); mark('frame:list');
  mark('list-box', await box(page, '.mail-list'));
  mark('row_boxes', { rows: await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; })) });
  await sleep(9000);
  // item
  mark('click-item');
  await mouseClick(page, '.mail-row', /Jordan/i, { steps: 16, dwell: 250 }); mark('card-open'); await sleep(400);
  await page.mouse.move(1750, 950); await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await sleep(300); mark('frame:item');
  await dump(page, mark, 'item');
  await cardBoxes(page, mark, '', true);
  const t = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  mark('item-text', { jordan: /Jordan Kerr/.test(t), label: (t.match(/CV_JKerr_protected\.doc/) || [null])[0], enable: /Enable Editing/.test(t) });
  await sleep(6300);
  // choice
  await page.evaluate(() => { const s = document.createElement('style'); s.id = 'hv-off'; document.head.appendChild(s); });
  await page.evaluate(() => { document.querySelectorAll('style').forEach(s => { if (s.textContent.includes('.tri-actions{visibility:hidden')) s.disabled = true; }); });
  await sleep(200); mark('buttons-on');
  mark('buttons-box', await box(page, '.tri-actions'));
  const tb = await page.evaluate(() => { const b = [...document.querySelectorAll('.tri-verdict')].find(x => /Trust/i.test(x.textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; });
  mark('trust-box', tb);
  if (tb) { await page.mouse.move(tb.x - 30, tb.y + tb.h / 2, { steps: 14 }); }   // just left of Trust, not over it
  mark('pointer-rest'); await sleep(300); mark('frame:choice');
  await sleep(4200);
  await page.evaluate(() => { document.querySelectorAll('style').forEach(s => { if (s.textContent.includes('.tri-actions{visibility:hidden')) s.disabled = false; }); });
  await page.mouse.move(1750, 950); await sleep(300);
  // real_pdf
  mark('click-real-pdf'); await mouseClick(page, '.mail-row', /Tendai/i, { steps: 16, dwell: 250 }); mark('real-card-open'); await sleep(300); mark('frame:real_pdf');
  await page.mouse.move(1750, 950); await cardBoxes(page, mark, 'real-', false); await sleep(4200);
  // real_word
  mark('click-real-word'); await mouseClick(page, '.mail-row', /Darius/i, { steps: 16, dwell: 250 }); mark('real-card-open-word'); await sleep(300); mark('frame:real_word');
  await page.mouse.move(1750, 950); await cardBoxes(page, mark, 'real-word-', false); await sleep(4200);
  // trap again
  mark('click-trap'); await mouseClick(page, '.mail-row', /Jordan/i, { steps: 16, dwell: 250 }); mark('trap-card-open'); await sleep(300); mark('frame:trap');
  await page.mouse.move(1750, 950); await cardBoxes(page, mark, 'trap-', true); await sleep(6700);
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, {});
