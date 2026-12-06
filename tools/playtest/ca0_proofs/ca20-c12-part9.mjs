// CA R5 C12 live proof part 6 (ca20): fresh game with trap_done; kiosk to the cafe, laptop Wi-Fi panel hotspot Joined, then Lorna's ring (stops at the ring).
//   node ca20-c12-part9.mjs <gameId> <port> <outDir>   (game at the "Go to the café" step-away)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out, { keepRinger: true }); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const clickAny = async (re) => { const ok = await ev((s) => { const rx = new RegExp(s, 'i'); const els = [...document.querySelectorAll('button,[role=button],label,li,div')].filter(e => e.offsetParent && rx.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 160); els.sort((a, b) => a.innerText.length - b.innerText.length); if (!els[0]) return false; els[0].click(); return true; }, re); await sleep(1000); return ok; };
const R = { gid, proof: 'ca20-c12-part9', steps: [] };
const snap = async (n, len = 700) => { R.steps.push({ n, mg: await ev(() => window.__test.getState().activeMinigame?.id || null), room: await ev(() => window.__test.getState().player?.room), btns: await btns(), body: (await body()).slice(0, len) }); await L.shot('p9_' + n); };
const mode = process.argv[5] || 'path1';
const g = (k) => ev((k) => window.gameState.globalVariables[k], k);
const save = () => { L.save('part9_result.json', R); };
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
await L.shot('p9_objectives_accent');
R.enter = (await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })))?.ok; await sleep(2000);
await snap('in_cafe');
const GV = () => ev(() => { const g = window.gameState.globalVariables; return { in_cafe: g.ca20_in_cafe, outside: g.ca20_outside, owed: g.ca20_call_owed, ended: g.ca20_call_ended, pick: g.ca20_call_pick, overheard: g.ca20_call_overheard, given: g.ca20_call_code_given, due: g.ca20_call_due, done: g.ca20_cafe_done, wifi: g.ca20_wifi_pick, ordered: g.ca20_ordered }; });
const ringBtn = () => ev(() => { const b = document.querySelector('#phone-ring-layer .incoming-call-answer, .incoming-call-answer'); return !!(b && b.offsetParent); });
const dlg = () => ev(() => { const s = window.__test.getState(); return { d: s.dialogue || null, mg: s.activeMinigame?.id || null }; });
const answerRing = async () => { for (let i = 0; i < 40 && !(await ringBtn()); i++) await sleep(1000); const there = await ringBtn(); R['ring_' + R.steps.length] = there; await snap('ring_' + R.steps.length); if (!there) return false; await ev(() => document.querySelector('.incoming-call-answer').click()); await sleep(3000); return true; };
const talk = async (re, tag) => { for (let i = 0; i < 12; i++) { const d = await dlg(); if (d.d?.awaitingChoice) { await snap(tag + '_choices', 1200); const r = await ev((s) => window.__test.minigame.choose(new RegExp(s)), re); R[tag + '_choose'] = r; await sleep(1500); } else { await ev(() => window.__test.minigame.continue()); await sleep(1200); } if (!(await dlg()).d) break; } await snap(tag + '_done', 900); };
R.gv0 = await GV();
await ev(() => window.stateSync.writeGlobal('ca20_call_due', true));
R.answered = await answerRing();
if (!R.answered) { save(); R.layer = await ev(() => document.getElementById('phone-ring-layer')?.outerHTML?.slice(0, 600) ?? null); R.ringerKeys = await ev(() => { const r = window.phoneRinger; return r ? Object.keys(r).slice(0, 40) : null; }); R.ringerState = await ev(() => { try { return JSON.stringify(window.phoneRinger.state?.() ?? window.phoneRinger.getState?.() ?? null).slice(0, 600); } catch (e) { return String(e); } }); R.logs = L.log.filter(l => /ring|call|lorna|phone/i.test(l)).slice(-25); save(); console.log('NO RING', JSON.stringify({ gv: await GV(), layer: R.layer, keys: R.ringerKeys, st: R.ringerState, logs: R.logs }).slice(0, 4000)); await L.browser.close(); process.exit(0); }
await snap('call_open', 1000);
if (mode === 'path1') { await talk('Read out the alarm code', 'read'); }
else if (mode === 'path2') {
  await talk("call you back", 'defer');
  // ring back from the cafe via the phone
  await ev(() => window.__test.openInventoryItem('phone')); await sleep(1500);
  await ev(() => window.__test.minigame.clickText('Lorna Easton')); await sleep(2000);
  await snap('phone_lorna', 1000);
  R.callBtns = await ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.className + '|' + b.innerText.trim() + '|' + (b.getAttribute('aria-label') || '')).slice(0, 80)));
  console.log(JSON.stringify(R.callBtns));
}
save(); console.log(JSON.stringify({ gv0: R.gv0, gv: await GV(), steps: R.steps.map(s => [s.n, s.room, s.mg, JSON.stringify(s.g)]) }));
await L.browser.close();
