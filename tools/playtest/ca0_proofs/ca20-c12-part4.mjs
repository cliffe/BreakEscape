// CA R5 C12 live proof part 4 (ca20): into the cafe day, accent, hotspot Joined, Lorna rings (path A: defer, ring back in cafe, "Not here").
//   node ca20-c12-part4.mjs <gameId> <port> <outDir>   (game at the "Go to the café" step-away)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const clickAny = async (re) => { const ok = await ev((s) => { const rx = new RegExp(s, 'i'); const els = [...document.querySelectorAll('button,[role=button],label,li,div')].filter(e => e.offsetParent && rx.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 160); els.sort((a, b) => a.innerText.length - b.innerText.length); if (!els[0]) return false; els[0].click(); return true; }, re); await sleep(1000); return ok; };
const R = { gid, proof: 'ca20-c12-part4', steps: [] };
const snap = async (n, len = 700) => { R.steps.push({ n, mg: await ev(() => window.__test.getState().activeMinigame?.id || null), room: await ev(() => window.__test.getState().player?.room), btns: await btns(), body: (await body()).slice(0, len) }); await L.shot('p4_' + n); };
const g = (k) => ev((k) => window.gameState.globalVariables[k], k);
const save = () => { L.save('part4_result.json', R); };
await ev(() => window.__test.minigame.close?.()); await sleep(500);
await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
await snap('k');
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
await L.shot('p4_objectives_accent');
R.enter = (await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })))?.ok; await sleep(2000);
await snap('in_cafe');
// laptop Wi-Fi panel -> hotspot extra row
R.openLaptop = await ev(() => window.__test.interactInventory('player_laptop').catch(e => ({ ok: false, err: String(e) })));
await sleep(800);
R.menu = await ev(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item')].map(e => e.textContent.trim()));
await ev(() => window.__test.chooseInteractionMenu('Wi-Fi').catch(() => {})); await sleep(2000);
R.rows = await ev(() => window.__test.wifiPanel.rows().catch?.(() => null) ?? window.__test.wifiPanel.rows());
await snap('wifi_rows');
R.hotspotClick = await ev(() => { const li = document.querySelector('.wifi-panel-row[data-extra-id], li[data-extra-id]'); if (!li) return null; const t = li.innerText; li.click(); return t; });
await sleep(1000);
R.hotspotAfter = await ev(() => { const li = document.querySelector('[data-extra-id]'); return li ? { text: li.innerText, cls: li.className } : null; });
await snap('wifi_hotspot_joined');
save();
await ev(() => window.__test.minigame.close?.()); await sleep(800);
// Lorna rings
await ev(() => window.stateSync.writeGlobal('ca20_call_due', true)); await sleep(3000);
await snap('ring', 900);
R.ringBtns = await btns();
save(); console.log(JSON.stringify(R.steps.map(s => [s.n, s.mg, s.room, s.btns])), JSON.stringify({ hotspotAfter: R.hotspotAfter, rows: R.rows }));
await L.browser.close();
