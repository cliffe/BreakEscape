// ca20 UI R1: the pending-task toast on a phone, raised by the game's own endCaEpisode (ending-check.js), not gameAlert.
// The module instance is the page's own (found from the resource timing entries), so objectivesManager and gameAlert are the real ones.
//   node ca20-ui-r1-toast.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out, { width: 390, height: 844 }); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 300) }));
const R = {};
const ep = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
const at = ep.stages.indexOf('defend');
await ev(([id, st, at]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage: 'defend' }), [ep.id, ep.stages, at]); await sleep(800);
R.url = await ev(() => performance.getEntriesByType('resource').map(e => e.name).find(n => /systems\/ending-check\.js/.test(n)));
R.raised = await ev(async (u) => { const E = await import(u); window.__origAlert = window.gameAlert; const calls = []; const o = window.gameAlert; window.gameAlert = (...a) => { calls.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x))); return o(...a); }; E.endCaEpisode(); window.__calls = calls; return calls; }, R.url);
await sleep(1500);
R.toast = await ev(() => [...document.querySelectorAll('#notification-container .notification')].map(n => { const m = n.querySelector('.notification-message'); const lh = parseFloat(getComputedStyle(m).lineHeight) || 20; const r = n.getBoundingClientRect(); return { cls: n.className, text: m?.innerText, scrollH: m?.scrollHeight, clientH: m?.clientHeight, lines: Math.round(m.scrollHeight / lh), clamped: m.scrollHeight > m.clientHeight + 1, top: r.top, h: r.height, hudCompact: document.body.classList.contains('hud-compact') }; }));
console.log(JSON.stringify(R, null, 1));
await L.shot('phone_pending_toast');
L.save('phone_pending_toast.json', R);
await L.browser.close();
