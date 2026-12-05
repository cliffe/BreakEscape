// CA R5 C12 live proof part 5 (ca20): laptop Wi-Fi hotspot "Joined"; Lorna call from inside the cafe, defer, ring back, "Not here", then from the porch.
//   node ca20-c12-part5.mjs <gameId> <port> <outDir>   (game with ca20_cafe_open true, call_due already set)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const body = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const btns = () => ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || '').trim().split('\n')[0]).filter(Boolean).slice(0, 20));
const R = { gid, proof: 'ca20-c12-part5', steps: [] };
const GV = () => ev(() => { const g = window.gameState.globalVariables; return { in_cafe: g.ca20_in_cafe, owed: g.ca20_call_owed, ended: g.ca20_call_ended, pick: g.ca20_call_pick, overheard: g.ca20_call_overheard, given: g.ca20_call_code_given, due: g.ca20_call_due, done: g.ca20_cafe_done, wifi: g.ca20_wifi_pick, hotspot: g.ca20_hotspot_used }; });
const snap = async (n, len = 600) => { R.steps.push({ n, mg: await ev(() => window.__test.getState().activeMinigame?.id || null), room: await ev(() => window.__test.getState().player?.room), g: await GV(), btns: await btns(), dlg: await ev(() => window.__test.getState().dialogue?.text || null), body: (await body()).slice(0, len) }); await L.shot('p5_' + n); L.save('part5_result.json', R); };
await ev(() => window.__test.minigame.close?.()); await sleep(500);
await ev(() => window.__test.enterRoom('cafe', { timeoutMs: 40000 })); await sleep(2000);
await snap('cafe');
R.lap = await ev(() => window.__test.interact('player_laptop', { timeoutMs: 25000 })); await sleep(1500);
await snap('laptop');
R.menu = await ev(() => [...document.querySelectorAll('#be-interaction-menu .be-im-item')].map(e => e.textContent.trim()));
await ev(() => window.__test.chooseInteractionMenu('Wi-Fi').catch(() => {})); await sleep(2000);
R.rows = await ev(() => window.__test.wifiPanel.rows());
await snap('wifi_rows');
R.hot = await ev(() => { const li = document.querySelector('li[data-extra-id]'); if (!li) return null; const b = li.innerText; li.click(); return b; });
await sleep(1000);
R.hotAfter = await ev(() => { const li = document.querySelector('li[data-extra-id]'); return li ? { text: li.innerText, cls: li.className } : null; });
await snap('wifi_hotspot_joined');
await ev(() => window.__test.minigame.close?.()); await sleep(1000);
// the phone
R.phone = await ev(() => window.__test.openInventoryItem('phone').catch(e => ({ ok: false, err: String(e) }))); await sleep(1500);
await snap('phone');
R.lorna = await ev(() => window.__test.minigame.clickText('Lorna Easton').catch(e => ({ ok: false, err: String(e) }))); await sleep(2000);
await snap('lorna_dialogue');
console.log(JSON.stringify({ lap: R.lap?.ok, menu: R.menu, rows: R.rows, hot: R.hot, hotAfter: R.hotAfter, phone: R.phone?.ok ?? R.phone, lorna: R.lorna }).slice(0, 2500));
L.save('part5_result.json', R);
await L.browser.close();
