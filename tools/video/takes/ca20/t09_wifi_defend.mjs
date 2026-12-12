// t09_wifi_defend: the Defend half's three Wi-Fi items opened one after another with NO verdict given: the hotel Wi-Fi list (e20_wifi_eviltwin, hold 9.3 s), the fake sign-in page
// (e20_wifi_page_fake, hold 6.0 s) and the café's own page (e20_wifi_page_genuine, hold 6.6 s). Rows are opened by DOM click (pointer parked at (40,40), no hover). Nothing is pressed inside a card.
// HIDES (CSS): as t05 (.aw-team-tally, .tri-progress, .tri-brief-text, .tri-flags, .tri-false-flags, .tri-live, verdict hints and .tri-actions via visibility, verb buttons by text, row focus
//   outline). The fake page's address line (the element whose text holds "tarrowby-wifi") is hidden by visibility so "Tarrowby" is never readable; the autofill note stays.
// Entry state (kiosk opens on the Defend launch "Open the pages"):
//   tools/video/takes/run-take.sh ca20 t09_wifi_defend "--set episode_e20_remote_and_mobile_working_state={\"done\":[\"brief\",\"mistake\",\"flip\"]} --set kit_quiet=true" "--hide-hud --zoom-step 1"
// Marks per item (id = hotel, fake, genuine): <id>_row_click (the edit's in point for that card), <id>_card-open, <id>_card-box, <id>_card-lines (visible leaf text with boxes), <id>_addr-box (fake only),
//   frame:card-<id> (mid-hold), <id>_card-end. Then hidden-proof, no-tell proof, end.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, waitVisible, narrow } from './_ca20.mjs';

const HIDE_CSS = `
.triage-client .aw-team-tally, .aw-team-tally, .triage-client .tri-progress, .triage-client .tri-brief-text, .triage-client .tri-flags, .triage-client .tri-false-flags, .triage-client .tri-live { display: none !important; }
span.tri-verdict-hint, .tri-actions { visibility: hidden !important; }
.mail-row, .mail-row:focus, .mail-row:focus-visible, .mail-row.selected { outline: none !important; box-shadow: none !important; }
.mail-row:focus, .mail-row:focus-visible { background: transparent !important; }
.mail-row.selected { border-color: rgba(0,0,0,0) !important; }
.mail-client :focus, .mail-client :focus-visible { outline: none !important; box-shadow: none !important; }
`;
const ITEMS = [
  { id: 'hotel', re: /Haverbridge Lodge: the Wi-Fi list/i, holdMs: 9300, mid: 4300 },
  { id: 'fake', re: /Sign in to get online/i, holdMs: 6000, mid: 3000 },
  { id: 'genuine', re: /café Wi-Fi: accept and connect|cafe Wi-Fi: accept and connect/i, holdMs: 6600, mid: 3300 },
];

export async function setup(page, bridge) { await prepare(page, bridge); await page.addStyleTag({ content: HIDE_CSS }); await sleep(400); }

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  await page.evaluate(() => { window.__hideTimers = window.__hideTimers || []; window.__hideTimers.push(setInterval(() => {
    for (const b of document.querySelectorAll('.mail-client button')) if (/^(Trust|Report|Delete|Verify|Reply|Pass|Safe|Fake|Unsafe|Real)\b/.test((b.innerText || '').trim())) b.style.setProperty('visibility', 'hidden', 'important');
    // the fake page's address text: transparent (the bar and "Not secure" stay), only elements whose whole text is the address
    for (const e of document.querySelectorAll('.mail-client *')) if (/^\s*https?:\/\/tarrowby/i.test(e.textContent || '') && (e.textContent || '').trim().length < 60) { e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important'); }
  }, 50)); });
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitButton(page, /Open the pages/, 10000))) throw new Error('launch panel never showed; buttons: ' + JSON.stringify(await buttons(page)));
  await sleep(700);
  await pressButton(page, /Open the pages/); mark('inbox-open'); await sleep(900);
  if (await waitButton(page, /^Start$/, 1500)) { await pressButton(page, /^Start$/); mark('start'); }
  await waitVisible(page, '.mail-row');
  if (narrowed) await narrow(page, '.mail-client', 560);
  await page.mouse.move(40, 40); await sleep(300);
  const box = (sel) => page.evaluate((s) => { const e = document.querySelector(s); const r = e && e.getBoundingClientRect(); return r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null; }, sel);
  mark('list-up', { client: await box('.mail-client'), rows: await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 100))) });
  for (const it of ITEMS) {
    const ok = await page.evaluate((src) => { const r = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && new RegExp(src, 'i').test(e.innerText)); if (!r) return false; r.click(); return true; }, it.re.source);
    if (!ok) throw new Error('row not found: ' + it.id);
    mark(it.id + '_row_click'); await page.mouse.move(40, 40);
    await waitVisible(page, '.mail-subject'); await sleep(300); mark(it.id + '_card-open');
    mark(it.id + '_card-box', await box('.mail-client'));
    mark(it.id + '_card-subject', await page.evaluate(() => (document.querySelector('.mail-subject') || {}).innerText));
    const lines = await page.evaluate(() => [...document.querySelectorAll('.mail-client *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.children.length === 0 && (e.innerText || '').trim()).map(e => { const r = e.getBoundingClientRect(); return String(e.className).slice(0, 30) + ' | ' + e.innerText.trim().slice(0, 90) + ' | ' + [r.x, r.y, r.width, r.height].map(Math.round).join(','); }));
    mark(it.id + '_card-lines', lines);
    // assertions cover the card pane only (x >= the pane's left edge); the row list sits out of frame and carries the page address and the IT desk name
    const paneX = await page.evaluate(() => { const e = document.querySelector('.mail-subject'); const p = e && (e.closest('.mail-detail, .mail-pane, .mail-view, [class*="detail"], [class*="pane"]') || e.parentElement); const r = (p || e).getBoundingClientRect(); return Math.round(r.x); });
    const cardLines = lines.filter(l => Number((l.split(' | ').pop() || '').split(',')[0]) >= paneX - 1);
    mark(it.id + '_card-pane', { paneX, n: cardLines.length });
    const txt = cardLines.join(' || ');
    if (/tarrowby/i.test(txt.replace(/\|\| *[^|]*tarrowby[^|]*\| [\d,]+/gi, m => it.id === 'fake' ? '' : m))) throw new Error(it.id + ': "tarrowby" in text: ' + txt);
    if (/exercise|break escape/i.test(txt)) throw new Error(it.id + ': forbidden word visible');
    if (it.id === 'fake') mark('fake_addr-box', await page.evaluate(() => { const e = [...document.querySelectorAll('.mail-client *')].find(x => x.children.length === 0 && /tarrowby-wifi/i.test(x.textContent || '')); if (!e) return null; const r = e.getBoundingClientRect(); return { box: [r.x, r.y, r.width, r.height].map(Math.round), vis: getComputedStyle(e).visibility, cls: String(e.className) }; }));
    const st = await page.evaluate(() => ({ visBtn: [...document.querySelectorAll('.mail-client button')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => e.innerText.trim().slice(0, 30)), actions: [...document.querySelectorAll('.tri-actions')].map(e => getComputedStyle(e).visibility), hint: [...document.querySelectorAll('span.tri-verdict-hint')].map(e => getComputedStyle(e).visibility), hovered: [...document.querySelectorAll('.mail-row')].filter(e => e.matches(':hover')).length }));
    mark(it.id + '_card-state', st); if (st.hovered) throw new Error('a row is hovered');
    await sleep(it.mid); mark('frame:card-' + it.id); await sleep(it.holdMs - it.mid - 300); mark(it.id + '_card-end');
  }
  const hid = await page.evaluate(() => { const vis = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => e.innerText || '').join(' | ');
    return { tally: /Fakes stopped|of 6 sorted|0 of 6/i.test(vis), tell: /look-alike|lookalike|named to look like/i.test(vis), verbs: [...document.querySelectorAll('.tri-actions')].map(e => getComputedStyle(e).visibility) }; });
  mark('hidden-proof', hid);
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
