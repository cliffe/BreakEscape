// t04c_finance_line_listonly_narrow: r10 beat 3 (topic). The finance phone's list of five calls and emails in the mail client narrowed to 560 px (NARROW_MAIL), list only: nothing is opened or clicked.
// Hides: the "0 of 5 sorted" line, the step tabs ("1 Brief" ... "4 Result"), the empty reading pane's "Select a message to read it.", the team tally badge, plus the verdict hint and buttons of NARROW_MAIL as in t04b.
// Cursor: parked away from the list; 2.3 s after the list is on screen (by DOM, five visible rows) it arrives on the row "07700 900771 (not in your contacts)" and rests there to the end of the 9 s hold, hover state showing.
// Entry state (defend seed; the kiosk opens on the Defend panel; BE_SPRITE is NOT set):
//   tools/video/takes/run-take.sh ca07_voice_ceo t04c_finance_line_listonly_narrow "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_ceo_voice_target_attempts=1" "--hide-hud --zoom-step 1"
// Window (edit): the 5.899 s starting 0.3 s after the list is on screen BY FRAME (the `list` mark is late; use list-up and the frames).
// Marks: kiosk-open, defend-panel, intro, list-up (five rows visible), list (rows), frame:list, hover-cloned (row box, cursor point, hover colour), list-held, end; frame:* for the dry run.
import { sleep, prepare, openKiosk, pressButton, buttons, hideText, css, checkSprite, visible, NARROW_MAIL } from './_ca07.mjs';

export const HIDE_LIST = `
.aw-team-tally, .tri-progress, .tri-steps, .mail-placeholder { display: none !important; }
${process.env.CA07_EXTRA_HIDE || ''}`;
const AWAY = { x: 1740, y: 960 };

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

export async function body(page, bridge, mark, narrow = true) {
  await css(page, HIDE_LIST);
  await hideText(page, /Risks reported or checked for the team|Phish stopped for the team/i);
  if (narrow) await css(page, NARROW_MAIL);
  await checkSprite(page, mark);
  await page.mouse.move(AWAY.x, AWAY.y);
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  await sleep(1200);
  const bs = await buttons(page); mark('defend-panel', { buttons: bs }); mark('frame:defend-panel');
  const launch = bs.find(b => /^Open the /i.test(b));
  if (!launch) throw new Error('no "Open the ..." launch button; buttons: ' + JSON.stringify(bs));
  await sleep(1000);
  await pressButton(page, new RegExp('^' + launch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')); await sleep(900); mark('intro', { launch });
  await pressButton(page, /^Start$/);
  await page.mouse.move(AWAY.x, AWAY.y);
  // the list is on screen when five .mail-row are visible
  const t1 = Date.now();
  while (((await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).length)) < 5)) { if (Date.now() - t1 > 15000) throw new Error('list never showed five rows'); await sleep(20); }
  const tList = Date.now(); mark('list-up');
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 90)));
  mark('list', { rows }); mark('frame:list');
  const focus = await page.evaluate(() => { const a = document.activeElement; if (a && a.classList && a.classList.contains('mail-row')) { a.blur(); return 'blurred ' + a.innerText.replace(/\s+/g, ' ').slice(0, 40); } return a ? a.tagName + '.' + a.className : null; });
  mark('focus', { focus });
  const check = async (where) => {
    if (await visible(page, 'body *', /\bsorted\b/i)) throw new Error('"sorted" visible at ' + where);
    if (await visible(page, 'body *', /^[1-4] (Brief|Sort|Review|Result)$/)) throw new Error('step tab visible at ' + where);
    if (await visible(page, 'body *', /Select a message to read it/i)) throw new Error('empty-pane text visible at ' + where);
    if (await visible(page, 'body *', /Red[ -]team|Authorised/i)) throw new Error('red-team text visible at ' + where);
  };
  await check('list-up');
  // cursor arrives 2.3 s after the list is up: 0.4 s of travel starting at +1.9 s
  await sleep(Math.max(0, 1900 - (Date.now() - tList)));
  const pt = await page.evaluate(() => { const e = [...document.querySelectorAll('.mail-row')].find(x => x.offsetParent && /900771/.test(x.innerText)); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x + b.width * 0.55, y: b.y + b.height / 2, box: [b.x, b.y, b.width, b.height].map(Math.round) }; });
  if (!pt) throw new Error('row 900771 not found');
  for (let i = 1; i <= 12; i++) { await page.mouse.move(AWAY.x + (pt.x - AWAY.x) * i / 12, AWAY.y + (pt.y - AWAY.y) * i / 12); await sleep(33); }
  const hov = await page.evaluate(() => { const e = [...document.querySelectorAll('.mail-row')].find(x => x.offsetParent && /900771/.test(x.innerText)); const o = [...document.querySelectorAll('.mail-row')].find(x => x.offsetParent && !/900771/.test(x.innerText));
    return { hover: e.matches(':hover'), bg: getComputedStyle(e).backgroundColor, otherBg: getComputedStyle(o).backgroundColor }; });
  mark('hover-cloned', { pt, sSinceListUp: +((Date.now() - tList) / 1000).toFixed(2), ...hov });
  if (!hov.hover) throw new Error('row is not in the :hover state');
  mark('frame:hover'); await check('hover');
  await sleep(Math.max(0, 9000 - (Date.now() - tList)));
  await check('list-held'); mark('list-held'); mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, true);
