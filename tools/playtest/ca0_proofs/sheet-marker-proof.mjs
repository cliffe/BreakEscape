// Live proof of the sheet-marker scene on the REAL path (bootstrap, runner play stage, server sync, reload).
//   game: tools/playtest/new-game.sh test_sheet_marker (a fresh game per path; no DB rows added)
//   node sheet-marker-proof.mjs <landed|x> <gameId> <port> <outDir>
//   KIOSK=training_kiosk node sheet-marker-proof.mjs landed <ca11 gameId> ... runs the same path on ca11 (the fixture needs a DB row).
// Prints PASS/FAIL at the end (scene opened, two calls, landed, flip stage after finish, no page errors).
// The scene comes from the game's own scenario (its play block names 'sheet-marker'); nothing is swapped in memory.
import { launch, sleep } from './_pl.mjs';
const [path, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { path, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 400)); };
const state = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { scene: m?._sceneType ?? null, stage: s?.episode?.stage ?? null, sm: s?.sheetMarker ?? null, landed: window.gameState?.globalVariables?.tps_landed, flip: document.querySelector('.aw-flip .aw-play')?.textContent ?? null }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const KIOSK = process.env.KIOSK || 'ep_kiosk';
const open = async () => { const r = await L.page.evaluate((k) => window.__test.interact(k), KIOSK); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const shot = (n) => L.shot(`${path}_${n}`);
await open(); await click('.epr-start');
step('play-stage', await state()); await shot('01_play_panel');
await click('.epr-launch');
step('scene-open', await state()); await shot('02_scene');
await click('[data-key="row-0"]');
await click('[data-key="cell-payrollNumber"]'); await click('[data-key="cell-dob"]');
await shot('03_two_on_pad');
await click('.smk-ring');
step('call1', await state()); await shot('04_call1_stopped');
if (path === 'x') {
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await state()); await shot('05_after_x');
  await sleep(2500); await L.browser.close(); L = await launch(gid, port, out);
  await open();
  step('reload-after-x', await state()); await shot('06_after_reload');
  await click('.epr-start').catch(() => {});
  await click('.epr-launch').catch(() => {});
  step('scene-reopened-fresh', await state());
} else {
  await click('[data-key="cell-postcode"]');
  await click('.smk-ring');
  step('call2', await state()); await shot('05_landed_end');
  await click('.smk-finish'); await sleep(1500);
  step('after-finish', await state()); await shot('06_after_finish');
  await sleep(2500); await L.browser.close(); L = await launch(gid, port, out);
  await open();
  step('reload-after-finish', await state()); await shot('07_after_reload');
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${path}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
const S = (n) => res.steps.find((x) => x.n === n);
const ok = path === 'x'
  ? S('call1')?.sm?.callsUsed === 1 && !L.errs.length
  : S('scene-open')?.sm?.mode === 'taker' && S('call2')?.sm?.status === 'landed' && S('after-finish')?.stage === 'flip' && !L.errs.length;
console.log(ok ? 'PASS' : 'FAIL');
process.exitCode = ok ? 0 : 1;
await L.browser.close();
