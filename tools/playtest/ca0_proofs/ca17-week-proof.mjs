// Live proof of ca17's shared-desk week (defend.practice) on the REAL path.
//   game: tools/playtest/new-game.sh ca17_acceptable_use_defend   (fresh game; no rows added)
//   node ca17-week-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const step = (n, o = {}) => console.log(n, JSON.stringify(o).slice(0, 900));
const mg = (fn) => L.page.evaluate(fn);
const txt = () => mg(() => (document.querySelector('.minigame-container, .minigame-overlay, #minigame-container')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 900));
const wk = () => mg(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { open: !!m, scene: m?._sceneType ?? null, week: s?.sharedDeskWeek ?? null, frame: !!document.querySelector('.pc-monitor'), bezel: !!document.querySelector('.pc-monitor-bezel') }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(700); };
const press = async (re) => { const ok = await mg(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.offsetParent&&new RegExp(${JSON.stringify(re)},'i').test(b.innerText));if(!b)return false;b.click();return true;})()`); await sleep(800); if (!ok) step('press-miss', { re }); return ok; };
const open = async () => { const r = await mg(() => window.__test.interact('training_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await wk()); };
const shot = (n) => L.shot(`ca17_week_${n}`);
const setAll = async (pick) => { // pick(callIndex) -> option index
  const ids = await mg(() => [...document.querySelectorAll('.shd-tile')].map(t => t.dataset.callId));
  for (let i = 0; i < ids.length; i++) { await click(`.shd-tile[data-call-id="${ids[i]}"]`); const idx = pick(i); await L.page.evaluate((k) => document.querySelectorAll('.shd-opt')[k]?.click(), idx); await sleep(400); }
};
const clip = () => mg(() => { const r = []; const vw = innerWidth, vh = innerHeight; document.querySelectorAll('.pc-monitor *, .minigame-container *').forEach(e => { if (!e.offsetParent) return; const b = e.getBoundingClientRect(); if (b.width && (b.right > vw + 1 || b.left < -1)) r.push(e.className + ':' + Math.round(b.left) + '-' + Math.round(b.right)); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'hidden') r.push('hidden-x:' + e.className); }); const fs = [...document.querySelectorAll('.shd-line,.shd-opt,.shd-tile')].map(e => parseFloat(getComputedStyle(e).fontSize)); return { vw, vh, clipped: r.slice(0, 10), minFont: Math.min(...fs) }; });

await open(); await click('.epr-start'); await click('.epr-launch');
for (const id of ['conv', 'shield', 'customers']) await click(`[data-item-id="${id}"]`);
await click('.shd-send'); await click('.shd-finish'); await sleep(1500);
await press('^Continue');
step('practice-launch', { text: await txt() }); await shot('01_launch');
await click('.epr-launch');
step('week-open', await wk()); await shot('02_week_open');

// Esc mid-week: the scene closes, the runner stays open
await click('.shd-tile[data-call-id="protection"]'); await L.page.evaluate(() => document.querySelectorAll('.shd-opt')[1]?.click()); await sleep(400);
await shot('03_one_call_set');
await L.page.keyboard.press('Escape'); await sleep(900);
step('after-esc', { ...(await wk()), launchBtn: await mg(() => !!document.querySelector('.epr-launch')) });
await shot('04_after_esc');
await click('.epr-launch');
step('reopened-after-esc', await wk()); await shot('05_reopened_monday_after_esc');
// X mid-week
await click('.shd-tile[data-call-id="converter"]'); await L.page.evaluate(() => document.querySelectorAll('.shd-opt')[1]?.click()); await sleep(400);
step('before-x', await wk());
step('x-closeResult', await mg(() => window.MinigameFramework.currentMinigame.closeResult()));
await mg(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
step('after-x', { ...(await wk()), launchBtn: await mg(() => !!document.querySelector('.epr-launch')) });
await click('.epr-launch');
step('reopened-after-x', await wk()); await shot('06_reopened_monday_after_x');

// run 1: every call the unsafe way
await setAll(() => 0); await shot('07_all_set');
await click('.shd-run'); step('run1', { w: (await wk()).week, text: await txt() }); await shot('08_run1');
// Current rule: Carry on shows after ONE Run (canCarryOn: runs >= minRuns, default 1); the comparison hint
// (.shd-carryhint) shows only when the latest Run held every call and stopped every visit (offerComparison).
const carryState = () => mg(() => ({ carry: !!document.querySelector('.shd-carry'), hint: document.querySelector('.shd-carryhint')?.textContent ?? null }));
const expect = (name, ok, got) => step(ok ? 'PASS-' + name : 'FAIL-' + name, got);
{ const c = await carryState(); expect('carry-after-run1', c.carry && c.hint === null, c); }
// run 2: different held calls (hold 3rd and 4th, slip the rest)
await setAll((i) => (i === 2 || i === 3 || i === 1) ? 1 : 0);
await click('.shd-run'); step('run2', { w: (await wk()).week, carry: await mg(() => !!document.querySelector('.shd-carry')) });
{ const c = await carryState(); expect('carry-after-run2-slips', c.carry && c.hint === null, c); } await shot('09_run2');
// run 3: hold everything
await setAll((i) => ({ 0: 1, 1: 1, 2: 1, 3: 1, 4: 1 })[i]);
await click('.shd-run'); step('run3', { w: (await wk()).week, text: await txt() });
{ const c = await carryState(); expect('carry-and-hint-after-clean-run', c.carry && /visitors? (was|were) stopped/.test(c.hint ?? ''), c); } await shot('10_run3_all_held');
// narrow window
await L.page.setViewportSize({ width: 800, height: 600 }); await sleep(900);
step('narrow-results', await clip()); await shot('11_narrow_results');
await click('.shd-tile[data-call-id="signin"]'); await shot('12_narrow_call');
await L.page.evaluate(() => { const r = document.querySelector('.shd-results'); r?.scrollIntoView(); }); await sleep(400); await shot('13_narrow_results_scrolled');
step('narrow-clip2', await clip());
await L.page.setViewportSize({ width: 1280, height: 800 }); await sleep(600);
// Carry on
const cr = await mg(() => ({ finished: window.MinigameFramework.currentMinigame.finished, carryBtn: !!document.querySelector('.shd-carry') }));
expect('carry-button-before-carry', cr.carryBtn, cr); step('before-carry', cr);
await mg(() => { window.__lastResult = null; const m = window.MinigameFramework.currentMinigame; const o = m.closeResult.bind(m); m.closeResult = () => (window.__lastResult = o()); });
await click('.shd-carry'); await sleep(1200);
step('after-carry', { lastResult: await mg(() => window.__lastResult), scene: await wk(), text: await txt() }); await shot('14_after_carry_drill');
// the reload check is ca17-week-reload.mjs (a returning game shows a CONTINUE? card, so launch() is slow)
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
