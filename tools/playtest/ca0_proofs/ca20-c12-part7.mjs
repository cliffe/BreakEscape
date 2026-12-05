// CA R5 C12 live proof part 7 (ca20): Lorna's ring in the cafe, answer, dump the call. Usage: node ca20-c12-part7.mjs <gameId> <port> <outDir> [path1|path2|none]
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, mode = 'path1'] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button,.phone-ringer *')].filter(b => b.offsetParent && (b.tagName === 'BUTTON' || /answer|decline/i.test(b.className + b.innerText))).map(b => (b.className + '|' + (b.innerText || '').trim().split('\n')[0]).slice(0, 80)).slice(0, 20));
const R = { gid, mode, steps: [] };
const GV = () => ev(() => { const g = window.gameState.globalVariables; return { in_cafe: g.ca20_in_cafe, outside: g.ca20_outside, owed: g.ca20_call_owed, ended: g.ca20_call_ended, pick: g.ca20_call_pick, overheard: g.ca20_call_overheard, given: g.ca20_call_code_given, due: g.ca20_call_due, done: g.ca20_cafe_done, wifi: g.ca20_wifi_pick, ordered: g.ca20_ordered }; });
const snap = async (n, len = 700) => { R.steps.push({ n, room: await ev(() => window.__test.getState().player?.room), mg: await ev(() => window.__test.getState().activeMinigame?.id || null), g: await GV(), btns: await btns(), dlg: await ev(() => window.__test.getState().dialogue || null), body: (await body()).slice(0, len) }); await L.shot('p7_' + n); L.save('part7_result.json', R); };
await ev(() => window.__test.minigame.close?.()); await sleep(500);
await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })); await sleep(2000);
await snap('cafe');
await ev(() => window.stateSync.writeGlobal('ca20_call_due', true)); await sleep(3500);
await snap('ring');
console.log(JSON.stringify(R.steps.map(s => [s.n, s.room, s.mg, s.g, s.btns])).slice(0, 2500));
await L.browser.close();
