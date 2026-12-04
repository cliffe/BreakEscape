// t26_reply_board: their_seat shot (script r4, take t26): the reply board. The send stage ("Your offer", the offer line, "Send to all eight") is on screen from the first frame;
// Send is pressed at about 3.0 s so the click lands near the spoken "Send"; the board is drawn whole on Send (reply-board-minigame.js, _renderSend -> model.send() -> render()),
// so both replies (Number 3 "Not interested.", Number 5 "Who is this?") must be on screen within 0.6 s of the click, with the counter and pips in frame. Held to 11.375 s. Never touches the reveal ("What you got").
// Entry state: the `play` stage is next (brief, mistake, flip done). setup() opens the kiosk and presses "Take the seat" off camera, so recording starts on the send stage. kit_quiet keeps the office silent.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t26_reply_board \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\"]} --set kit_quiet=true" "--hide-hud --zoom-step 1"
// Marks: player-sprite, send_stage (+ box of the offer and the button), send, board, reply3, reply5, counter-box, row-boxes, frame:send, frame:board, end (at 11.4 s).
import { sleep, prepare, openKiosk, pressButton, waitButton, spriteCheck, narrow } from './_ca16.mjs';

const HOLD_SEND_MS = 3000, END_MS = 11375;
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);

export async function setup(page, bridge, opts = {}) {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  await sleep(600);
  await pressButton(page, /Take the seat/i);
  if (!(await page.waitForSelector('.rb-send', { timeout: 10000 }).catch(() => null))) throw new Error('reply board send stage never showed');
  if (opts.narrowed) await narrow(page, '.minigame-container.minigame-framed', 520);
  await sleep(500);
}

export async function run(page, bridge, mark, opts = {}) {
  await spriteCheck(page, mark);
  const t0 = Date.now(); const at = (ms) => { const w = t0 + ms - Date.now(); return w > 0 ? sleep(w) : null; };
  const g = (await bridge.getState()).globals || {};
  mark('send_stage', { offer: await box(page, '.rb-offer'), send: await box(page, '.rb-send'), root: await box(page, '.rb-root'), heading: await page.evaluate(() => (document.querySelector('.rb-heading') || {}).innerText) });
  mark('frame:send');
  await at(HOLD_SEND_MS);
  mark('send'); const tSend = Date.now(); await page.click('.rb-send');
  // the board is drawn whole: poll for the rows
  let r3 = null, r5 = null;
  while (Date.now() - tSend < 2000 && !(r3 && r5)) {
    const rows = await page.evaluate(() => [...document.querySelectorAll('.rb-option[data-slot]')].map(l => ({ slot: l.dataset.slot, text: l.innerText.replace(/\s+/g, ' ').trim() })));
    if (rows.length) mark('board', { rows: rows.length, heading: await page.evaluate(() => (document.querySelector('.rb-heading') || {}).innerText) });
    if (!r3 && rows.some(r => r.slot === '3' && /Not interested/.test(r.text))) { r3 = (Date.now() - tSend) / 1000; mark('reply3', { plusS: +r3.toFixed(2) }); }
    if (!r5 && rows.some(r => r.slot === '5' && /Who is this/.test(r.text))) { r5 = (Date.now() - tSend) / 1000; mark('reply5', { plusS: +r5.toFixed(2) }); }
    if (!(r3 && r5)) await sleep(40);
  }
  if (r3 === null || r5 === null || r3 > 0.6 || r5 > 0.6) throw new Error('replies not on screen within 0.6 s of Send: ' + JSON.stringify({ r3, r5 }));
  mark('counter-box', { counter: await box(page, '.rb-counter'), pips: await box(page, '.rb-pips'), text: await page.evaluate(() => document.querySelector('.rb-counter').innerText) });
  mark('row-boxes', await page.evaluate(() => [...document.querySelectorAll('.rb-option[data-slot]')].map(l => { const r = l.getBoundingClientRect(); return { slot: l.dataset.slot, y: Math.round(r.y), h: Math.round(r.height), x: Math.round(r.x), w: Math.round(r.width) }; })));
  await sleep(500); mark('frame:board');
  const never = await page.evaluate(() => /What you got|firm's side|The board goes quiet/i.test(document.body.innerText));
  if (never) throw new Error('a forbidden stage is on screen');
  await at(END_MS); mark('end');
}

export default (page, bridge, mark) => run(page, bridge, mark);
