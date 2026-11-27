// Live proof of the shared play stage on the REAL path (bootstrap, server sync, reload at each step).
//   games: tools/playtest/new-game.sh test_play_stage / test_play_stage_after (a fresh game per path)
//   node play-stage-proof.mjs <before|after> <landed|missed|x> <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [fixture, path, gid, port, out] = process.argv.slice(2);
let L = await launch(gid, port, out);
const res = { fixture, path, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 300)); };
const state = () => L.page.evaluate(() => { const m = window.MinigameFramework?.currentMinigame; const s = m?.getTestState?.(); return { scene: m?._sceneType ?? null, stage: s?.episode?.stage ?? null, playHeld: s?.episode?.playHeld ?? null, landed: window.gameState?.globalVariables?.tps_landed, flip: document.querySelector('.aw-flip .aw-play')?.textContent ?? null, flipMissed: !!document.querySelector('.aw-flip .aw-play.aw-missed'), montage: !!document.querySelector('.aw-montage'), heading: document.querySelector('.aw-flip .aw-heading, .epr-heading')?.textContent ?? null, beats: document.querySelector('.epr-pst-beats')?.textContent ?? null }; });
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(900); };
const open = async () => { const r = await L.page.evaluate(() => window.__test.interact('ep_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const reload = async (tag) => {
  await sleep(2500); // let stateSync flush
  await L.browser.close();
  L = await launch(gid, port, out);
  await open();
  step('reload-' + tag, await state());
};
const shot = (n) => L.shot(`${fixture}_${path}_${n}`);
await open();
step('opened', await state()); await shot('00_brief');
await click('.epr-start');
if (fixture === 'after') {
  step('mistake-stage', await state());
  await click('.epr-launch');
  for (let i = 0; i < 2; i++) { await L.page.evaluate(() => { const r = document.querySelector('.epr-sbx-radio'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await click('.epr-sbx-confirm'); }
  step('flip-montage', await state()); await shot('01_montage_flip');
  await reload('flip');
  await click('.aw-continue');
}
step('play-stage', await state()); await shot('02_play_panel');
await click('.epr-launch');
step('scene-open', await state()); await shot('03_scene');
if (path === 'x') {
  await L.page.evaluate(() => window.MinigameFramework.currentMinigame.requestClose()); await sleep(900);
  step('after-x', await state()); await shot('04_after_x');
  await reload('after-x');
  await click('.epr-launch');
  step('scene-reopened', await state());
} else {
  await click(path === 'landed' ? '.epr-pst-land' : '.epr-pst-miss');
  await sleep(1500);
  step('after-finish', await state()); await shot('04_after_finish');
  await reload('after-finish');
  await shot('05_after_reload');
  if (fixture === 'before') { await click('.aw-continue'); step('defend-stage', await state()); await reload('defend'); }
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${fixture}_${path}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
