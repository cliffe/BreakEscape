// t04_service_queue (r6 re-take, silent): the Defend queue, one capture feeding the list, topic and lesson windows. Clock = t from "list" (the queue list first on screen).
//   list    0 to 5.9 s      "0 of 4 sorted", rows, nothing opened, cursor off the panel; the edit window starts below y160 (tally x512-778, y130-158)
//   topic   card1 0.4 to 7.7 s  first Gordon McLeish card, held 7.3 s after the click (at least 7.0 s)
//   lesson  card2 0.4 to 7.7 s  second Gordon McLeish card, held at least 7.0 s; NO sweep, nothing pressed, no Esc (a press shows the reason panel, Esc closes the minigame)
// Entry state (defend seat, no osint):
//   FOOTAGE_ROOT=~/video-takes-local BE_PORT=3456 BE_DISPLAY=<n> tools/video/takes/run-take.sh ca03_helpdesk_reset t04_service_queue \
//     "--set episode_e3_helpdesk_reset_state={\"done\":[\"brief\",\"write\",\"mfa\",\"flip\"]}" "--hide-hud --zoom-step 1"
// Marks: kiosk-open, open_queue, start_click, list (= t0), list_hold_end, card1_open, card1_hold_end, card2_open, card2_hold_end, end; frame:*; measure:<list|card1|card2> (boxes of tally, sorted, rows, claims, verdicts).
// Frame class: .mail-client.triage-client (960 px at x 480-1440 in the 1920 frame).
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, mouseClick, waitVisible, addCss, narrowPanel } from './_ca03.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }

const HIDE = '.tri-call-transcript, .tri-transcript, .tri-per-flag-note, .tri-perflag-note, .tri-verdict-hint { visibility: hidden !important; }  /* .tri-verdict-hint = the line under each verdict word, the Ring back one is the answer */';

export async function run(page, bridge, mark, { narrow = false } = {}) {
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitButton(page, /Open the queue/, 10000))) throw new Error('Open the queue never showed; buttons: ' + JSON.stringify(await buttons(page)));
  await sleep(1200); mark('frame:kiosk-queue-panel');
  mark('open_queue'); await pressButton(page, /Open the queue/); await sleep(1200);
  mark('start_click'); await pressButton(page, /^Start$/);
  await waitVisible(page, 'button.mail-row');
  await addCss(page, HIDE);
  if (narrow) { await narrowPanel(page, '.mail-client.triage-client', 640); mark('narrow_px', { px: Number(process.env.BE_NARROW_PX) || 640 }); } // r6: 560 clipped the claims (Gordon McLeis/h, staff reference QH-/20719); BE_NARROW_PX overrides
  await page.mouse.move(1700, 900); await sleep(600);
  mark('list'); mark('frame:list'); await sleep(1500); await measure(page, mark, 'list');
  await sleep(4400); mark('list_hold_end'); // list held clean 5.9 s from the first list frame (spec: at least 5.5 s)
  await mouseClick(page, 'button.mail-row', /Gordon/); mark('card1_open'); await sleep(400); mark('frame:card1'); await measure(page, mark, 'card1');
  await sleep(7300); mark('card1_hold_end'); // card 1 held 7.7 s from the click (spec: at least 7.0 s)
  const rows = page.locator('button.mail-row'); const n = await rows.count(); if (n < 2) throw new Error('rows: ' + n);
  const b2 = await rows.nth(1).boundingBox(); await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2, { steps: 12 }); await page.mouse.down(); await page.mouse.up();
  mark('card2_open'); await sleep(400); mark('frame:card2'); await measure(page, mark, 'card2');
  // Card 2 held at least 7.0 s. No sweep to the buttons, nothing pressed, no Esc; the cursor rests where the row click left it (on the list pane).
  await sleep(7300); mark('frame:card2_end'); mark('card2_hold_end'); await sleep(300); mark('end');
}
// Logs the boxes the edit windows must avoid or contain: the tally chip, "0 of 4 sorted", the rows, the claims, the verdict buttons, the call transcript.
async function measure(page, mark, tag) {
  const m = await page.evaluate(() => {
    const out = {}; const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), vis: getComputedStyle(e).visibility, text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 80) }; };
    const all = [...document.querySelectorAll('body *')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
    const leaf = (re) => all.filter(e => re.test(e.innerText || '') && ![...e.children].some(c => re.test(c.innerText || ''))).map(r);
    out.tally = leaf(/Phish stopped for the team/i); out.sorted = leaf(/\d+ of \d+ sorted/i);
    out.gordon = leaf(/Gordon McLeish/); out.staffref = leaf(/QH-\d+/); out.manager = leaf(/Ngozi/);
    out.verdicts = [...document.querySelectorAll('button.tri-verdict')].map(r); out.rows = [...document.querySelectorAll('button.mail-row')].map(r);
    const f = document.querySelector('.mail-client.triage-client'); out.frame = f ? r(f) : null;
    return out;
  });
  mark('measure:' + tag, m);
}
export default (page, bridge, mark) => run(page, bridge, mark, {});
