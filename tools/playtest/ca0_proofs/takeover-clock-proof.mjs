// Live proof of the ca08 takeover-clock scene on the REAL path (bootstrap, server sync, reload).
//   game: tools/playtest/new-game.sh test_takeover_clock   (a fresh game per run: the response global is written once)
//   node takeover-clock-proof.mjs <quiet|loud> <tell|password|let|xall|reload> <gameId> <port> <outDir>
//     quiet = read,rule,copy,reply,reset,phone (ran its length); loud = read,reply,reset,phone (rings 15:20)
//     tell|password|let  play the hour, take Hana's seat, press that response, Continue, check the globals, reload
//     xall               X at the four part-way points (hour, count, opening replay, after a replay), nothing written
//     reload             quiet/loud hour to the seat, press password, reload before Continue, reopen: starts fresh
// Screenshots go to <outDir> (use tmp/handover/ca0/takeover_proof/).
import { launch, sleep } from './_pl.mjs';
const [hour, mode, gid, port, out] = process.argv.slice(2);
const HOURS = { quiet: ['read', 'rule', 'copy', 'reply', 'reset', 'phone'], loud: ['read', 'reply', 'reset', 'phone'] };
if (!HOURS[hour] || !['tell', 'password', 'let', 'xall', 'reload'].includes(mode) || !gid || !port || !out) {
  console.error('usage: takeover-clock-proof.mjs <quiet|loud> <tell|password|let|xall|reload> <gameId> <port> <outDir>');
  process.exit(2);
}
let L = await launch(gid, port, out);
const res = { hour, mode, gid, steps: [] };
const step = (n, o = {}) => { res.steps.push({ n, ...o }); console.log(n, JSON.stringify(o).slice(0, 400)); };
const state = () => L.page.evaluate(() => {
  const m = window.MinigameFramework?.currentMinigame;
  const tc = m?.getTestState?.()?.takeoverClock ?? null;
  const g = window.gameState?.globalVariables ?? {};
  return {
    open: !!document.querySelector('.epr-tc-root'), tc,
    landed: g.landedGlobal, response: g.kit_ca08_response,
    stage: m?.getTestState?.()?.episode?.stage ?? null,
    time: document.querySelector('.epr-tc-time')?.textContent ?? null,
    badge: !!document.querySelector('.epr-tc-badge img.epr-tc-avatar'),
    flip: document.querySelector('.aw-flip')?.textContent?.slice(0, 120) ?? null
  };
});
const click = async (sel) => { await L.page.waitForSelector(sel, { timeout: 8000 }); await L.page.click(sel); await sleep(500); };
const shot = (n) => L.shot(`${hour}_${mode}_${n}`);
const openKiosk = async () => { const r = await L.page.evaluate(() => window.__test.interact('ep_kiosk')); await sleep(1500); if (!r?.ok) step('interact-failed', r); };
const toScene = async () => { await openKiosk(); await click('.epr-start'); await click('.epr-launch'); await sleep(600); };
const closeX = async () => { await click('.se-overlay-close'); await sleep(700); };
const reload = async (tag, reopen) => {
  await sleep(2500); // let stateSync flush
  await L.browser.close();
  L = await launch(gid, port, out);
  await openKiosk();
  step('reload-' + tag, await state());
  if (reopen) { await click(reopen); await sleep(600); step('reopened-' + tag, await state()); }
};
const playHour = async () => { for (const id of HOURS[hour]) await click(`[data-action="${id}"]`); };

await toScene();
step('scene-open', await state()); await shot('00_hour_open');
if (mode === 'xall') {
  await click('[data-action="read"]'); await click('[data-action="rule"]');
  await shot('01_x_during_hour'); await closeX(); step('x1-during-hour', await state());
  await click('.epr-launch'); await sleep(600);
  await playHour(); await shot('02_x_on_count'); await closeX(); step('x2-on-count', await state());
  await click('.epr-launch'); await sleep(600);
  await playHour(); await click('.epr-tc-take'); await shot('03_x_on_opening_replay'); await closeX(); step('x3-opening-replay', await state());
  await click('.epr-launch'); await sleep(600);
  await playHour(); await click('.epr-tc-take'); await click('[data-mode="password"]'); await shot('04_x_after_replay'); await closeX(); step('x4-after-replay', await state());
  await reload('after-x4', '.epr-launch');
  await shot('05_after_reload');
} else {
  await playHour();
  step('count', await state()); await shot('01_count');
  await click('.epr-tc-take');
  step('seat-opening', await state()); await shot('02_seat_opening');
  const pick = mode === 'reload' ? 'password' : mode;
  await click(`[data-mode="${pick}"]`);
  await sleep(1500); // the stamps reveal at revealMs
  step('replay-' + pick, await state()); await shot('03_replay_' + pick);
  for (const other of ['tell', 'password', 'let'].filter((m) => m !== pick)) { await click(`[data-mode="${other}"]`); await sleep(1500); await shot(`04_replay_${other}`); }
  if (mode === 'reload') {
    step('before-reload-no-continue', await state());
    await reload('mid-seat', '.epr-launch');
    await shot('05_after_reload_reopened');
  } else {
    await click(`[data-mode="${pick}"]`).catch(() => {});
    await click('.epr-tc-continue');
    await sleep(1500);
    step('after-continue', await state()); await shot('05_after_continue');
    await reload('after-continue');
    await shot('06_after_reload');
  }
}
res.errs = L.errs; res.posts = L.posts.map((p) => p.url);
L.save(`${hour}_${mode}_result.json`, res);
console.log('ERRS', JSON.stringify(L.errs));
await L.browser.close();
