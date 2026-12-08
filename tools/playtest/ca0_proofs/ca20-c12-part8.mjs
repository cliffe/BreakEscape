// CA R5 C12 live proof part 6 (ca20): fresh game with trap_done; kiosk to the cafe, laptop Wi-Fi panel hotspot Joined, then Lorna's ring (stops at the ring).
//   node ca20-c12-part8.mjs <gameId> <port> <outDir>   (game at the "Go to the café" step-away)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const clickAny = async (re) => { const ok = await ev((s) => { const rx = new RegExp(s, 'i'); const els = [...document.querySelectorAll('button,[role=button],label,li,div')].filter(e => e.offsetParent && rx.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 160); els.sort((a, b) => a.innerText.length - b.innerText.length); if (!els[0]) return false; els[0].click(); return true; }, re); await sleep(1000); return ok; };
const R = { gid, proof: 'ca20-c12-part8', steps: [] };
const snap = async (n, len = 700) => { R.steps.push({ n, mg: await ev(() => window.__test.getState().activeMinigame?.id || null), room: await ev(() => window.__test.getState().player?.room), btns: await btns(), body: (await body()).slice(0, len) }); await L.shot('p8_' + n); };
const g = (k) => ev((k) => window.gameState.globalVariables[k], k);
const save = () => { L.save('part8_result.json', R); };
await ev(() => window.stateSync.writeGlobal('ca20_trap_done', true)); await sleep(500);
await ev(() => window.__test.minigame.close?.()); await sleep(500);
await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
await snap('k');
for (let i = 0; i < 14; i++) {
  const bs = await btns();
  if (bs.some(b => /^Go to the café$/i.test(b))) break;
  if (bs.includes("Skip the attacker's side")) { await clickAny("^Skip the attacker's side$"); continue; }
  if (bs.includes('Start')) { await clickAny('^Start$'); continue; }
  if (bs.includes('Make the choices')) { await clickAny('^Make the choices$'); continue; }
  if (bs.includes('Next choice')) { await clickAny('Take the seat with its back'); await clickAny('Ring the service desk now'); await clickAny('^Next choice$'); continue; }
  if (bs.includes('See where they led')) { await clickAny('Ring the service desk now'); await clickAny('^See where they led$'); continue; }
  await clickAny('^(Continue|Next|Next choice|See where they led)$');
}
R.go = await clickAny('^Go to the café$'); await sleep(2500);
await snap('after_go');
// Zainab's cafe_day chat
for (let i = 0; i < 8; i++) {
  const s = await ev(() => window.__test.getState()); const d = s?.dialogue; if (!d) break;
  if (d.awaitingChoice) { await ev(() => window.__test.minigame.choose(/Will do/)); await sleep(1500); continue; }
  await ev(() => window.__test.minigame.continue()); await sleep(1200);
}
R.cafeOpen = await g('ca20_cafe_open');
R.objectives = (await body()).slice(0, 500);
await L.shot('p8_objectives_accent');
R.enter = (await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })))?.ok; await sleep(2000);
await snap('in_cafe');
// ring now, while the 120 s timer has not fired (a ring is onceOnly)
const GV = () => ev(() => { const g = window.gameState.globalVariables; return { in_cafe: g.ca20_in_cafe, outside: g.ca20_outside, owed: g.ca20_call_owed, ended: g.ca20_call_ended, pick: g.ca20_call_pick, overheard: g.ca20_call_overheard, given: g.ca20_call_code_given, due: g.ca20_call_due, done: g.ca20_cafe_done, wifi: g.ca20_wifi_pick, ordered: g.ca20_ordered }; });
R.gv0 = await GV();
await ev(() => window.stateSync.writeGlobal('ca20_call_due', true)); await sleep(3000);
await snap('ring', 900);
R.ringDom = await ev(() => [...document.querySelectorAll('[class*=ringer] *, [id*=ringer] *, [class*=incoming] *')].filter(e => e.offsetParent).map(e => e.tagName + '.' + e.className + '|' + (e.innerText || '').slice(0, 40)).slice(0, 25));
R.gv1 = await GV();
save(); console.log(JSON.stringify({ gv0: R.gv0, gv1: R.gv1, ringDom: R.ringDom, btns: R.steps.at(-1).btns }));
await L.browser.close();
