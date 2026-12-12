// CA R5 C12 live proof part 6 (ca20): fresh game with trap_done; kiosk to the cafe, laptop Wi-Fi panel hotspot Joined, then Lorna's ring (stops at the ring).
//   node ca20-c12-part6.mjs <gameId> <port> <outDir>   (game at the "Go to the café" step-away)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const clickAny = async (re) => { const ok = await ev((s) => { const rx = new RegExp(s, 'i'); const els = [...document.querySelectorAll('button,[role=button],label,li,div')].filter(e => e.offsetParent && rx.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 160); els.sort((a, b) => a.innerText.length - b.innerText.length); if (!els[0]) return false; els[0].click(); return true; }, re); await sleep(1000); return ok; };
const R = { gid, proof: 'ca20-c12-part6', steps: [] };
const snap = async (n, len = 700) => { R.steps.push({ n, mg: await ev(() => window.__test.getState().activeMinigame?.id || null), room: await ev(() => window.__test.getState().player?.room), btns: await btns(), body: (await body()).slice(0, len) }); await L.shot('p6_' + n); };
const g = (k) => ev((k) => window.gameState.globalVariables[k], k);
const save = () => { L.save('part6_result.json', R); };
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
await L.shot('p6_objectives_accent');
R.enter = (await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })))?.ok; await sleep(2000);
await snap('in_cafe');
// laptop Wi-Fi panel: real path first (walk to the laptop, open the action menu), fallback wifiPanel.open with the laptop's own config
R.near = await ev(() => window.__test.moveToNear('player_laptop', { timeoutMs: 25000 }).then(r => r?.ok ?? r).catch(e => String(e).slice(0, 120)));
R.lap = await ev(() => window.__test.interact('player_laptop', { timeoutMs: 25000 }).then(r => r?.ok ?? r).catch(e => String(e).slice(0, 120)));
await sleep(1200);
R.menu = await ev(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item')].map(e => e.textContent.trim()));
await snap('laptop_menu');
await ev(() => window.__test.chooseInteractionMenu('Wi-Fi').catch(() => {})); await sleep(2000);
R.panelOpen = await ev(() => !!document.querySelector('.wifi-panel-row'));
if (!R.panelOpen) {
  R.fallback = true;
  await ev(() => { const o = window.rooms?.cafe && Object.values(window.rooms.cafe.objects || {}).find(s => s.scenarioData?.id === 'player_laptop'); window.wifiPanel.open(o?.scenarioData?.wifiPanel || { extraRows: [{ id: 'hotspot', ssid: 'Work phone hotspot', signal: 3, setGlobal: 'ca20_hotspot_used' }] }, { objectId: 'player_laptop' }); });
  await sleep(1500);
}
R.rows = await ev(() => [...document.querySelectorAll('.wifi-panel-row')].map(li => ({ t: li.innerText.replace(/\n+/g, ' '), id: li.dataset.extraId || li.dataset.apId, cls: li.className })));
await snap('wifi_rows');
R.hotspotBefore = await g('ca20_hotspot_used');
R.hotspotClick = await ev(() => { const li = document.querySelector('li[data-extra-id]'); if (!li) return null; const t = li.innerText; li.click(); return t; });
await sleep(1200);
R.hotspotAfter = await ev(() => { const li = document.querySelector('li[data-extra-id]'); return li ? { text: li.innerText.replace(/\n+/g, ' '), cls: li.className, joined: li.getAttribute('aria-pressed') ?? li.getAttribute('aria-checked') } : null; });
R.hotspotGlobal = await g('ca20_hotspot_used'); R.wifiPick = await g('ca20_wifi_pick');
await snap('wifi_hotspot_joined');
save();
console.log(JSON.stringify({ near: R.near, lap: R.lap, menu: R.menu, fallback: R.fallback, rows: R.rows, hotspotClick: R.hotspotClick, hotspotAfter: R.hotspotAfter, hotspotGlobal: R.hotspotGlobal, wifiPick: R.wifiPick }));
await L.browser.close();
