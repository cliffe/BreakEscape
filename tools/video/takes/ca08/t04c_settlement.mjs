// t04c_settlement (script r6, changed take): Ayaan's inbox, Start, the list held 3.0 s, then row 2 "Your settlement payment" opened by a click at its box centre
// (mark card-open), held 6.0 s, cursor left on the list. No verdict is hovered or pressed. The shot starts at card-open - 0.5 s, so "Select a message to read it." shows
// first (marks placeholder-up with its box). Frame check: nothing after "claim." readable in any aspect, no verdict card or counter in the window.
// Entry state:
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca08_after_the_click t04c_settlement \
//     "--set episode_e8_after_the_click_state={\"done\":[\"brief\",\"play\",\"flip\"]} --set phish_takeover_victim_attempts=1" "--hide-hud --zoom-step 1"
// t04d_settlement_narrow runs the same body at 760 px and marks the "claim." end, the From line box, the body line wrap and the reader box (opts.narrow).
import { sleep, pressButton, waitVisible, narrowPanel } from './_ca08.mjs';
import { setupInbox, boxOf, smallestBox, rowBoxes, readerLines, claimEnd } from './_inbox.mjs';

export const setup = setupInbox;

export async function run(page, bridge, mark, { narrow = false, px = 760 } = {}) {
  const T0 = Date.now(); const at = async (s) => { const w = T0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); };
  await at(0.4); await pressButton(page, /Open the inbox/); mark('inbox-open');
  if (narrow) { await narrowPanel(page, '.mail-client', px); await page.addStyleTag({ content: '.se-overlay-close,#minigame-close,.minigame-close-button{display:none !important;}' }); }
  await at(1.3); await pressButton(page, /^Start$/); mark('start');
  await waitVisible(page, '.mail-row'); await sleep(300);
  const rows = await rowBoxes(page);
  if (rows.length !== 6) throw new Error('expected 6 inbox rows, saw ' + rows.length + ': ' + JSON.stringify(rows.map(r => r.text)));
  const idx = rows.findIndex(r => /Your settlement payment/i.test(r.text));
  if (idx !== 1) throw new Error('"Your settlement payment" is not row 2 (index ' + idx + '): ' + JSON.stringify(rows.map(r => r.text)));
  mark('list-up', { rows: rows.map(r => r.text) });
  const ph = await smallestBox(page, /Select a message to read it/i);
  mark('placeholder-up', { placeholder: ph, reader: await boxOf(page, '.mail-reader'), client: await boxOf(page, '.mail-client') }); mark('frame:placeholder');
  // list held 3.0 s after the list is up
  const L0 = Date.now(); const rel = async (s) => { const w = L0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); };
  await rel(3.0);
  const r = rows[idx]; const pt = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  await page.mouse.move(pt.x, pt.y, { steps: 12 }); mark('hover-row', { row: r });
  await sleep(250);
  await page.mouse.down(); await page.mouse.up(); mark('click-row');
  await waitVisible(page, '.tri-verdict');
  mark('card-open'); mark('frame:card-open');
  const C0 = Date.now(); const cr = async (s) => { const w = C0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); };
  await sleep(300);
  const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  if (!/We're ready to settle your claim\./.test(text)) throw new Error('card does not show the settlement opening; text: ' + text.slice(0, 500));
  const reader = await boxOf(page, '.mail-reader');
  mark('card-boxes', {
    reader, subject: await boxOf(page, '.mail-subject'), chip: await smallestBox(page, /Remittance_advice\.pdf/i),
    from: await smallestBox(page, /Ayaan Warsame/i), claimEnd: await claimEnd(page),
    verdicts: await page.evaluate(() => [...document.querySelectorAll('.tri-verdict')].filter(e => e.offsetParent).map(e => { const b = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, ' ').trim().slice(0, 30), x: Math.round(b.x), y: Math.round(b.y), x2: Math.round(b.right), y2: Math.round(b.bottom) }; })),
    team: await smallestBox(page, /Signs reported or checked for the team/i), sorted: await smallestBox(page, /\d+ of \d+ sorted/i),
  });
  if (narrow) mark('card-lines', { lines: await readerLines(page) });
  await cr(3.0); mark('frame:card-hold');
  await cr(6.0); mark('end');
}

export default (page, bridge, mark) => run(page, bridge, mark);
