// t05c_inbox_same: the r2 trailer's `inbox` shot (beat 13). The six-row "A leaver's week" inbox list, static, with REUBEN'S PREVIEW SHOWN ("Can I use your login for ten minutes? I'm locked out."), because v29 says the same
// requests come back and the echo needs all three of the offer, the login request and the sign-in prompt. The "0 of 6 sorted" progress line is hidden with visibility:hidden (the list does not move), the team tally,
// verdict hints and buttons hidden, the pointer parked off the panel, focus blurred, row 1's background matched to row 2's. Nothing is opened; no row is clicked; no verdict button is shown.
// Entry state: as t05 (kiosk opens on the Raise a concern launch; setup() completes the form off camera by chip id, then the kiosk is on the inbox launch panel):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t05c_inbox_same \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"play\"]}" "--hide-hud --zoom-step 1"
//   9:16 and 1:1: t05d_inbox_same_narrow (.mail-client capped at 560 px, as t05b).
// setup(): Open the form, Start, picks the four fact chips by data-chip id (fc_offer_what/when/where/who; t05 matched chip text, and "Tuesday evening" no longer exists: the chip reads "in the evening, at 19:42"), Check my report, Done.
// Body: Open the inbox, Start, wait for six rows, park pointer, blur, fix row 1 background if needed, hold 4.5 s, end.
// Marks: kiosk-buttons, list (row texts, in order), row_boxes, client-box, progress-hidden (visibility of .tri-progress), row-bg (row 1 and row 2 computed backgrounds, before and after any fix), reuben-preview, frame:list (mid-hold), end.
// Asserts: six rows; order offer / Reuben / ... / Ross export / ... / Hana; Reuben's preview shown (text includes "login"); .tri-progress and .aw-team-tally not visible (visibility hidden); no .tri-actions visible;
//   row 1 and row 2 computed backgrounds equal; no row has the selected class and none is focused; nothing opened (the card is not shown).
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, narrow } from './_ca16.mjs';

export async function setup(page, bridge) {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  await pressButton(page, /Open the form/); await sleep(900);
  await pressButton(page, /^Start$/); await sleep(1000);
  for (const id of ['fc_offer_what', 'fc_offer_when', 'fc_offer_where', 'fc_offer_who']) {
    const ok = await page.evaluate((i) => { const b = document.querySelector(`.cf-chip[data-chip="${i}"]`); if (!b) return false; b.click(); return true; }, id);
    if (!ok) throw new Error('setup: chip not found ' + id);
    await sleep(350);
  }
  await sleep(300); await pressButton(page, /Check my report/); await sleep(1200);
  await pressButton(page, /^Done$/); await sleep(1500);
  if (!(await waitButton(page, /Open the inbox/, 10000))) throw new Error('inbox launch never showed; buttons: ' + JSON.stringify(await buttons(page)));
  await sleep(400);
}

const rowBg = (page) => page.$$eval('.mail-row', els => els.slice(0, 2).map(e => getComputedStyle(e).backgroundColor));

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  // progress line hidden but still taking its space; team tally, verdict hints and buttons hidden; selected ring and focus outlines gone (as t05)
  await page.addStyleTag({ content: '.tri-progress{visibility:hidden !important} .aw-team-tally{visibility:hidden !important} span.tri-verdict-hint{visibility:hidden !important} .tri-actions{visibility:hidden !important} .mail-row.selected{border-color:rgba(0,0,0,0) !important} .mail-row, .mail-row:focus, .mail-row:focus-visible, .mail-client *:focus, .mail-client *:focus-visible{outline:none !important;box-shadow:none !important}' });
  mark('kiosk-buttons', { b: await buttons(page) });
  await pressButton(page, /Open the inbox/); await sleep(900);
  await pressButton(page, /^Start$/); await sleep(1200);
  if (narrowed) await narrow(page, '.mail-client', 560);
  await page.mouse.move(1500, 1000);
  await page.evaluate(() => { const a = document.activeElement; if (a && a !== document.body) a.blur(); });
  await sleep(400);
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').trim()));
  mark('list', { rows });
  if (rows.length !== 6) throw new Error('expected 6 inbox rows, saw ' + rows.length);
  if (!/Opportunities|We pay|remote access/i.test(rows[0]) || !/Reuben/.test(rows[1]) || !/Ross|export/i.test(rows[3]) || !/Hana/i.test(rows[5])) throw new Error('row order is not offer / Reuben / ? / Ross / ? / Hana: ' + JSON.stringify(rows));
  mark('reuben-preview', { text: rows[1] });
  if (!/login/i.test(rows[1])) throw new Error("Reuben's preview is not shown: " + rows[1]);
  mark('row_boxes', await page.$$eval('.mail-row', els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })));
  mark('client-box', await page.evaluate(() => { const c = document.querySelector('.mail-client'); const r = c && c.getBoundingClientRect(); return r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null; }));
  // row 1 against row 2: in t05 row 1 was lighter (42,54,89 against 38,44,76), a selected or focus state. Match it to row 2's if it differs.
  let bg = await rowBg(page); mark('row-bg', { stage: 'before', bg });
  if (bg[0] !== bg[1]) {
    await page.addStyleTag({ content: `.mail-row.selected,.mail-row:first-child{background-color:${bg[1]} !important}` });
    await sleep(200); bg = await rowBg(page); mark('row-bg', { stage: 'after-fix', bg });
  }
  if (bg[0] !== bg[1]) throw new Error('row 1 background still differs from row 2: ' + JSON.stringify(bg));
  const state = await page.evaluate(() => ({
    progressVisibility: getComputedStyle(document.querySelector('.tri-progress') || document.body).visibility,
    tally: (() => { const e = document.querySelector('.aw-team-tally'); return e ? getComputedStyle(e).visibility : 'absent'; })(),
    actions: (() => { const e = document.querySelector('.tri-actions'); return e ? getComputedStyle(e).visibility : 'absent'; })(),
    selected: document.querySelectorAll('.mail-row.selected').length,
    focused: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.mail-row')),
    cardOpen: !!document.querySelector('.tri-sheet, .tri-locked')
  }));
  mark('progress-hidden', state);
  if (state.progressVisibility !== 'hidden' || (state.tally !== 'hidden' && state.tally !== 'absent') || (state.actions !== 'hidden' && state.actions !== 'absent') || state.focused || state.cardOpen) throw new Error('inbox list state wrong: ' + JSON.stringify(state));
  await sleep(2200); mark('frame:list'); await sleep(2300); // 4.5 s hold from the checks
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
