// CA R5 C12 live proof part 2 (ca20): trap path with the Sign-in page, then Zainab's trap_reasoning question line.
//   node ca20-c12-part2.mjs <gameId> <port> <outDir>   (fresh ca20 game)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const res = { gid, proof: 'ca20-c12-part2' };
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const press = async (re) => { const ok = await ev((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
await ev(() => window.__test.interact('training_kiosk')); await sleep(1800);
await press('^Start$'); await sleep(800);
await press('Plant the box'); await sleep(1500);
for (let i = 0; i < 14; i++) {
  const s = await ev(() => window.__test.getState()); const d = s?.dialogue; if (!d) break;
  if (d.awaitingChoice) { await ev(() => window.__test.minigame.choose(/On it/)); await sleep(1500); continue; }
  await ev(() => window.__test.minigame.continue()); await sleep(1200);
}
await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })); await sleep(1500);
await ev(() => window.__test.interact('cafe_window_plant', { timeoutMs: 25000 })); await sleep(700);
await ev(() => window.__test.dismissBlockingUi('Hide it')); await sleep(1500);
await ev(() => window.__test.interact('cafe_window_plant', { timeoutMs: 25000 }));
await page.waitForSelector('.rogue-ap-tabs', { timeout: 15000 });
const tab = (l) => ev((l) => { const b = [...document.querySelectorAll('.rogue-ap-tab')].find(e => e.offsetParent && e.innerText.trim() === l); if (!b) return false; b.click(); return true; }, l);
await tab('Clone'); await sleep(1000);
res.signInPick = await press('Sign-in page'); await sleep(600);
await L.shot('p2_01_signin_chosen');
res.start = await ev(() => { const b = [...document.querySelectorAll('.rogue-ap-start')].find(e => e.offsetParent); if (!b) return false; b.click(); return true; }); await sleep(800);
// wait for the trap to be caught, then close the console (the chat waits behind the open minigame)
for (let t = 0; t < 180; t++) { await sleep(1000); if (await ev(() => window.gameState.globalVariables.ca20_trap_caught)) break; }
await L.shot('p2_02a_caught_console_open');
res.chatWhileConsoleOpen = await ev(() => window.__test.getState().dialogue?.text || null);
await ev(() => window.__test.minigame.close?.()); await sleep(800);
let d = null;
for (let t = 0; t < 40 && !d; t++) { await sleep(1000); const s = await ev(() => window.__test.getState()); if (s?.dialogue?.text && /joined your copy/.test(s.dialogue.text)) d = s.dialogue; }
res.globals = await ev(() => { const g = window.gameState.globalVariables; return { caught: g.ca20_trap_caught, dud: g.ca20_trap_dud }; });
res.questionDialogue = d;
await L.shot('p2_02_trap_reasoning_question');
res.bodyDuring = (await body()).slice(0, 600);
if (d?.awaitingChoice) { res.choices = d.choices; await ev(() => window.__test.minigame.choose(/stronger signal/i)); await sleep(1500); }
const lines = [];
for (let i = 0; i < 10; i++) {
  const s = await ev(() => window.__test.getState()); const dd = s?.dialogue; if (!dd) break;
  lines.push(dd.text || null);
  if (dd.awaitingChoice) { await ev(() => window.__test.minigame.choose(/Back to the kiosk/)); await sleep(1500); continue; }
  await ev(() => window.__test.minigame.continue()); await sleep(1200);
}
res.afterLines = lines;
res.trapDone = await ev(() => window.gameState.globalVariables.ca20_trap_done);
await sleep(2500);
res.state = await ev(() => { const s = window.__test.getState(); return { room: s.player?.room, mg: s.activeMinigame?.id || null }; });
res.btns = await btns();
res.bodyAfter = (await body()).slice(0, 700);
await L.shot('p2_03_after_trap');
res.errs = L.errs.slice(0, 8);
L.save('part2_result.json', res); console.log(JSON.stringify(res, null, 1));
await L.browser.close();
