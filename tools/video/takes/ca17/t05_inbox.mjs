// t05_inbox (r6, 28 Nov): ONE continuous take that the edit cuts into two shots, `inbox_list` and `inbox_card`, with contiguous source and a `cut` join on the `card-open` frame.
// Entry state (the kiosk enters through the episode state global; the sort drill is already done): the launch must offer "Open the inbox".
//   tools/video/takes/run-take.sh ca17_acceptable_use_defend t05_inbox '--set episode_e17_acceptable_use_defend_state={"done":["brief","play","flip"],"practice":{"done":true},"drill":{"done":true,"total":9,"placed":9}}' "--hide-hud --zoom-step 1"
// Body: "Open the inbox", Start. The six-row list is up with the cursor parked at 40,40 (off every row) and nothing opened. List clock T0 = the mark `list-up` (rows visible; the mark lags the picture a little,
// so the cut points are checked on frames). The cursor leaves its park spot at T0 + 4.0 s and travels to the last row (Formatmoor, row 6 of 6, `e17_free_tool`) in 8 steps over 0.4 s, and clicks it at T0 + 4.4 s.
// The opened card is then held 3.4 s (the spec is at least 3.1 s after `card-open`); nothing is pressed. INBOX_HIDE_CSS hides the tally, brief, flags, verdict hint words, verdict buttons and the selected-row ring.
// Marks: kiosk-open, launch-panel, inbox-open, start, list-up (rows, panel), list-park, move-start, row-click, card-open, card-state (boxes), card-end, end; frame:list-up, frame:card.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, waitVisible, addCss, textShowing, chain, checkSprite, INBOX_HIDE_CSS, NARROW_INBOX_CSS } from './_ca17.mjs';

export const makeSetup = (narrow) => async (page, bridge) => {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  const bs = await buttons(page);
  if (!bs.some(b => /^Open the inbox/.test(b))) throw new Error('entry state wrong: no "Open the inbox"; buttons: ' + JSON.stringify(bs));
  await addCss(page, INBOX_HIDE_CSS);
  if (narrow) await addCss(page, NARROW_INBOX_CSS(760));
  await sleep(500);
};
const R = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; };
export const makeRun = (narrow) => async (page, bridge, mark) => {
  await checkSprite(page, mark, { strict: false });
  mark('launch-panel', { buttons: await buttons(page) });
  await sleep(600);
  await pressButton(page, /^Open the inbox/); mark('inbox-open'); await sleep(900);
  mark('after-open', { buttons: await buttons(page) });
  await pressButton(page, /^Start$/); mark('start');
  await waitVisible(page, '.mail-row');
  await page.mouse.move(40, 40);
  const t0 = Date.now(); mark('list-up');
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 140)));
  mark('list-rows', { n: rows.length, rows, panel: await page.$eval('.mail-client', R) });
  mark('chain', { chain: await chain(page, '.mail-row') });
  if (rows.length !== 6) throw new Error('expected 6 rows, saw ' + rows.length);
  if (!/convert any file|formatmoor/i.test(rows[5])) throw new Error('Formatmoor is not row 6 of 6: ' + JSON.stringify(rows));
  if (await textShowing(page, /Requests handled the right way|Fakes stopped|[1-9]\d* of 6 sorted/)) throw new Error('badge or non-zero tally showing');
  if (await page.evaluate(() => !!document.querySelector('.mail-subject') && !!document.querySelector('.mail-subject').offsetParent)) throw new Error('a card is already open in the list shot');
  mark('frame:list-up');
  const pt = await page.evaluate(() => {
    const e = [...document.querySelectorAll('.mail-row')].filter(x => x.offsetParent)[5]; e.scrollIntoView({ block: 'nearest' });
    const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  // wait out the 4.0 s since list-up, then 8 steps of 50 ms (0.4 s), click at the end (T0 + 4.4 s)
  const wait = 4000 - (Date.now() - t0); if (wait > 0) await sleep(wait);
  mark('list-park', { heldMs: Date.now() - t0 });
  mark('move-start');
  const N = 8;
  for (let i = 1; i <= N; i++) { await page.mouse.move(40 + (pt.x - 40) * i / N, 40 + (pt.y - 40) * i / N); if (i < N) await sleep(50); }
  mark('list-end', { sinceListUpMs: Date.now() - t0 });
  await page.mouse.click(pt.x, pt.y);
  mark('row-click', { at: pt, sinceListUpMs: Date.now() - t0 });
  await waitVisible(page, '.mail-subject');
  mark('card-open');
  const tOpen = Date.now();
  const m = await page.evaluate(() => {
    const R = (r) => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) });
    const subj = document.querySelector('.mail-subject'), body = document.querySelector('.mail-body'), hdr = document.querySelector('.mail-headers');
    const verbs = [...document.querySelectorAll('.tri-verdicts button, .tri-verdicts .minigame-button')].filter(e => e.offsetParent).map(e => ({ t: e.innerText.trim(), v: getComputedStyle(e.closest('.tri-verdicts') || e).visibility, r: R(e.getBoundingClientRect()) }));
    const hint = [...document.querySelectorAll('span.tri-verdict-hint')].map(e => getComputedStyle(e).visibility);
    return { subj: subj && R(subj.getBoundingClientRect()), hdr: hdr && R(hdr.getBoundingClientRect()), body: body && R(body.getBoundingClientRect()), bodyText: body && body.innerText.replace(/\s+/g, ' ').slice(0, 200), subjText: subj && subj.innerText, hdrText: hdr && hdr.innerText.replace(/\s+/g, ' ').slice(0, 100), verbs, hint, panel: R(document.querySelector('.mail-client').getBoundingClientRect()) };
  });
  mark('card-state', m);
  if (!/formatmoor|convert|free/i.test((m.subjText || '') + (m.bodyText || ''))) throw new Error('wrong card opened: ' + m.subjText);
  if (m.hint.some(v => v !== 'hidden')) throw new Error('verdict hint words not hidden');
  if (await textShowing(page, /Requests handled the right way|Fakes stopped/)) throw new Error('badge showing');
  mark('frame:card');
  const left = 3400 - (Date.now() - tOpen); if (left > 0) await sleep(left);
  mark('card-end'); mark('end');
};
export const setup = makeSetup(false);
export default makeRun(false);
