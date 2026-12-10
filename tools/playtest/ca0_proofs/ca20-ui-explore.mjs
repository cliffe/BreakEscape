// ca20 UI leftovers: explore the defend round. node ca20-ui-explore.mjs <gameId> <port> <outDir>
import { launch, sleep } from './_pl.mjs';
const [gid, port, out] = process.argv.slice(2);
const L = await launch(gid, port, out); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const ep = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
console.log(JSON.stringify(ep));
const at = ep.stages.indexOf('defend');
await ev(([id, st, at]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage: 'defend' }), [ep.id, ep.stages, at]); await sleep(500);
await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
await L.shot('d01');
console.log(await ev(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 1500)));
console.log(await ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.className + '::' + b.innerText.trim().slice(0, 40))));

await ev(() => [...document.querySelectorAll('button')].find(b => b.offsetParent && /Open the pages/.test(b.innerText)).click()); await sleep(2000);
await page.click('.tri-start', { timeout: 8000 }).catch(() => {}); await sleep(1500);
const t0 = await ev(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null);
console.log(JSON.stringify(t0?.triage?.messages?.map(m => ({ id: m.id, subject: m.subject, kind: m.kind, trap: m.trap, isPhish: m.isPhish, keys: Object.keys(m) })), null, 0).slice(0, 2500));
await L.shot('d02');
await L.browser.close();
