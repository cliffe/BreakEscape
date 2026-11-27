// Live proof of the shared defend.practice slot on the REAL path (bootstrap, server sync, reload at each step).
//   game: tools/playtest/new-game.sh test_practice_slot   (needs a Mission row; ask CA0 to register it)
//   node practice-slot-proof.mjs <finish|x> <gameId> <port> <outDir>
// Path: brief -> play (Land it) -> flip -> defend: practice panel -> scene -> (finish | X, reload, again) -> reload
// (practice skipped) -> inbox launch. Reloads at every step. Not yet run: it waits for the row.
import { launch, sleep } from './_pl.mjs';
const [path, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { path, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 300)); };
const state = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { scene: m?._sceneType ?? null, stage: s?.episode?.stage ?? null, practiceDone: s?.episode?.practiceDone ?? null, heading: document.querySelector('.epr-heading, .aw-flip .aw-heading')?.textContent ?? null, button: document.querySelector('.epr-launch')?.textContent ?? null, stored: window.gameState?.globalVariables?.episode_tpr_before_state?.practice ?? null }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(900); };
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('ep_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => { await sleep(2500); await L.browser.close(); L = await launch(gid, port, out); await open(); step('reload-' + tag, await state()); };
const shot = (n) => L.shot(`practice_${path}_${n}`);
await open(); step('opened', await state());
await click('.epr-start'); await click('.epr-launch'); await click('.epr-pst-land'); await reload('flip');
await click('.aw-continue');
step('practice-panel', await state()); await shot('01_panel');
await click('.epr-launch'); step('scene-open', await state()); await shot('02_scene');
if (path === 'x') {
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await state()); await reload('after-x');
  await click('.epr-launch'); step('scene-restarted', await state());
}
await click('.epr-pst-land'); await sleep(1200);
step('after-finish', await state()); await shot('03_after_finish');
await reload('after-finish'); await shot('04_after_reload');
await click('.epr-launch'); step('inbox-opened', await state()); await shot('05_inbox');
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`practice_${path}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
