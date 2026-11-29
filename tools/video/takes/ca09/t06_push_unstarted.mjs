// t06_push_unstarted: the Defend inbox with the 02:40 sign-in prompt (the one you did not start). Verdict buttons, the verdict bar and the
// "N of 8 sorted" count are hidden with visibility:hidden (nothing reflows), so no score or choice shows. Nothing is pressed except opening the 02:40 row.
// Entry state (defend, as t04):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca09 t06_push_unstarted "--set episode_e9_passwords_state={\"done\":[\"brief\",\"osint\",\"guess\",\"flip\"]} --set guess_e9_landed=true" "--hide-hud --zoom-step 1"
// Order: Open the inbox, Start; list held 3.0 s with the pointer parked off the panel; hover the Question rows 4 to 8 (spare); focus the 02:40 row
// (keyboard focus ring, no click), move onto it and dwell 4.0 s; click it; hold the card 8.5 s with the pointer parked on that row.
// Marks: player-sprite, hide-applied, inbox-open, start, list-up, rows_hover_start, hover-row:<n>, rows_hover_end, focus-0240, hover-0240, click-0240, card-open, hold-end.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, visible, waitVisible, mouseClick, DEFEND_HIDE_CSS, NARROW_CSS, addCss, textShowing, checkSprite } from './_ca09.mjs';

export const HIDE_CSS = `.triage-client .tri-verdicts, .triage-client .tri-actions, .triage-client .tri-progress { visibility: hidden !important; }`;

export const makeSetup = (narrow) => async (page, bridge, mark) => {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  if (!(await waitButton(page, /Open the inbox/, 10000))) throw new Error('kiosk is not on the Defend panel; buttons: ' + JSON.stringify(await buttons(page)));
  await addCss(page, DEFEND_HIDE_CSS);
  await addCss(page, HIDE_CSS);
  if (narrow) await addCss(page, NARROW_CSS(560));
  if (mark) { await checkSprite(page, mark); mark('hide-applied'); }
  await page.mouse.move(40, 40);
  await sleep(500);
};
const hiddenAll = (page, sel) => page.evaluate((s) => { const els = [...document.querySelectorAll(s)]; return { n: els.length, bad: els.filter(e => getComputedStyle(e).visibility !== 'hidden').length }; }, sel);
export const makeRun = () => async (page, bridge, mark) => {
  const T0 = Date.now(); const at = async (s) => { const w = T0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); };
  await checkSprite(page, mark);
  await at(0.4); await pressButton(page, /Open the inbox/); mark('inbox-open');
  await at(1.4); await pressButton(page, /^Start$/); mark('start');
  await waitVisible(page, '.mail-row');
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).length);
  if (rows !== 8) throw new Error('expected 8 rows, saw ' + rows);
  if (await textShowing(page, /Risks reported or checked/)) throw new Error('team tally showing');
  const prog = await hiddenAll(page, '.tri-progress');
  if (prog.n < 1 || prog.bad) throw new Error('.tri-progress not hidden: ' + JSON.stringify(prog));
  await page.mouse.move(40, 40);
  mark('list-up', { rows }); mark('frame:list_up');
  await sleep(3000);
  // spare: hover Question rows 4 to 8, no card open
  const pw = [/Which password is stronger/i, /password for the new Fuelr/i, /security question/i, /How to sign in/i, /sticky note/i];
  mark('rows_hover_start');
  for (let i = 0; i < pw.length; i++) {
    await mouseClick(page, '.mail-row', pw[i], { steps: 22, dwell: 450, click: false });
    mark('hover-row:' + (i + 1)); await sleep(350);
  }
  mark('rows_hover_end');
  if (await visible(page, '.tri-verdict')) throw new Error('a card is open during the row hover');
  // give the 02:40 row keyboard focus before the pointer arrives
  const foc = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.mail-row')].find(x => x.offsetParent && /02:40/.test((x.innerText || '').replace(/\s+/g, ' ')));
    if (!row) return { err: 'no 02:40 row' };
    row.focus({ focusVisible: true });
    const active = document.activeElement === row;
    return { err: null, active, outline: getComputedStyle(row).outlineStyle, focusVisible: row.matches(':focus-visible') };
  });
  if (foc.err || !foc.active || foc.outline === 'none') throw new Error('02:40 row focus/outline failed: ' + JSON.stringify(foc));
  mark('focus-0240', foc);
  await mouseClick(page, '.mail-row', /02:40/, { steps: 22, dwell: 100, click: false });
  mark('hover-0240'); mark('frame:list_0240');
  await sleep(4000);
  const still = await page.evaluate(() => { const a = document.activeElement; return { text: a && (a.innerText || '').replace(/\s+/g, ' ').slice(0, 60), outline: a && getComputedStyle(a).outlineStyle }; });
  if (!/02:40/.test(still.text || '') || still.outline === 'none') throw new Error('focus left the 02:40 row: ' + JSON.stringify(still));
  mark('focus-held', still);
  const pt = await mouseClick(page, '.mail-row', /02:40/, { steps: 4, dwell: 150, click: true });
  mark('click-0240');
  await waitVisible(page, '.tri-verdict', null, 15000).catch(() => {});
  // verdicts are visibility:hidden but still "visible" to offsetParent: wait for the card text instead
  const t0 = Date.now(); let txt = '';
  while (Date.now() - t0 < 10000) { txt = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')); if (/trying to sign in/i.test(txt)) break; await sleep(80); }
  for (const need of [/02:40/, /outside the UK/i, /Windows PC/i]) if (!need.test(txt)) throw new Error('card text lacks ' + need + '; text: ' + txt.slice(0, 300));
  await sleep(500); // card fully drawn
  mark('card-open'); mark('frame:card_open');
  const v = await hiddenAll(page, '.tri-verdict'); const a = await hiddenAll(page, '.tri-actions');
  if (v.n < 1 || v.bad) throw new Error('.tri-verdict not hidden: ' + JSON.stringify(v));
  if (a.n < 1 || a.bad) throw new Error('.tri-actions not hidden: ' + JSON.stringify(a));
  if (await textShowing(page, /\d+ of 8 sorted/i)) throw new Error('sorted count showing');
  await page.mouse.move(pt.x, pt.y, { steps: 2 });
  await sleep(8500); mark('hold-end');
  const pp = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  if (!/trying to sign in/i.test(pp)) throw new Error('card closed during the hold');
  await sleep(300);
};
export const setup = makeSetup(false);
export default makeRun();
