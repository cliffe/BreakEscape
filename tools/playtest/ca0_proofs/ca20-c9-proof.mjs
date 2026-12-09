// CA R5 C9 live proof, full ca20: brief has no hotel giveaway; the Accept-page (dud) choice shows the reworded log row;
// no 404 (logo) in the network log; the end modal shows "That's this part of Tarrowby's training done." once.
//   node ca20-c9-proof.mjs <gameId> <port> <outDir>      (fresh ca20_remote_and_mobile_working game, no seeds except the debrief stage at the end)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const bad = []; const logoReq = [];
page.on('response', r => { const u = r.url().replace(/^https?:\/\/[^/]+/, ''); if (r.status() >= 400) bad.push({ u, s: r.status() }); if (/logo/i.test(u)) logoReq.push({ u, s: r.status() }); });
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const res = { gid, proof: 'ca20-c9' };
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const press = async (re) => { const ok = await ev((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const openKiosk = async () => { res.interact = await ev(() => window.__test.interact('training_kiosk')); await sleep(1800); };
// 1. brief
await openKiosk();
const brief = await body(); res.briefText = brief.slice(0, 1800); res.briefHasHotel = /hotel/i.test(brief);
res.briefHasBriefCard = !!(await page.$('.epr-brief-card'));
await L.shot('ca20_01_brief');
if (await press('^Start$')) { res.afterStartBtns = await btns(); }
// 2. plant the box, Zainab chat, into the cafe
if (!(await press('Plant the box'))) res.noPlant = await btns();
await sleep(1500);
for (let i = 0; i < 14; i++) {
  const s = await ev(() => window.__test.getState()); const d = s?.dialogue; if (!d) break;
  if (d.awaitingChoice) { await ev(() => window.__test.minigame.choose(/On it/)); await sleep(1500); continue; }
  await ev(() => window.__test.minigame.continue()); await sleep(1200);
}
res.enter = await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })); await sleep(1500);
await ev(() => window.__test.interact('cafe_window_plant', { timeoutMs: 25000 })); await sleep(700);
await ev(() => window.__test.dismissBlockingUi('Hide it')); await sleep(1200);
await ev(() => window.__test.interact('cafe_window_plant', { timeoutMs: 25000 }));
res.consoleOpen = !!(await page.waitForSelector('.rogue-ap-tabs', { timeout: 15000 }).catch(() => null));
await L.shot('ca20_02_console');
const tab = (l) => ev((l) => { const b = [...document.querySelectorAll('.rogue-ap-tab')].find(e => e.offsetParent && e.innerText.trim() === l); if (!b) return false; b.click(); return true; }, l);
res.cloneTab = await tab('Clone'); await sleep(1200);
res.chosen = await ev(() => ({ ssid: document.querySelector('.rogue-ap-ssid-pick.is-chosen .rogue-ap-ssid-pick-name')?.innerText, tpl: document.querySelector('.rogue-ap-template.is-chosen .rogue-ap-template-label')?.innerText }));
await L.shot('ca20_03_clone_accept_page');
// dud choice: keep "Accept page" (default) and Start
res.start = await ev(() => { const b = [...document.querySelectorAll('.rogue-ap-start')].find(e => e.offsetParent); if (!b) return false; b.click(); return true; }); await sleep(800);
res.logTab = await tab('Log');
// wait for Jun to sit and the dud row to land (6 s after seating)
let row = null;
for (let t = 0; t < 120 && !row; t++) { await sleep(1000); row = await ev(() => { const t = document.body.innerText; const m = t.match(/Jun's laptop joined the copy, tapped[^\n]*/); return m ? m[0] : null; }); if (t % 10 === 9) await tab('Log'); }
res.dudRow = row; res.dudGlobals = await ev(() => ({ dud: window.gameState.globalVariables.ca20_trap_dud, caught: window.gameState.globalVariables.ca20_trap_caught, seated: window.gameState.globalVariables.ca20_jun_seated }));
res.dudBodyHasOldLine = /Nothing worth having/i.test(await body());
await L.shot('ca20_04_dud_log');
await ev(() => window.__test.minigame.close?.()); await sleep(800);
// 3. end modal: seed the debrief stage, open the kiosk, Finish, read the end modal
const ep = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
const at = ep.stages.indexOf('debrief');
await ev(([id, st, at]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage: 'debrief' }), [ep.id, ep.stages, at]); await sleep(500);
await openKiosk(); await sleep(900);
res.debriefHeading = await ev(() => document.querySelector('.aw-heading')?.textContent ?? null);
await L.shot('ca20_05_debrief');
res.finish = await press('^\\s*Finish\\s*$'); await sleep(1800);
const modal = async () => ev(() => { const o = document.querySelector('.ending-check-overlay'); return o ? o.innerText : null; });
res.modal = await modal(); await L.shot('ca20_06_end_modal');
const allText = await body(); const F = "That's this part of Tarrowby's training done.";
res.finishedCountBody = allText.split(F).length - 1; res.finishedCountModal = res.modal ? res.modal.split(F).length - 1 : 0;
res.bad = bad; res.logoReq = logoReq; res.has404 = bad.some(b => b.s === 404); res.errs = L.errs.slice(0, 8);
res.pass = { noHotel: res.briefHasHotel === false, dud: !!res.dudRow && !res.dudBodyHasOldLine, no404: !res.has404 && logoReq.every(l => l.s < 400), finishedOnce: res.finishedCountBody === 1 };
L.save('ca20_result.json', res); console.log(JSON.stringify(res, null, 1));
await L.browser.close();
