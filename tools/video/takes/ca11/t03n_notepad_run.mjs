// t03n_notepad_run: the ca11 attack-side notepad run (script r5 shots topic, goal, pad, call, land). Fresh game, no flags, no globals set: every action is a click.
// Kiosk -> Start -> "Open the notepad" -> pick Priya Nair -> jot Payroll number, DOB, Hours, Rate -> Ring Payroll (stalls on the postcode) -> un-jot Rate, jot Home postcode -> Ring again (lands)
// -> hold -> "See what happened" -> flip screen. "Stop calling" is never pressed.
// Wait-until timeline, T = the first screen shown (first_screen):  row_pick = T + 6 + 4.615 + 0.3; jots at row_pick + 0.6/1.2/1.8/2.4; ring_1 = row_pick + 3.955;
//   scrollTop = bottom at ring_1 + 0.1 (call shot); scrollTop 60 at ring_1 + 3.655; swap_off = ring_1 + 3.955 (click Rate); swap_on = swap_off + 0.6 (click Home postcode);
//   ring_2 = swap_off + 1.3; landed must be <= swap_off + 2.1; hold 4.2 s after landed; finish; flip held 3 s.
// Take-page styles: bezel top pinned at y 20 (the column-flex container justifies to the start, the game container keeps its own 20 px top margin), landed paragraph and "What Payroll asked" wrapped to 520 px.
// The capture draws no mouse cursor (-draw_mouse 0): the cursor travel to the Priya row and every hover is invisible; only the click effects show.
// Entry: PLAYTEST_PORT=3456 BREAK_ESCAPE_STANDALONE=true tools/playtest/new-game.sh ca11_misdirected_data   (no --set)
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons } from './_ca11.mjs';
import { checkSprite } from '../ca15/_ca15.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }

const PIN_CSS = `.minigame-container{justify-content:flex-start !important}
.minigame-container .minigame-game-container{margin-top:20px !important}
.smk-end-line,.smk-reveal{max-width:520px !important}`;

const rect = (r) => r && ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) });
const rects = (page) => page.evaluate(() => {
  const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; };
  const vis = (s) => [...document.querySelectorAll(s)].find(e => e.offsetParent);
  const body = vis('.smk-body');
  const btn = (re) => [...document.querySelectorAll('button')].find(b => b.offsetParent && re.test(b.innerText));
  const key = (k) => [...document.querySelectorAll('button[data-key]')].find(b => b.dataset.key === k && b.offsetParent);
  return {
    scrollTop: body ? Math.round(body.scrollTop * 10) / 10 : null, scrollHeight: body && body.scrollHeight, clientHeight: body && body.clientHeight,
    bezel: R(vis('.minigame-game-container')), root: R(vis('.smk-root')), sheet: R(vis('.smk-sheet')), pad: R(vis('.smk-pad')), log: R(vis('.smk-log')),
    priya: R([...document.querySelectorAll('.smk-pick')].find(x => /Priya Nair/.test(x.innerText))), rateCell: R(key('cell-rate')), postcodeCell: R(key('cell-postcode')),
    ring: R(key('ring')), stop: R(key('stop') || btn(/Stop calling/)), finish: R(key('finish') || btn(/See what happened/)), endLine: R(vis('.smk-end-line')), reveal: R(vis('.smk-reveal')),
  };
});
/** Tight text rect (Range over the first text node chain matching `re`) of the deepest visible element whose own text matches. */
const textRect = (page, re, within) => page.evaluate(([src, fl, sel]) => {
  const r = new RegExp(src, fl); const root = sel ? document.querySelector(sel) : document.body; if (!root) return null;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) {
    if (!r.test(n.textContent)) continue; const p = n.parentElement; if (!p || !p.offsetParent) continue;
    const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()]; if (!rs.length) continue;
    const x = Math.min(...rs.map(q => q.left)), y = Math.min(...rs.map(q => q.top)), rr = Math.max(...rs.map(q => q.right)), b = Math.max(...rs.map(q => q.bottom));
    return { x: Math.round(x), y: Math.round(y), w: Math.round(rr - x), h: Math.round(b - y), r: Math.round(rr), b: Math.round(b), text: n.textContent.trim().slice(0, 80) };
  }
  return null;
}, [re.source, re.flags, within || null]);
/** Real mouse click at the element's centre (checked with elementFromPoint); DOM click as the fallback. Returns how it was done. */
async function clickAt(page, getSel) {
  const pt = await page.evaluate((s) => {
    const e = s.kind === 'key' ? [...document.querySelectorAll('button[data-key]')].find(b => b.dataset.key === s.v && b.offsetParent)
      : [...document.querySelectorAll(s.v)].find(b => b.offsetParent && (!s.re || new RegExp(s.re).test(b.innerText)));
    if (!e) return null; const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const top = document.elementFromPoint(x, y); return { x, y, hit: !!top && (e === top || e.contains(top)) };
  }, getSel);
  if (!pt) return 'missing';
  if (pt.hit) { await page.mouse.move(pt.x, pt.y, { steps: 1 }); await page.mouse.click(pt.x, pt.y); return 'mouse'; }
  await page.evaluate((s) => { const e = s.kind === 'key' ? [...document.querySelectorAll('button[data-key]')].find(b => b.dataset.key === s.v && b.offsetParent) : [...document.querySelectorAll(s.v)].find(b => b.offsetParent && (!s.re || new RegExp(s.re).test(b.innerText))); e && e.click(); }, getSel);
  return 'dom';
}
const setScroll = (page, v) => page.evaluate((v) => { const b = [...document.querySelectorAll('.smk-body')].find(e => e.offsetParent); if (!b) return null; b.scrollTop = v === 'bottom' ? b.scrollHeight : v; return Math.round(b.scrollTop * 10) / 10; }, v);

export default async function run(page, bridge, mark) {
  await checkSprite(page, mark);
  await page.addStyleTag({ content: PIN_CSS });
  await openKiosk(page, bridge, mark);
  await pressButton(page, /^Start$/); await sleep(900);
  await pressButton(page, /Open the notepad/);
  if (!(await waitButton(page, /Ring Payroll/, 10000))) throw new Error('notepad never showed; buttons: ' + JSON.stringify(await buttons(page)));
  await sleep(250);
  const T = Date.now(); const at = (s) => T + Math.round(s * 1000);
  const until = async (s) => { const d = at(s) - Date.now(); if (d > 0) await sleep(d); else if (d < -150) mark('late', { want: s, by_ms: -d }); };
  const sc = async (label, extra = {}) => mark(label, { ...extra, ...(await rects(page)) });

  // topic / goal
  mark('first_screen', { buttons: await buttons(page) }, T); mark('frame:first_screen');
  await sc('panel_box', { title: await textRect(page, /^The notepad$/), name: await textRect(page, /Priya Nair/), pc: null });
  mark('goal_box', { goal: await textRect(page, /Get someone's Friday pay sent to you/) });
  mark('frame:goal');
  // table_fit before anything is jotted: header and values
  const fit = async (label) => {
    const title = await textRect(page, /^The notepad$/); const goal = await textRect(page, /Get someone's Friday pay/);
    const name = await page.evaluate(() => { const b = [...document.querySelectorAll('.smk-pick')].find(x => /Priya Nair/.test(x.innerText)); if (!b) return null; const g = document.createRange(); g.selectNodeContents(b); const q = g.getBoundingClientRect(); return { x: Math.round(q.left), r: Math.round(q.right), y: Math.round(q.top) }; });
    const pcs = await page.evaluate(() => { const ths = [...document.querySelectorAll('.smk-sheet thead th')]; const i = ths.findIndex(t => /Home postcode/i.test(t.innerText)); const tr = (el) => { const g = document.createRange(); g.selectNodeContents(el); const q = g.getBoundingClientRect(); return { x: Math.round(q.left), r: Math.round(q.right), y: Math.round(q.top) }; };
      const hdr = i >= 0 ? tr(ths[i]) : null; const vals = [...document.querySelectorAll('.smk-sheet tbody tr')].map(r => r.children[i]).filter(Boolean).map(tr); return { hdr, vals, col: i }; });
    const L = 412, Rr = 1492; const okL = (v) => v >= L, okR = (v) => v <= Rr;
    const ok = !!(title && title.x >= L && name && name.x >= L && pcs.hdr && okR(pcs.hdr.r) && pcs.vals.every(v => okR(v.r)));
    mark(label, { ok, title, goal, name, header: pcs.hdr, valuesMaxRight: Math.max(...pcs.vals.map(v => v.r)), valuesMinX: Math.min(...pcs.vals.map(v => v.x)), win: [L, Rr] });
    return ok;
  };
  await fit('table_fit');
  await until(6 + 4.615 - 0.5);
  mark('cursor_note', { note: 'cursor not drawn (-draw_mouse 0); travel to the Priya Nair row is invisible, only the row pick shows' });
  const priya = await page.evaluate(() => { const b = [...document.querySelectorAll('.smk-pick')].find(x => /Priya Nair/.test(x.innerText)); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.move(priya.x, priya.y, { steps: 1 });
  mark('hover_row', { hover: priya });
  await until(6 + 4.615 + 0.3);
  const how = await clickAt(page, { kind: 'sel', v: '.smk-pick', re: 'Priya Nair' }); const tPick = Date.now();
  mark('row_pick', { how }); mark('frame:row_pick');
  const keys = ['payrollNumber', 'dob', 'hours', 'rate'];
  for (let i = 0; i < 4; i++) {
    await sleep(Math.max(0, tPick + Math.round((0.6 * (i + 1)) * 1000) - Date.now()));
    const h = await clickAt(page, { kind: 'key', v: 'cell-' + keys[i] }); mark('jot_' + (i + 1), { key: keys[i], how: h });
  }
  await sleep(350);
  await sc('pad_box', { pad: await textRect(page, /Payroll number:/, '.smk-pad'), padLines: await page.evaluate(() => (document.querySelector('.smk-pad')?.innerText || '').split('\n')) });
  mark('frame:pad_four');
  const tRing1 = tPick + 3955; await sleep(Math.max(0, tRing1 - Date.now()));
  const h1 = await clickAt(page, { kind: 'key', v: 'ring' }); mark('ring_1', { how: h1 }, Date.now());
  await sleep(120);
  await sc('after_ring_scroll_natural');
  const v1 = await setScroll(page, 'bottom'); await sleep(80);
  await sc('scroll_set', { value: v1, beat: 'call' });
  mark('log1_box', { lines: [await textRect(page, /Home postcode\?/, '.smk-log'), await textRect(page, /Give me a second/, '.smk-log'), await textRect(page, /Ring back when you have/, '.smk-log')], log: rect(await page.evaluate(() => { const e = document.querySelector('.smk-log'); return e && e.getBoundingClientRect().toJSON(); })) });
  mark('frame:call_bottom');
  await sleep(Math.max(0, tRing1 + 3655 - Date.now()));
  const v2 = await setScroll(page, 60); await sleep(60);
  await sc('scroll_set', { value: v2, beat: 'land_swap' }); mark('frame:land_start');
  await sleep(Math.max(0, tRing1 + 3955 - Date.now()));
  const hOff = await clickAt(page, { kind: 'key', v: 'cell-rate' }); const tOff = Date.now(); mark('swap_off', { how: hOff }, tOff);
  await sleep(40); await sc('swap_off_state'); mark('frame:swap_off');
  await sleep(Math.max(0, tOff + 600 - Date.now()));
  const hOn = await clickAt(page, { kind: 'key', v: 'cell-postcode' }); mark('swap_on', { how: hOn });
  await sleep(40); await sc('swap_on_state'); mark('frame:swap_on');
  await sleep(Math.max(0, tOff + 1300 - Date.now()));
  const h2 = await clickAt(page, { kind: 'key', v: 'ring' }); mark('ring_2', { how: h2, sinceSwapOff: (Date.now() - tOff) / 1000 });
  let landed = null; const tl = Date.now();
  while (Date.now() - tl < 6000) { landed = await page.evaluate(() => { const e = [...document.querySelectorAll('.smk-end-line')].find(x => x.offsetParent); return e ? true : null; }); if (landed) break; await sleep(25); }
  if (!landed) throw new Error('landed (.smk-end-line) never appeared');
  const tLanded = Date.now(); mark('landed', { sinceSwapOff: (tLanded - tOff) / 1000, limit: 2.1 }, tLanded);
  await sleep(500);
  const top1 = await page.evaluate(() => { const b = [...document.querySelectorAll('.smk-body')].find(e => e.offsetParent); return b && Math.round(b.scrollTop * 10) / 10; });
  mark('landed_top', { value: top1, max: await page.evaluate(() => { const b = [...document.querySelectorAll('.smk-body')].find(e => e.offsetParent); return b && b.scrollHeight - b.clientHeight; }) });
  await sc('landed_state');
  mark('landed_box', { landed: await textRect(page, /Bank details changed/), what: await textRect(page, /What Payroll asked/), rows: await textRect(page, /You had it/), ok540: null });
  mark('frame:landed');
  await sleep(Math.max(0, tLanded + 4200 - Date.now()));
  mark('landed_top_late', { value: await page.evaluate(() => { const b = [...document.querySelectorAll('.smk-body')].find(e => e.offsetParent); return b && Math.round(b.scrollTop * 10) / 10; }) });
  const hf = await clickAt(page, { kind: 'key', v: 'finish' }); mark('finish_click', { how: hf });
  await sleep(700); mark('flip_shown', { buttons: await buttons(page) }); mark('frame:flip');
  await sleep(3000);
  mark('end');
}
