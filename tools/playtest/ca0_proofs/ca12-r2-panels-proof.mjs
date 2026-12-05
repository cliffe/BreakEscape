// R2 proof (ca12): the debrief concept panels by screen/door choice, the step-away prompt text, and the flip haul rows.
//   node ca12-r2-panels-proof.mjs <debrief|flip> <gameId> <port> <outDir> <regex that must match> <regex that must not match>
// Seeds the episode state to the stage, opens the training kiosk, and checks the page text. Game seeds are in the handover note.
import { launch, sleep } from './_pl.mjs';
const [stage, gid, port, out, must, mustNot] = process.argv.slice(2);
const L = await launch(gid, port, out);
const P = L.page;
const ev = (f, ...a) => P.evaluate(f, ...a).catch((e) => ({ err: String(e).slice(0, 200) }));
const step = (n, pass, x = {}) => console.log('STEP', n, pass ? 'PASS' : 'FAIL', JSON.stringify(x).slice(0, 700));
const epi = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages, stepAway: e.strings.stepAway }; });
console.log('STEPAWAY', epi.stepAway);
const at = epi.stages.indexOf(stage);
await ev(([id, st, at, stage]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage }), [epi.id, epi.stages, at, stage]);
await sleep(800);
await ev(() => window.__test.moveToNear('training_kiosk', { timeoutMs: 20000 }));
let txt = '';
for (let i = 0; i < 4; i++) {
  await ev(() => window.__test.interact('training_kiosk', { timeoutMs: 15000 }));
  await sleep(3500);
  txt = String(await ev(() => document.querySelector('.minigame-container, .minigame-overlay, .modal')?.innerText?.replace(/\s+/g, ' ') || document.body.innerText.replace(/\s+/g, ' ')));
  if (/Debrief|What you walked away|What these visitors/i.test(txt)) break;
}
await L.shot(`${stage}_view`);
console.log('TEXT', txt.slice(0, 2500));
if (must) step(`matches /${must}/`, new RegExp(must).test(txt));
if (mustNot && mustNot !== '-') step(`does not match /${mustNot}/`, !new RegExp(mustNot).test(txt));
console.log('ERRS', JSON.stringify(L.errs.slice(0, 5)));
await L.browser.close();
