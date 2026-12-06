// t06_inbox_list (r5): the six-row desk inbox list (08:52 Yusuf, 09:10 Payroll, 09:35 look-alike, 10:48 Wychbourne, 11:15 Sam Whitlow, 11:40 Gwen Pryce),
// nothing selected ("Select a message to read it."); then the 08:52 card (key) and the 09:35 card (fake). Tally ("0 of 6 sorted") and the verb buttons are hidden, never pressed.
// Entry state (the kiosk opens on the Defend intro; "practice" done so the sheet-marker practice is skipped):
//   tools/video/takes/run-take.sh ca11_misdirected_data t06_inbox_list \
//     "--set episode_e11_misdirected_data_state={\"done\":[\"brief\",\"play\",\"flip\"],\"practice\":{\"done\":true}}" "--hide-hud --zoom-step 1"
// setup() (before the recording starts): open the kiosk, Open the inbox, Start, then wait for every Yusuf bark that Start fires to END (bark_end), plus a 1.5 s margin.
// Body (t = 0 is the recording's first frame, >= 0.3 s after bark_end): list held 5.1 s (mouse parked 1500,1000), click 08:52 (found by subject), card_0852,
// click_0935 = click_0852 + 5.274 (found by "Confirm bank details"), hold 4.2 s, end. Clicks are real mouse clicks at the row centre; the capture draws no cursor, so nothing relies on cursor travel.
// Marks: bark_start/bark_end (pre-roll, setup clock), rec_start, tab:*, list, row_boxes, row_0852_box, click_0852, card_0852, line_tell_anyone_box, click_0935, card_0935, priya_line_box, from_box, bark_late, end.
import { sleep, prepare, openKiosk, pressButton, buttons, narrowPanel, watchBarkAudio } from './_ca11.mjs';

const LIST_HOLD = 5.1, KEY_HOLD = 5.274, END_HOLD = 4.2, CLICK_LAG_MS = 72; // clickRow() (find, move, press) takes about 72 ms, so click_0935 lands at click_0852 + 5.274
const pre = { audio: [], bubbles: [], ttsAt: [] };
const preMark = (name, data, t) => { if (name.startsWith('audio-')) pre.audio.push({ name, t, data }); };

export async function setup(page, bridge) {
  await prepare(page, bridge); await sleep(400);
  await openKiosk(page, bridge, () => {});
  await page.addStyleTag({ content: '.aw-team-tally,.tri-progress{visibility:hidden !important} .tri-actions{visibility:hidden !important} .mail-row, .mail-row:focus, .mail-row:focus-visible{outline:none !important;box-shadow:none !important}' });
  await page.evaluate(() => { window.__hideTimers = window.__hideTimers || []; window.__hideTimers.push(setInterval(() => { for (const b of document.querySelectorAll('.mail-client button')) if (/^(Trust|Report|Delete|Verify)\b/.test((b.innerText || '').trim())) b.style.setProperty('visibility', 'hidden', 'important'); }, 100)); });
  const aw = await watchBarkAudio(page, preMark);
  await pressButton(page, /Open the inbox/); await sleep(900);
  await pressButton(page, /^Start$/);
  if (process.env.NARROW === '1') await narrowPanel(page, '.mail-client', 920);
  await page.mouse.move(1500, 1000);
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  // pre-roll: wait until no bark audio plays and no world bubble is up for 1.5 s (at least 4 s after Start, at most 30 s)
  const t0 = Date.now(); let quietSince = null;
  while (Date.now() - t0 < 30000) {
    const busy = await page.evaluate(() => {
      const m = window.barkSystem && window.barkSystem.ttsManagers; let playing = false;
      if (m) for (const [, mgr] of m) { const a = mgr.audio; if (a && !a.paused && !a.ended && a.currentTime > 0) playing = true; }
      const s = window.npcWorldBubbles && window.npcWorldBubbles.says; return playing || !!(s && s.size > 0);
    }).catch(() => false);
    if (busy) quietSince = null; else if (quietSince === null) quietSince = Date.now();
    if (Date.now() - t0 > 4000 && quietSince && Date.now() - quietSince >= 1500) break;
    await sleep(60);
  }
  await aw.stop();
  pre.quietAt = quietSince; pre.waitedMs = Date.now() - t0;
}

const rectOf = (r) => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
/** Text rect of `needle` inside .mail-client from a Range over the text nodes (whitespace-insensitive). Returns { box, lines } or null. */
const textBox = (page, needle) => page.evaluate((needle) => {
  const root = document.querySelector('.mail-client'); if (!root) return null;
  const nodes = []; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let full = ''; const map = [];
  for (let n = tw.nextNode(); n; n = tw.nextNode()) { const p = n.parentElement; if (!p || !p.offsetParent) continue; const t = n.nodeValue; for (let i = 0; i < t.length; i++) { map.push([n, i]); } full += t; }
  const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
  const m = new RegExp(esc).exec(full); if (!m) return null;
  const a = map[m.index], b = map[m.index + m[0].length - 1];
  const rg = document.createRange(); rg.setStart(a[0], a[1]); rg.setEnd(b[0], b[1] + 1);
  const rs = [...rg.getClientRects()].filter(r => r.width > 1);
  const x0 = Math.min(...rs.map(r => r.left)), y0 = Math.min(...rs.map(r => r.top)), x1 = Math.max(...rs.map(r => r.right)), y1 = Math.max(...rs.map(r => r.bottom));
  const R = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  return { box: { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) }, lines: rs.map(R) };
}, needle);

const cardInfo = (page) => page.evaluate(() => {
  const c = document.querySelector('.mail-client'); if (!c) return null;
  const r = c.getBoundingClientRect();
  const rp = document.querySelector('.mail-read-pane'); const rb = rp && rp.getBoundingClientRect();
  const kids = rp ? [...rp.querySelectorAll('*')].filter(e => e.offsetParent && ![...e.children].length && (e.innerText || '').trim()).slice(0, 8).map(e => { const b = e.getBoundingClientRect(); return [(e.innerText || '').trim().slice(0, 30), Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }) : null;
  return { readPane: rb && { x: Math.round(rb.x), y: Math.round(rb.y), w: Math.round(rb.width), h: Math.round(rb.height) }, kids, client: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, text: (c.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 900) };
});

async function clickRow(page, re) {
  const pos = await page.evaluate((src) => {
    const r = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && new RegExp(src, 'i').test(e.innerText));
    if (!r) return null; const b = r.getBoundingClientRect();
    const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2);
    const hit = document.elementFromPoint(x, y); return { x, y, hit: !!(hit && r.contains(hit)), box: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } };
  }, re.source);
  if (!pos) throw new Error('row not found: ' + re);
  if (!pos.hit) throw new Error('row centre covered: ' + JSON.stringify(pos));
  await page.mouse.move(pos.x, pos.y); await page.mouse.down(); await page.mouse.up();
  return pos;
}

export async function run(page, bridge, mark, { narrow = false } = {}) {
  const T0 = Date.now(); mark('rec_start', { narrow });
  for (const a of pre.audio) mark('pre_' + a.name, a.data, a.t);
  const lastEnd = pre.audio.filter(a => a.name.startsWith('audio-end')).map(a => a.t).sort((x, y) => y - x)[0];
  mark('bark_end', { lastEndEpoch: lastEnd || null, quietSinceEpoch: pre.quietAt, waitedMs: pre.waitedMs, audioEvents: pre.audio.length, gapToRecStartS: lastEnd ? +((T0 - lastEnd) / 1000).toFixed(3) : null });
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  const aw = await watchBarkAudio(page, (n, d, t) => { if (/^audio-start/.test(n)) mark('bark_late', { n, d }, t); });
  mark('buttons', { b: await buttons(page) });
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').slice(0, 90)));
  if (rows.length !== 6) throw new Error('expected 6 inbox rows, saw ' + rows.length + ': ' + JSON.stringify(rows));
  mark('list', { rows, pane: await page.evaluate(() => (document.querySelector('.mail-client')?.innerText || '').replace(/\s+/g, ' ').slice(0, 400)), selected: await page.evaluate(() => document.querySelectorAll('.mail-row.selected').length), focused: await page.evaluate(() => document.querySelectorAll('.mail-row:focus').length), tallyVisible: await page.evaluate(() => [...document.querySelectorAll('.tri-progress,.aw-team-tally')].filter(e => getComputedStyle(e).visibility !== 'hidden').length) });
  mark('row_boxes', await page.$$eval('.mail-row', els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })));
  mark('row_0852_box', await page.evaluate(() => { const r = [...document.querySelectorAll('.mail-row')].find(e => e.offsetParent && /Sam says he's deleted it/i.test(e.innerText)); const b = r.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; }));
  mark('frame:list');
  const at = (s) => sleep(Math.max(0, T0 + s * 1000 - Date.now()));
  await at(LIST_HOLD);
  const p1 = await clickRow(page, /Sam says he's deleted it/); const C1 = Date.now();
  mark('click_0852', p1);
  await sleep(150);
  mark('card_0852', await cardInfo(page));
  const tell = await textBox(page, "Since it's gone, do we still need to tell anyone?");
  mark('line_tell_anyone_box', tell);
  if (!tell) throw new Error('tell-anyone sentence not found');
  mark('frame:card-0852');
  await sleep(Math.max(0, C1 + KEY_HOLD * 1000 - CLICK_LAG_MS - Date.now()));
  const p2 = await clickRow(page, /Confirm bank details/); const C2 = Date.now();
  mark('click_0935', { ...p2, dtS: +((C2 - C1) / 1000).toFixed(3) });
  await sleep(150);
  mark('card_0935', await cardInfo(page));
  mark('priya_line_box', await textBox(page, 'For Priya Nair, payroll number CL-40217, start date 02/05/2022'));
  mark('from_box', await textBox(page, 'Carrholme Payroll <payroll@carrholme-payroll.example>'));
  mark('frame:card-0935');
  await sleep(Math.max(0, C2 + END_HOLD * 1000 - Date.now()));
  await aw.stop();
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrow: process.env.NARROW === '1' });
