// t_check_pre (N1 wide): the first question of the "Payments inbox check: before (AB)" pre-check (scenario ca_pre_finance_ab, 10 messages).
// The kiosk opens on its Start panel (no Open step), Start is pressed, the ten rows are held, then the first row is opened so its
// verdict buttons (Trust, Report, Delete, Verify) show. Nothing is pressed after that. Kiosk panel only (no avatar in frame).
// Entry state: a fresh game of the scenario, no flags (the pre-check is the first check in the mission).
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca_pre_finance_ab t_check_pre "" "--hide-hud --zoom-step 1"
// Marks: start (the pre-check opens on a Start panel: buttons x, Start; no Open step), list-up (rows), first-row-hover, first-card-open (the verdict buttons visible), end.
// The rows and the button labels are not known from the other takes: the setup throws with the visible buttons if the kiosk is not on its Start panel
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, waitVisible, mouseClick } from '../ca01/_ca01.mjs';

export async function setup(page, bridge) {
  await prepare(page, bridge);
  await openKiosk(page, bridge, () => {});
  const bs = await buttons(page);
  if (!(await waitButton(page, /^Start$/, 10000))) throw new Error('kiosk is not on the Start panel; buttons: ' + JSON.stringify(bs));
  await page.mouse.move(40, 40);
  await sleep(500);
}

export default async (page, bridge, mark) => {
  await sleep(300);
  await pressButton(page, /^Start$/); mark('start');
  await sleep(1500);
  // The pre-check opens on its Brief panel (.tri-brief, 10 messages); its own .tri-start button starts the sort round.
  const clicked = await page.evaluate(() => { const b = [...document.querySelectorAll('.tri-start, .tri-brief-buttons button')].find(e => e.offsetParent && /Start/.test(e.innerText)); if (b) b.click(); return !!b; });
  if (!clicked) throw new Error('no Start button on the triage Brief panel');
  mark('brief-start');
  await waitVisible(page, '.mail-row');
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).length);
  if (rows !== 10) throw new Error('expected 10 inbox rows, saw ' + rows);
  mark('list-up', { rows });
  await sleep(3500);
  await mouseClick(page, '.mail-row', /./, { steps: 14, dwell: 350, click: false });
  mark('first-row-hover');
  await sleep(600);
  await page.mouse.down(); await page.mouse.up();
  await waitVisible(page, '.tri-verdict');
  mark('first-card-open');
  await sleep(4500); mark('end');
};
