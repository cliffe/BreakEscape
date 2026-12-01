// t08_restart_notice: the genuine 15:30 IT notice "Updates installed: restart within a day" (From "Quayholt device management <device-management@quayholt.example>") on the six-row inbox,
// for the list (t08b), card and lesson shots. Unlike t05 the card BODY stays visible (the lesson reads from it); the verdict buttons, hints, "0 of 6 sorted" and team tally are hidden (visibility), the 13:24 and
// other cards are never opened, no verdict is pressed. The pointer is parked at the right margin before the list draws and held there 4.5 s, then clicks the 15:30 row and is parked again within 0.5 s of row_open.
// Entry state (defend seed; the kiosk opens on the Defend panel: "Open the inbox", then Start):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca19_malware_and_updates t08_restart_notice "--set episode_e19_malware_and_updates_state={\"done\":[\"brief\",\"mistake\",\"flip\"]}" "--hide-hud --zoom-step 1"
// Marks: kiosk-open, defend-panel, intro, list (rows, boxes, progress), list-held, row_open (card fields), pointer-parked, card-body-proof, auth-proof, frame:list, frame:card (row_open + 0.6), frame:lesson (row_open + 6), card-held, end.
import { sleep, prepare, openKiosk, pressButton, buttons, css, hideText, visible, mouseClick, sprite } from './_ca19.mjs';
import { INBOX_HIDE } from '../ca13/t05_inbox_list.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

const CARD_HIDE = '.tri-actions, .tri-hidden-btn, .tri-progress { visibility: hidden !important; }';
const PARK = [1800, 900];
export async function body(page, bridge, mark, narrowCss) {
  await css(page, INBOX_HIDE); await css(page, CARD_HIDE);
  await hideText(page, /Phish stopped for the team|Risks reported or checked for the team/i);
  if (narrowCss) await css(page, narrowCss);
  await sprite(page, mark);
  await page.mouse.move(PARK[0], PARK[1]);
  await openKiosk(page, bridge, mark); mark('kiosk-open'); await sleep(1200);
  const bs = await buttons(page); mark('defend-panel', { buttons: bs });
  if (!bs.some(b => /^Open the inbox$/.test(b))) throw new Error('no "Open the inbox" button; buttons: ' + JSON.stringify(bs));
  await pressButton(page, /^Open the inbox$/); await sleep(900); mark('intro');
  await pressButton(page, /^Start$/); await page.mouse.move(PARK[0], PARK[1]); await sleep(1200);
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 120)));
  if (rows.length !== 6) throw new Error('expected 6 rows, saw ' + rows.length + ': ' + JSON.stringify(rows));
  const boxes = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }));
  const prog = await page.evaluate(() => { const e = document.querySelector('.tri-progress'); return e ? { text: e.innerText, vis: getComputedStyle(e).visibility } : null; });
  mark('list', { rows, boxes, progress: prog }); mark('frame:list');
  if (await visible(page, '.aw-team-tally')) throw new Error('team tally visible');
  await sleep(4500); mark('list-held');
  await mouseClick(page, '.mail-row', /Updates installed: restart within a day/i, { steps: 12, dwell: 450 });
  for (let i = 0; i < 100 && !(await visible(page, '.mail-subject')); i++) await sleep(60);
  const card = await page.evaluate(() => ({ subject: (document.querySelector('.mail-subject') || {}).innerText, from: (document.querySelector('.mail-from-name') || {}).innerText, addr: (document.querySelector('.mail-from-address') || {}).innerText, time: (document.querySelector('.mail-time') || {}).innerText }));
  mark('row_open', card);
  await page.mouse.move(PARK[0], PARK[1], { steps: 5 }); mark('pointer-parked');
  if (!/15:30/.test(card.time || '') || !/Updates installed: restart within a day/.test(card.subject || '') || !/Quayholt device management/.test(card.from || '') || !/device-management@quayholt\.example/.test(card.addr || '')) throw new Error('opened the wrong card: ' + JSON.stringify(card));
  await sleep(600); mark('frame:card');
  const proof = await page.evaluate(() => { const vis = (sel) => [...document.querySelectorAll(sel)].map(e => getComputedStyle(e).visibility); return { actions: vis('.tri-actions'), hiddenBtn: vis('.tri-hidden-btn'), hint: vis('.tri-verdict-hint'), progress: vis('.tri-progress'), bodyTextVisible: [...document.querySelectorAll('body *')].some(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && /Updates have been installed/i.test(e.innerText || '') && ![...e.children].some(c => /Updates have been installed/i.test(c.innerText || ''))) }; });
  mark('card-body-proof', proof);
  if (!proof.bodyTextVisible) throw new Error('card body not visible');
  const auth = await page.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && /\b(SPF|DKIM|DMARC)\b/.test(e.innerText || '') && ![...e.children].some(c => /\b(SPF|DKIM|DMARC)\b/.test(c.innerText || ''))); return els.map(e => { const r = e.getBoundingClientRect(); return { txt: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 120), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }); });
  mark('auth-proof', { shown: auth.length > 0, auth });
  await sleep(5400); mark('frame:lesson');
  await sleep(7500); mark('card-held'); mark('end');
}
export default (page, bridge, mark) => body(page, bridge, mark, false);
