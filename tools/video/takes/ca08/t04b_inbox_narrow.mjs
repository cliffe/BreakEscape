// t04b_inbox_narrow (re-take, script r6): the list column of Ayaan's inbox with the mail client capped at 760 px, for the 9:16 triage_list crop
// (1.125 on this take, source window x 600 to 1140, y 120 to 1080, team counter patched y 112 to 148). Nothing is opened, nothing pressed.
// Entry state (own, play-stage; the kiosk opens on the Defend panel):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca08_after_the_click t04b_inbox_narrow \
//     "--set episode_e8_after_the_click_state={\"done\":[\"brief\",\"play\",\"flip\"]} --set phish_takeover_victim_attempts=1" "--hide-hud --zoom-step 1"
// Timeline (as t04's list, 1.80 to 5.73 equivalent): Open the inbox 0.4 s, Start 1.3 s, list up, held to 7.0 s with the cursor parked at (40, 40), end 7.2 s.
// Marks: inbox-open, start, list-up (rows), list-box (the .mail-client box, the rows column), row-1..row-6 boxes (row 3 carries the current subject),
//        team-counter box ("Signs reported or checked for the team"), sorted-counter box ("0 of 6 sorted"), frame:list, end.
import { sleep, pressButton, waitVisible, narrowPanel } from './_ca08.mjs';
import { setupInbox, boxOf, smallestBox, rowBoxes } from './_inbox.mjs';

export const setup = setupInbox;

export default async function run(page, bridge, mark) {
  const T0 = Date.now(); const at = async (s) => { const w = T0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); };
  await at(0.4); await pressButton(page, /Open the inbox/); mark('inbox-open');
  await narrowPanel(page, '.mail-client', 760); await page.addStyleTag({ content: '.se-overlay-close,#minigame-close,.minigame-close-button{display:none !important;}' });
  await at(1.3); await pressButton(page, /^Start$/); mark('start');
  await waitVisible(page, '.mail-row');
  await sleep(300);
  const rows = await rowBoxes(page);
  if (rows.length !== 6) throw new Error('expected 6 inbox rows, saw ' + rows.length + ': ' + JSON.stringify(rows));
  if (!rows.some(r => /Your claims system password was reset/i.test(r.text))) throw new Error('no "Your claims system password was reset" row: ' + JSON.stringify(rows.map(r => r.text)));
  if (!/Your claims system password was reset/i.test(rows[2].text)) throw new Error('row 3 is not the current subject: ' + rows[2].text);
  mark('list-up', { rows: rows.map(r => r.text) }); mark('frame:list');
  mark('list-box', { client: await boxOf(page, '.mail-client'), rowsCol: { x: Math.min(...rows.map(r => r.x)), y: rows[0].y, x2: Math.max(...rows.map(r => r.x2)), y2: rows[5].y2 } });
  rows.forEach((r, i) => mark('row-' + (i + 1), r));
  mark('team-counter', await smallestBox(page, /Signs reported or checked for the team/i));
  mark('sorted-counter', await smallestBox(page, /\d+ of \d+ sorted/i));
  await page.mouse.move(40, 40);
  await at(7.0); mark('frame:list-held');
  await at(7.2); mark('end');
}
