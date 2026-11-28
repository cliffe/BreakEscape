// Live proof of the shared-desk scene on the REAL path (bootstrap, server sync, reload at each step).
//   game: tools/playtest/new-game.sh test_shared_desk (a fresh game per path; no DB rows are added)
//   The scene comes from the game's own scenario (its play block names 'shared-desk'); nothing is swapped in memory.
//   node shared-desk-proof.mjs <landed|leave|x> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [path, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { path, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 400)); };
const state = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { scene: m?._sceneType ?? null, stage: s?.episode?.stage ?? null, sd: s?.sharedDesk ?? null, landed: window.gameState?.globalVariables?.tps_landed, tracker: document.querySelector('.shd-tracker-count')?.textContent ?? null, flip: document.querySelector('.aw-flip .aw-play')?.textContent ?? null, monitor: !!document.querySelector('.pc-monitor .shd-root'), cancel: [...document.querySelectorAll('button')].some((b) => /cancel/i.test(b.textContent)) }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(700); };
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('ep_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await state()); };
const shot = (n) => L.shot(`sd_${path}_${n}`);
await open();
await click('.epr-start');
step('play-stage', await state());
await click('.epr-launch');
step('scene-open', await state()); await shot('01_open');
for (const id of ['conv', 'shield', 'mail']) await click(`[data-item-id="${id}"]`);
step('looked-3', await state()); await shot('02_looked_three');
if (path === 'x') {
  await click('[data-item-id="drive"]'); await click('.shd-send'); step('summary-shown', await state()); await shot('03_summary_before_x');
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await state()); await shot('04_after_x');
  await reload('after-x');
  await click('.epr-launch');
  step('scene-reopened', await state()); await shot('05_reopened_fresh');
} else if (path === 'leave') {
  await click('.shd-leave'); step('summary-leave', await state()); await shot('03_summary_leave');
  await click('.shd-finish'); await sleep(1500);
  step('after-finish', await state()); await shot('04_after_finish');
  await reload('after-finish'); await shot('05_after_reload');
} else {
  await click('[data-item-id="drive"]');
  step('drive-looked-send-offered', { send: await L.page.evaluate(() => !!document.querySelector('.shd-send')), ...(await state()) }); await shot('03_send_offered');
  await click('.shd-send'); step('summary-landed', await state()); await shot('04_summary_landed');
  await click('.shd-finish'); await sleep(1500);
  step('after-finish', await state()); await shot('05_after_finish');
  await reload('after-finish'); await shot('06_after_reload');
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`sd_${path}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
