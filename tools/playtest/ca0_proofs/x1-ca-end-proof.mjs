// X1 live proof: a CA episode holds its success screen until the player ends it after the debrief.
//   node x1-ca-end-proof.mjs <mode> <gameId> <port> <outDir>   mode: keep (ca04) | finish (ca17, Finish then End)
// The game is seeded to the point after the defend round (new-game.sh --set ...), then the proof completes the
// mission's conclusion task so the success screen is pending, as it is at the real defend completion.
import { launch, sleep } from './_pl.mjs';
const [mode, gid, port, out, concludeTask] = process.argv.slice(2);
const L = await launch(gid, port, out);
const P = L.page;
const ev = (f, ...a) => P.evaluate(f, ...a).catch((e) => ({ err: String(e).slice(0, 200) }));
const step = (n, pass, x = {}) => console.log('STEP', n, pass ? 'PASS' : 'FAIL', JSON.stringify(x).slice(0, 400));
const txt = () => ev(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 1500));
const clickBtn = (re) => ev((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].find((x) => r.test(x.textContent.trim()) && x.offsetParent); if (b) { b.click(); return b.textContent.trim(); } return null; }, re.source);
const has = (id) => ev((i) => !!document.getElementById(i), id);
const waitFor = async (fn, ms = 20000) => { const e = Date.now() + ms; while (Date.now() < e) { if (await fn()) return true; await sleep(300); } return false; };
const worldPos = (npc) => ev((id) => { const n = window.npcManager?.npcs?.get?.(id); return n ? { x: n.sprite?.x, y: n.sprite?.y } : null; }, npc);

// 1. conclude the mission (defend complete) with the success screen pending
const c = await ev((t) => { const m = window.objectivesManager; return m.completeTask(t); }, concludeTask);
await sleep(2500);
step('mission concluded, no success screen yet', !(await has('scenario-success-screen')), { concluded: await ev(() => window.breakEscapeConfig?.missionConcludedAt || !!window.gameState?.missionConcluded) });
await L.shot(`${mode}_01_concluded`);

// 2. open the kiosk (reads the debrief) and close it
await ev(() => window.__test.interact('training_kiosk', { timeoutMs: 15000 }));
await sleep(2500);
await L.shot(`${mode}_02_debrief`);
const t2 = await txt();
step('debrief on screen', /Finish|debrief|Debrief/i.test(t2), { t: t2.slice(0, 160) });
if (mode === 'finish') {
  const f = await clickBtn(/^Finish/); await sleep(1500);
  await L.shot(`${mode}_03_finished_card`);
  const t3 = await txt();
  step('finished card agrees with the world', /Close this screen to look around/i.test(t3) && !/close this window/i.test(t3), { t: t3.slice(0, 400) });
}
// close the kiosk by the X
await ev(() => window.__test.minigame.close());
await sleep(1200);
await L.shot(`${mode}_04_warning`);
const warn = await txt();
step('warning is up with CA copy', /Episode complete/i.test(warn) && /End the episode/i.test(warn) && /Keep looking around/i.test(warn), { t: warn.slice(0, 300) });
step('success screen still held behind it', !(await has('scenario-success-screen')));

if (mode === 'keep') {
  await ev(() => document.getElementById('ending-check-keep').click());
  await sleep(2500);
  await L.shot(`${mode}_05_looking_around`);
  step('warning gone, no success screen, panel button present', !(await has('ending-check-overlay')) && !(await has('scenario-success-screen')) && !!(await ev(() => document.querySelector('.objectives-end-button')?.textContent)), { btn: await ev(() => document.querySelector('.objectives-end-button')?.textContent) });
  // talk to Thandiwe: walk and talk through the bridge
  await ev(() => window.__test.moveToNear('thandiwe_moyo', { timeoutMs: 20000 }));
  await ev(() => window.__test.interact('thandiwe_moyo', { timeoutMs: 15000 }));
  await sleep(3000);
  await L.shot(`${mode}_06_thandiwe`);
  const tt = await txt();
  step('conversation with Thandiwe opened', /Thandiwe/i.test(tt), { t: tt.slice(0, 200) });
  await ev(() => window.__test.minigame.close?.());
  await sleep(1500);
  step('still no success screen after the chat', !(await has('scenario-success-screen')));
  await ev(() => window.endingCheck?.endHeld?.()); // the panel button's click handler
}
if (mode === 'finish') {
  await ev(() => document.getElementById('ending-check-end').click());
}
await sleep(3500);
await L.shot(`${mode}_07_after_end`);
const fin = await txt();
step('success screen shows after End the episode', await has('scenario-success-screen'), { t: fin.slice(0, 250), btn: await ev(() => document.getElementById('success-screen-return')?.textContent) });
console.log('ERRS', JSON.stringify(L.errs.slice(0, 5)));
await L.browser.close();
