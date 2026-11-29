// Live proof of the sheet-marker layout and result/call-log lines (caepfix ca11 fixes 1, 10, 11) on the REAL path.
//   game: PLAYTEST_PORT=3456 tools/playtest/new-game.sh ca11_misdirected_data (fresh)
//   node ca11-sheet-layout-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out);
const step = (n, o = {}) => console.log(n, JSON.stringify(o).slice(0, 1500));
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const clickBtn = async (re) => { const ok = await L.page.evaluate((r) => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && new RegExp(r, 'i').test((b.innerText || '').trim())); if (b) { b.click(); return (b.innerText || '').trim(); } return null; }, re); await sleep(900); return ok; };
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
await click('[data-key="row-4"]');
for (const k of ['payrollNumber', 'dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
await click('.smk-ring'); await L.shot('02_taker_dash_note');
step('log', await L.page.evaluate(() => [...document.querySelectorAll('.smk-log .smk-line')].map(n => n.className.replace('smk-line ', '') + ': ' + n.innerText)));
// Back to a clean run: X, reopen, land with Priya.
await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
await openKiosk(); await click('.epr-launch').catch(() => {});
await click('[data-key="row-0"]');
for (const k of ['payrollNumber', 'dob', 'postcode']) await click(`[data-key="cell-${k}"]`);
await click('.smk-ring'); await click('.smk-finish'); await sleep(1500);
await openKiosk(); await clickBtn('^continue'); await sleep(2500);
await click('.epr-launch');
const senderM = await measure('sender'); step('sender', senderM); await L.shot('03_sender_layout');
await click('[data-key="rcpt-whitaker"]'); await click('[data-key="send"]'); await sleep(800); await L.shot('04_sender_result_whole_file');
step('result', await L.page.evaluate(() => ({ answers: [...document.querySelectorAll('.smk-answers li')].map(n => n.className + ' | ' + n.innerText), extras: [...document.querySelectorAll('.smk-result .smk-line')].map(n => n.innerText), docScrollX: document.documentElement.scrollWidth - innerWidth })));
await clickBtn('^(done|carry on)'); await sleep(1500);
console.log('pageerrors', JSON.stringify(L.errs));
// PASS: both views fit (no horizontal scroll in the game container, body or page) and no page errors.
const fits = (m) => m && !m.gameScrollX && !m.wrapScrollX && !m.bodyScrollX && !m.docScrollX;
const okTaker = fits(takerM), okSender = fits(senderM);
console.log(okTaker && okSender && !L.errs.length ? 'PASS' : 'FAIL');
process.exitCode = okTaker && okSender && !L.errs.length ? 0 : 1;
await L.browser.close();
