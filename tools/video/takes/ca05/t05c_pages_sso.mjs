// t05c_pages_sso: the five-row "pages behind links" list, the cursor resting on row 1 (quayholt-sso.example), then row 1 opened (the fake page, padlock and
// body line drawn), row 2 opened (the real page), row 1 reopened. Feeds the list, fake, real and lesson shots (16:9). Never presses a verdict, "Try your
// password manager" or Esc. Rows are found by text, never by position.
// Entry state (kiosk opens on the Defend panel):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05 t05c_pages_sso "--set episode_e5_signin_pages_state={\"done\":[\"brief\",\"osint\",\"build\",\"write\",\"flip\"]} --set phish_sso_staff_attempts=1" "--hide-hud --zoom-step 1"
// HIDES (CSS): the team tally badge, the "0 of 5 sorted" progress line, the verdict row (Trust, Report, Delete) and its hints. The card body line (.tri-page-text) is KEPT.
// The address stays on one line (own line under Padlock/Certificate, nowrap, 17 px).
// Marks: kiosk-open, defend-panel, intro, list, hover1, open1, open2, reopen1, end; frame:* for the dry run.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, hideText, css, checkSprite, mouseClick } from './_ca05.mjs';
import { NARROW } from './t05_pages_list.mjs';

export const HIDES = `
.aw-team-tally, .tri-progress, .tri-verdicts, .tri-verdict, .tri-verdict-hint { display: none !important; }`;
export const ONE_LINE = `
.tri-browser-bar { flex-wrap: wrap !important; }
.tri-browser-bar .tri-address { order: 3 !important; flex: 1 1 100% !important; white-space: nowrap !important; overflow-wrap: normal !important; word-break: keep-all !important; font-size: 17px !important; min-width: 0 !important; }`;

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

export async function body(page, bridge, mark, narrow) {
  await css(page, HIDES + ONE_LINE);
  await hideText(page, /Phish stopped for the team/i);
  if (narrow) await css(page, NARROW + HIDES + ONE_LINE);
  await checkSprite(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitButton(page, /Open the pages/, 10000))) throw new Error('"Open the pages" never showed; buttons: ' + JSON.stringify(await buttons(page)));
  mark('defend-panel'); await sleep(1500);
  await pressButton(page, /Open the pages/); await sleep(900); mark('intro');
  await pressButton(page, /^Start$/); await sleep(1200);
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).length);
  if (rows !== 5) throw new Error('expected 5 rows, saw ' + rows);
  mark('list'); mark('frame:list'); await sleep(1500);
  const row = (re, o) => mouseClick(page, '.mail-row', re, o);
  const pt = await row(/Your session has expired/, { steps: 18, dwell: 3800, click: false }); mark('hover1'); mark('frame:hover1');   // rests 3.8 s on row 1
  await page.mouse.click(pt.x, pt.y);
  mark('open1'); await sleep(1500); mark('frame:open1'); await sleep(4000);
  await row(/From your bookmark/, { steps: 14, dwell: 400 }); mark('open2'); await sleep(1500); mark('frame:open2'); await sleep(3000);
  await row(/Your session has expired/, { steps: 14, dwell: 400 }); mark('reopen1'); await sleep(1500); mark('frame:reopen1'); await sleep(5500);
  mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, false);
