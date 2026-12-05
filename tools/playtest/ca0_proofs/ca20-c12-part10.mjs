// CA R5 C12 live proof part 10 (ca20): continue a game after part9 (modes: path2 = ring back from the cafe, "Not here", porch, read out; seed = write wifi/ordered; then kiosk debrief montage).
//   node ca20-c12-part10.mjs <gameId> <port> <outDir> <path2|none> [seedJson]
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode = 'none', seedJson = '{}'] = process.argv.slice(2);
const L = await launch(gid, port, out, { keepRinger: true }); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const clickAny = async (re) => { const ok = await ev((s) => { const rx = new RegExp(s, 'i'); const els = [...document.querySelectorAll('button,[role=button],label,li')].filter(e => e.offsetParent && rx.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 160); els.sort((a, b) => a.innerText.length - b.innerText.length); if (!els[0]) return false; els[0].click(); return true; }, re); await sleep(1000); return ok; };
const R = { gid, mode, steps: [], debrief: [] };
const GV = () => ev(() => { const g = window.gameState.globalVariables; return { in_cafe: g.ca20_in_cafe, outside: g.ca20_outside, owed: g.ca20_call_owed, ended: g.ca20_call_ended, pick: g.ca20_call_pick, overheard: g.ca20_call_overheard, given: g.ca20_call_code_given, done: g.ca20_cafe_done, wifi: g.ca20_wifi_pick, ordered: g.ca20_ordered }; });
const dlg = () => ev(() => { const s = window.__test.getState(); return { d: s.dialogue || null, mg: s.activeMinigame?.id || null }; });
const snap = async (n, len = 700) => { R.steps.push({ n, room: await ev(() => window.__test.getState().player?.room), g: await GV(), btns: await btns(), body: (await body()).slice(0, len) }); await L.shot('p10_' + n); L.save('part10_result.json', R); };
const talk = async (re, tag) => { for (let i = 0; i < 12; i++) { const d = await dlg(); if (d.d?.awaitingChoice) { await snap(tag + '_choices', 1200); R[tag + '_choose'] = await ev((s) => window.__test.minigame.choose(new RegExp(s)), re); await sleep(1500); } else { await ev(() => window.__test.minigame.continue()); await sleep(1200); } if (!(await dlg()).d) break; } await snap(tag + '_done', 600); };
const ringBack = async (tag) => { await ev(() => window.__test.minigame.close?.()); await sleep(500); await ev(() => window.__test.openInventoryItem('phone')); await sleep(1500); await ev(() => window.__test.minigame.clickText('Lorna Easton')); await sleep(2000); R[tag + '_call'] = await clickAny('^☎|Call$'); await sleep(3500); await snap(tag + '_connected', 900); };
await ev(() => window.__test.minigame.close?.()); await sleep(500);
await snap('start');
if (mode === 'path2') {
  await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })); await sleep(2000);
  await ringBack('cafe');
  await talk('Not here', 'notHere');
  R.afterNotHere = await GV();
  await ev(() => window.__test.minigame.close?.()); await sleep(800); await ev(() => window.__test.minigame.close?.()); await sleep(800);
  R.porchEnter = await ev(() => window.__test.enterRoom('cafe_porch', { timeoutMs: 40000 }));
  if (!R.porchEnter?.ok) { R.porchDoors = await ev(() => JSON.stringify(window.__test.getState().doors ?? Object.keys(window.rooms || {})).slice(0, 600)); R.porchMove = await ev(() => window.__test.moveToNear('cafe_porch', { timeoutMs: 40000 }).catch(e => String(e).slice(0, 150))); R.porchEnter2 = await ev(() => window.__test.enterRoom('cafe_porch', { timeoutMs: 40000 })); }
  await sleep(2500);
  await snap('porch');
  await ringBack('porch');
  await talk('Read out the alarm code', 'porchRead');
  R.afterPorch = await GV();
}
const seed = JSON.parse(seedJson);
for (const [k, v] of Object.entries(seed)) { await ev(([k, v]) => window.stateSync.writeGlobal(k, v), [k, v]); await sleep(300); }
await sleep(1500);
R.gFinal = await GV();
if (Object.keys(seed).length) {
  await ev(() => window.__test.minigame.close?.()); await sleep(500);
  await ev(() => window.__test.enterRoom('training_room', { timeoutMs: 40000 })); await sleep(2000);
  await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
  for (let i = 0; i < 30; i++) {
    const b = (await body()); const bs = await btns();
    R.debrief.push({ i, bs, lorna: /Lorna|alarm code|porch/i.test(b) ? b.slice(b.search(/Lorna|alarm code|porch/i) - 100, b.search(/Lorna|alarm code|porch/i) + 500) : null });
    if (i % 3 === 0) await L.shot('p10_deb_' + i);
    L.save('part10_result.json', R);
    if (bs.some(x => /^Go to the café$/.test(x))) { await clickAny('^Go to the café$'); continue; }
    if (!(await clickAny('^(See where they led|Next choice|Continue|Next|Debrief|Start|Make the choices|Finish|Done|Credits)'))) break;
  }
}
L.save('part10_result.json', R);
console.log(JSON.stringify({ porch: [R.porchEnter, R.porchDoors, R.porchMove, R.porchEnter2], afterNotHere: R.afterNotHere, afterPorch: R.afterPorch, gFinal: R.gFinal, calls: [R.cafe_call, R.porch_call], choose: [R.notHere_choose, R.porchRead_choose], lorna: R.debrief.filter(d => d.lorna).map(d => d.lorna) }).slice(0, 5000));
await L.browser.close();
