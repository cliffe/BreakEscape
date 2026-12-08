// CA R5 C12 live proof part 1 (ca20): plant-hide bark, sticky Start row, cafe accent text, trap_reasoning question.
//   node ca20-c12-part1.mjs <gameId> <port> <outDir>   (fresh ca20 game, no seeds)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const res = { gid, proof: 'ca20-c12-part1' };
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const press = async (re) => { const ok = await ev((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const BARK = "That's it tucked in. Tap the plant again to open its console.";
res.interact = await ev(() => window.__test.interact('training_kiosk')); await sleep(1800);
await L.shot('p1_01_brief');
res.briefText = (await body()).slice(0, 1200);
res.start = await press('^Start$'); await sleep(800);
res.afterStartText = (await body()).slice(0, 800);
res.plant = await press('Plant the box'); await sleep(1500);
// Zainab chat before the cafe
const lines = [];
for (let i = 0; i < 14; i++) {
  const s = await ev(() => window.__test.getState()); const d = s?.dialogue; if (!d) break;
  lines.push(d.text || null);
  if (d.awaitingChoice) { await ev(() => window.__test.minigame.choose(/On it/)); await sleep(1500); continue; }
  await ev(() => window.__test.minigame.continue()); await sleep(1200);
}
res.zainabLines = lines;
res.enter = await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })); await sleep(1500);
await ev(() => window.__test.interact('cafe_window_plant', { timeoutMs: 25000 })); await sleep(700);
await L.shot('p1_02_hide_prompt');
// watch for the bark during/after Hide it
await ev(() => { window.__barkSeen = []; const mo = new MutationObserver(() => { const t = document.body.innerText; if (t.includes("tucked in")) window.__barkSeen.push(Date.now()); }); mo.observe(document.body, { subtree: true, childList: true, characterData: true }); });
await ev(() => window.__test.dismissBlockingUi('Hide it'));
for (let i = 0; i < 12; i++) { await sleep(500); if ((await body()).includes("tucked in")) { await L.shot('p1_03_hide_bark'); break; } }
res.barkInDom = (await body()).includes(BARK);
res.barkObserved = (await ev(() => window.__barkSeen?.length || 0));
res.globalsAfterHide = await ev(() => ({ hidden: window.gameState.globalVariables.ca20_ap_hidden ?? null }));
await sleep(1500);
await ev(() => window.__test.interact('cafe_window_plant', { timeoutMs: 25000 }));
res.consoleOpen = !!(await page.waitForSelector('.rogue-ap-tabs', { timeout: 15000 }).catch(() => null));
await L.shot('p1_04_console');
const tab = (l) => ev((l) => { const b = [...document.querySelectorAll('.rogue-ap-tab')].find(e => e.offsetParent && e.innerText.trim() === l); if (!b) return false; b.click(); return true; }, l);
res.cloneTab = await tab('Clone'); await sleep(1200);
const rect = () => ev(() => { const el = document.querySelector('.rogue-ap-start-row'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { top: r.top, bottom: r.bottom, vh: innerHeight, pos: cs.position, bg: cs.backgroundColor, inView: r.top >= 0 && r.bottom <= innerHeight + 1 }; });
res.startRowRect = await rect();
res.startVisibleNoScroll = await ev(() => { const b = [...document.querySelectorAll('.rogue-ap-start')].find(e => e.offsetParent); if (!b) return null; const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
await L.shot('p1_05_clone_start_row');
// also at a short viewport
await page.setViewportSize({ width: 1280, height: 560 }); await sleep(800);
res.startRowRectShort = await rect();
res.startVisibleShort = await ev(() => { const b = [...document.querySelectorAll('.rogue-ap-start')].find(e => e.offsetParent); if (!b) return null; const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
await L.shot('p1_06_start_row_short_viewport');
await page.setViewportSize({ width: 1280, height: 800 }); await sleep(600);
res.start2 = await ev(() => { const b = [...document.querySelectorAll('.rogue-ap-start')].find(e => e.offsetParent); if (!b) return false; b.click(); return true; }); await sleep(800);
// Take the trap path: sign in via copy is driven by Jun; wait for the log row
res.logTab = await tab('Log');
let row = null;
for (let t = 0; t < 150 && !row; t++) { await sleep(1000); row = await ev(() => { const m = document.body.innerText.match(/Jun's laptop joined[^\n]*/); return m ? m[0] : null; }); if (t % 10 === 9) await tab('Log'); }
res.logRow = row;
res.globals = await ev(() => { const g = window.gameState.globalVariables; return { dud: g.ca20_trap_dud, caught: g.ca20_trap_caught, seated: g.ca20_jun_seated, portal: g.ca20_portal_signin }; });
await L.shot('p1_07_log');
await ev(() => window.__test.minigame.close?.()); await sleep(1000);
res.errs = L.errs.slice(0, 8);
L.save('part1_result.json', res); console.log(JSON.stringify(res, null, 1));
await L.browser.close();
