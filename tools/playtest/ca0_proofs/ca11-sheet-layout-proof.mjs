// Live proof of the sheet-marker layout and result/call-log lines (caepfix ca11 fixes 1, 10, 11) on the REAL path.
//   game: PLAYTEST_PORT=3456 tools/playtest/new-game.sh ca11_misdirected_data (fresh)
//   node ca11-sheet-layout-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const step = (n, o = {}) => console.log(n, JSON.stringify(o).slice(0, 1500));
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const clickBtn = async (re) => { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && new RegExp(r, 'i').test((b.innerText || '').trim())); if (b) { b.click(); return (b.innerText || '').trim(); } return null; }, re); await sleep(900); return ok; };

// R2: real-layout measurements (jsdom cannot lay out). Cells: computed padding and column x; buttons: heights; clipping: the end button sits inside the body's scrollport.
const metrics = () => L.page.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
  const row = document.querySelector('.smk-sheet tbody tr');
  const cells = [...row.querySelectorAll('td')];
  const boxPad = (td) => { const e = td.querySelector('.smk-cell-text, .smk-cell-btn') || td; const c = getComputedStyle(e); return [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].join(' '); };
  const hs = (sel) => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).map(e => Math.round(e.getBoundingClientRect().height));
  const body = document.querySelector('.smk-body'), fin = document.querySelector('.smk-finish');
  const vis = (e) => { if (!e) return null; const b = body.getBoundingClientRect(), f = e.getBoundingClientRect(); return f.top >= b.top - 1 && f.bottom <= b.bottom + 1; };
  const bw = (sel) => [...document.querySelectorAll(sel)].map(e => getComputedStyle(e).borderTopWidth + '/' + getComputedStyle(e).borderLeftWidth);
  return { cellX: cells.map(td => r(td).x), cellPad: [...new Set(cells.map(boxPad))], cellH: [...new Set(cells.map(td => r(td).h))], allBoxed: cells.every(td => td.querySelector('.smk-cell-text, .smk-cell-btn')),
    cellBtnH: hs('.smk-cell-btn'), thBtnH: hs('.smk-th-btn'), ringH: hs('.smk-ring'), finishH: hs('.smk-finish'), stepLinkH: hs('.smk-step-link'),
    finishInside: vis(fin), endInside: vis(document.querySelector('.smk-end')), hintBorder: bw('.smk-hint'), stepBorder: bw('.smk-step-current'), clipped: document.documentElement.scrollWidth - innerWidth };
});
const rel = (m) => m.cellX.map(x => x - m.cellX[0]);   // viewport changes move the whole dialog; column spacing is what must not shift
const sameX = (a, b) => JSON.stringify(rel(a)) === JSON.stringify(rel(b));
const checks = [];
const check = (name, ok, detail) => { checks.push([name, !!ok]); console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(detail)); };
const sizes = [[1920, 1080, '1080'], [1366, 768, '768']];
const openKiosk = async () => { const r = await L.page.evaluate(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const measure = (tag) => L.page.evaluate((t) => {
  const c = document.querySelector('.minigame-container');
  const g = c?.querySelector('.minigame-game-container');
  const wrap = document.querySelector('.smk-sheet-wrap');
  const body = document.querySelector('.smk-body');
  const sheet = document.querySelector('.smk-sheet');
  const hdr = [...document.querySelectorAll('.smk-sheet .smk-th')].map(x => x.innerText.trim());
  return { tag: t, minigame: c?.dataset.minigame, gameW: g && Math.round(g.getBoundingClientRect().width), gameScrollX: g && g.scrollWidth - g.clientWidth,
    wrapScrollX: wrap && wrap.scrollWidth - wrap.clientWidth, bodyScrollX: body && body.scrollWidth - body.clientWidth, sheetW: sheet && Math.round(sheet.getBoundingClientRect().width), docScrollX: document.documentElement.scrollWidth - innerWidth, hdr };
}, tag);
await openKiosk(); await click('.epr-start'); await click('.epr-launch');
const takerM = await measure('taker'); step('taker', takerM); await L.shot('01_taker_layout');
// dash row (Callum Reid): date of birth is '-'
// R4 M1/m1: the sheet must not move under the pointer. Raw viewport y of the table header (no body offset, no scrollTop),
// at both 1920x1080 and 1366x768, through pick, first jot, the fifth-click "pad is full" message, a row switch and a call.
// A difference is allowed only after a call ends, and only equal to the body's scroll change (the reveal auto-scroll).
const ty = () => L.page.evaluate(() => { const b = document.querySelector('.smk-body'); return { y: Math.round(document.querySelector('.smk-sheet thead th').getBoundingClientRect().top), scroll: Math.round(b ? b.scrollTop : 0) }; });
const linkInfoOf = () => L.page.evaluate(() => { const l = document.querySelector('.smk-step-link'); const li = l && l.closest('li'); return l && { h: Math.round(l.getBoundingClientRect().height), border: getComputedStyle(l).borderTopWidth, liBorder: getComputedStyle(li).borderTopWidth, label: l.getAttribute('aria-label') }; });
let linkInfo = null, midLink = null;
const seq = async (w, h, tag, rowKey, otherRow, shotTag) => {
  await L.page.setViewportSize({ width: w, height: h }); await sleep(600);
  const ys = {};
  ys.open = await ty();
  await click(`[data-key="${rowKey}"]`); ys.pick = await ty();
  await click('[data-key="cell-payrollNumber"]'); ys.jot1 = await ty();
  if (!linkInfo) linkInfo = await linkInfoOf();
  for (const k of ['dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
  ys.jot3 = await ty();
  await click('[data-key="cell-mobile"]'); ys.full = await ty();
  await L.page.hover('[data-key="cell-hours"]'); await L.page.click('[data-key="cell-hours"]'); await sleep(300);
  ys.fifth = await ty();
  if (shotTag) {
    const refused = await L.page.evaluate(() => { const c = document.querySelector('[data-key="cell-hours"]'); const cs = getComputedStyle(c); return { cls: c.className, color: cs.borderTopColor, style: cs.borderTopStyle, hover: c.matches(':hover'), focus: document.activeElement === c }; });
    check('refused cell shows the red dashed border while hovered/focused', /smk-refused/.test(refused.cls) && refused.color === 'rgb(164, 38, 44)' && refused.style === 'dashed' && refused.hover, refused);
    await L.shot('02a_refused_cell');
  }
  await click('[data-key="cell-mobile"]'); ys.unjot = await ty();   // take the fourth line off again; the run continues with three
  await click(`[data-key="${otherRow}"]`); ys.switchRow = await ty();
  await click(`[data-key="${rowKey}"]`);
  for (const k of ['payrollNumber', 'dob', 'postcode']) { const on = await L.page.evaluate((kk) => document.querySelector(`[data-key="cell-${kk}"]`)?.className || '', k); if (!/smk-jot/.test(on)) await click(`[data-key="cell-${k}"]`); }
  ys.switchBack = await ty();
  await L.page.click('.smk-ring'); ys.ringNow = await ty(); await sleep(250);
  ys.midCall = await ty();
  midLink = await L.page.evaluate(() => { const l = document.querySelector('.smk-step-link'); return l && { disabled: l.disabled, arrow: getComputedStyle(l, '::after').content }; });
  if (shotTag) await L.shot('02_taker_dash_note');
  await sleep(4500);
  ys.after = await ty();
  // the reveal scrolls the body as lines appear (view:522): from mid-call on, y may differ from the call start only by the scroll change
  const before = ys.switchBack;   // the Ring click itself may scroll the page to the button at 768 (Playwright scrolls into view), so ringNow follows the same rule
  const scrollOk = (v) => v.y === before.y || v.y - before.y === -(v.scroll - before.scroll);
  check(`header y at call start and mid-call differs only by the body's scroll change (${tag})`, scrollOk(ys.ringNow) && scrollOk(ys.midCall), { before, ringNow: ys.ringNow, midCall: ys.midCall });
  const pre = Object.entries(ys).filter(([k]) => !['after', 'midCall', 'ringNow'].includes(k));
  const preOk = pre.every(([, v]) => v.y === ys.open.y);
  const afterOk = scrollOk(ys.after);
  check(`header raw viewport y stays put pick..mid-call (${tag})`, preOk, ys);
  check(`header y after the call differs only by the body's scroll change (${tag})`, afterOk, { before, after: ys.after });
  step('ys-' + tag, ys);
};
// One call ends the run, so each size needs its own fresh game: SEQ_SIZE=1080 or 768 (default 768). Run the proof once per size.
if (process.env.SEQ_SIZE === '1080') await seq(1920, 1080, '1080', 'row-4', 'row-1', true);
else await seq(1366, 768, '768', 'row-4', 'row-1', true);
check('step-3 control: no inner border, chip is 26px (22px line + 2px padding top and bottom, as before), named honestly', linkInfo && linkInfo.border === '0px' && linkInfo.h === 26 && /Ring Payroll/.test(linkInfo.label || ''), linkInfo);
check('step-3 control stays rendered but disabled mid-call, without its arrow', midLink && midLink.disabled === true && /^(none|""|normal)$/.test(midLink.arrow || ''), midLink);
step('log', await L.page.evaluate(() => [...document.querySelectorAll('.smk-log .smk-line')].map(n => n.className.replace('smk-line ', '') + ': ' + n.innerText)));
// Stopped state: the sheet keeps its boxes after Stop, at both sizes.
await sleep(4500); await click('.smk-stop'); await sleep(800);
for (const [w, h, tag] of sizes) {
  await L.page.setViewportSize({ width: w, height: h }); await sleep(600);
  const m = await metrics();
  await L.page.evaluate(() => document.querySelector('.smk-finish')?.scrollIntoView({ block: 'end' })); await sleep(300);
  const mf = await metrics();
  check(`stopped ${tag}: every cell still boxed with 2px 3px padding`, m.allBoxed && m.cellPad.length === 1 && m.cellPad[0] === '2px 3px 2px 3px', m);
  check(`stopped ${tag}: finish button inside the body`, mf.finishInside, mf);
}
await L.page.setViewportSize({ width: 1280, height: 800 }); await sleep(400);
// Back to a clean run: X, reopen, land with Priya.
await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
await openKiosk(); await click('.epr-launch').catch(() => {});
const m0 = await metrics();
await click('[data-key="row-0"]');
const m1 = await metrics();
for (const k of ['payrollNumber', 'dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
await click('.smk-ring');
await sleep(4500);
const sizeRes = {};
for (const [w, h, tag] of sizes) {
  await L.page.setViewportSize({ width: w, height: h }); await sleep(600);
  const m = await metrics(); sizeRes[tag] = m;
  await L.page.evaluate(() => document.querySelector('.smk-finish')?.scrollIntoView({ block: 'end' })); await sleep(300);
  const mf = await metrics(); sizeRes[tag + 'fin'] = mf;
  check(`landed ${tag}: every cell still boxed with 2px 3px padding`, m.allBoxed && m.cellPad.length === 1 && m.cellPad[0] === '2px 3px 2px 3px', m);
  check(`landed ${tag}: columns at the same x as before the pick`, sameX(m0, m), { m0: rel(m0), m: rel(m) });
  check(`landed ${tag}: finish button inside the body, 44px+ high`, mf.finishInside && mf.finishH.every(x => x >= 44), mf);
  check(`landed ${tag}: no page scroll sideways`, !m.clipped, m);
  check(`landed ${tag}: nudge/step borders are 2px`, [...m.hintBorder, ...m.stepBorder].every(x => /^2px\/2px$/.test(x) || /^2px/.test(x)), m);
}
await L.page.setViewportSize({ width: 1280, height: 800 }); await sleep(400);
check('cell column x identical before and after the first pick (1280)', sameX(m0, m1), { m0: m0.cellX, m1: m1.cellX });
check('cell box heights stay 32px+ in taker', m1.cellBtnH.every(x => x >= 32) && m1.cellH.every(x => x >= 32), m1);
await click('.smk-finish'); await sleep(1500);
await openKiosk(); await clickBtn('^continue'); await sleep(2500);
await click('.epr-launch');
const senderM = await measure('sender'); step('sender', senderM); await L.shot('03_sender_layout');
const sm = await metrics().catch(() => null);
check('sender: column-heading buttons are 32px high (not 28)', sm && sm.thBtnH.length > 0 && sm.thBtnH.every(x => x >= 32), sm);
await click('[data-key="rcpt-whitaker"]'); await click('[data-key="send"]'); await sleep(800); await L.shot('04_sender_result_whole_file');
step('result', await L.page.evaluate(() => ({ answers: [...document.querySelectorAll('.smk-answers li')].map(n => n.className + ' | ' + n.innerText), extras: [...document.querySelectorAll('.smk-result .smk-line')].map(n => n.innerText), docScrollX: document.documentElement.scrollWidth - innerWidth })));
await clickBtn('^(done|carry on)'); await sleep(1500);
console.log('pageerrors', JSON.stringify(L.errs));
// PASS: both views fit (no horizontal scroll in the game container, body or page) and no page errors.
const fits = (m) => m && !m.gameScrollX && !m.wrapScrollX && !m.bodyScrollX && !m.docScrollX;
const okTaker = fits(takerM), okSender = fits(senderM);
const okChecks = checks.every(c => c[1]);
console.log('checks', checks.filter(c => c[1]).length + '/' + checks.length);
console.log(okTaker && okSender && okChecks && !L.errs.length ? 'PASS' : 'FAIL');
process.exitCode = okTaker && okSender && okChecks && !L.errs.length ? 0 : 1;
await L.browser.close();
