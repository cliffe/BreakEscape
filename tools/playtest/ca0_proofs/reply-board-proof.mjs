// Live proof of the reply-board play scene on the REAL path (bootstrap, server sync, reload).
//   game: scenarios/test_reply_board's content as a fresh game (see its README)
//   node reply-board-proof.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 400)); };
const state = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { scene: m?._sceneType ?? null, epStage: s?.episode?.stage ?? null, playHeld: s?.episode?.playHeld ?? null, rb: s?.replyBoard ?? null, counter: document.querySelector('.rb-counter')?.textContent ?? null, pipsUsed: document.querySelectorAll('.rb-pip-used').length, submit: document.querySelector('.rb-submit')?.textContent ?? null, log: document.querySelector('.rb-log')?.textContent ?? null, heading: document.querySelector('.rb-heading, .epr-heading')?.textContent ?? null }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(700); };
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('ep_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await state()); };
const shot = (n) => L.shot(`rb_${n}`);
const pickRow = async (slot) => { await L.page.click(`.rb-option[data-slot="${slot}"]`); await sleep(300); };
const pickAsk = async (id) => { await L.page.click(`.rb-ask[data-ask="${id}"]`); await sleep(300); };

await open(); await click('.epr-start');
step('mistake', await state());
await click('.epr-launch');
for (let i = 0; i < 2; i++) { await L.page.evaluate(() => { const r = document.querySelector('.epr-sbx-radio'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await click('.epr-sbx-confirm'); }
step('flip', await state());
await reload('flip');
await click('.aw-continue');
step('play-panel', await state()); await shot('00_play_panel');
await click('.epr-launch');
step('scene-send', await state()); await shot('01_send');
await click('.rb-send');
step('board', await state()); await shot('02_board');
// X part-way writes nothing
await L.page.click('.rb-bar .se-overlay-close'); await sleep(900);
step('after-x', await state()); await shot('03_after_x');
await reload('after-x');
await click('.epr-launch');
step('scene-reopened', await state());
await click('.rb-send');
await pickRow(3); await pickAsk('name'); await shot('04_picked');
await click('.rb-submit');
step('follow-up-1-refused', await state()); await shot('05_followup_refused');
await pickRow(4); await pickAsk('team');
await click('.rb-submit');
step('follow-up-2-curious', await state()); await shot('06_quiet');
await click('.rb-see');
step('reveal', await state()); await shot('07_reveal');
await click('.rb-next');
step('last', await state()); await shot('08_last');
await click('.rb-finish'); await sleep(1500);
step('after-finish', await state()); await shot('09_after_finish');
await reload('after-finish'); await shot('10_after_reload');
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save('rb_result.json', res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
