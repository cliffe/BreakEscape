// ca20 UI leftovers live proof: the 96% defend round (all three traps reported, one tell missed on the lure),
// the headline on the result screen / debrief / window.episodeEndRecap() / reopened kiosk, the toast, the folded pill.
//   node ca20-ui-proof.mjs <gameId> <port> <outDir> [missTell]    (fresh ca20 game; missTell default urgencyCalibrated)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, miss = 'urgencyCalibrated'] = process.argv.slice(2);
const L = await launch(gid, port, out, { width: 1280, height: 800 }); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const R = { gid, miss, steps: [] };
const txt = () => ev(() => document.body.innerText.replace(/\n+/g, ' | '));
const tstate = () => ev(() => window.MinigameFramework?.currentMinigame?.getTestState?.() ?? null);
const press = async (re) => { const ok = await ev((s) => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && new RegExp(s, 'i').test(b.innerText)); if (!b) return false; b.click(); return true; }, re); await sleep(900); return ok; };
const save = () => L.save('ca20ui_result.json', R);

// long-title pill first: fold the panel with the plant task as the next task, before the kiosk
const ep = await ev(() => { const e = window.gameScenario.social.awarenessEpisode; return { id: e.id, stages: e.stages }; });
const at = ep.stages.indexOf('defend');
await ev(([id, st, at]) => window.stateSync.writeGlobal(`episode_${id}_state`, { v: 1, done: st.slice(0, at), stage: 'defend' }), [ep.id, ep.stages, at]); await sleep(600);
await ev(() => window.objectivesPanel?.setCollapsed?.(true)); await sleep(1200);
await L.shot('pill_folded');
R.pill = await ev(() => { const p = document.querySelector('.objectives-pill-text'); const c = document.getElementById('objectives-panel'); const r = c.getBoundingClientRect(); return { text: p?.textContent, scrollW: p?.scrollWidth, clientW: p?.clientWidth, scrollH: p?.scrollHeight, clientH: p?.clientHeight, panelH: r.height, panelW: r.width, collapsed: c.classList.contains('collapsed'), title: document.querySelector('.objectives-header')?.title }; });
console.log('PILL', JSON.stringify(R.pill));

await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
await press('Open the pages'); await sleep(1500);
await page.click('.tri-start', { timeout: 8000 }).catch(() => {}); await sleep(1500);
const plan = {
  e20_wifi_venue: { v: 'trust', ticks: [] },
  e20_wifi_eviltwin: { v: 'report', ticks: ['lookalike_network'] },
  e20_wifi_page_fake: { v: 'report', ticks: ['wifi_page_credentials', 'lookalike_domain'] },
  e20_wifi_page_genuine: { v: 'trust', ticks: [] },
  e20_lost_device_genuine: { v: 'trust', ticks: [] },
  e20_lost_device_fake: { v: 'report', ticks: ['found_device_lure', 'lookalike_domain', 'urgencyCalibrated', 'linkCredible'].filter(t => !miss.split(',').includes(t)) },
};
const msgs = ((await tstate())?.triage?.messages ?? []);
for (const m of msgs) {
  const p = plan[m.id]; const sub = await ev((x) => window.__test.minigame.clickText(x), m.subject); await sleep(700);
  if (m.id === 'e20_wifi_eviltwin' || m.id === 'e20_wifi_venue') await L.shot('sort_' + m.id);
  const clicked = await page.click(`.tri-verdict[data-verdict="${p.v}"]`, { timeout: 4000 }).then(() => true).catch(() => false); await sleep(800);
  const chips = await ev(() => [...document.querySelectorAll('.tri-chips input')].map(i => i.dataset.chip));
  const ticked = [];
  for (const t of p.ticks) { const ok = await ev((t) => { const i = document.querySelector(`.tri-chips input[data-chip="${t}"]`); if (!i) return false; i.click(); return true; }, t); ticked.push([t, ok]); await sleep(200); }
  if (m.id === 'e20_lost_device_fake') await L.shot('sort_lost_fake_chips');
  for (let i = 0; i < 3 && await page.$('.tri-confirm'); i++) { await page.click('.tri-confirm').catch(() => {}); await sleep(900); }
  R.steps.push({ id: m.id, sub: sub?.ok ?? sub, clicked, chips, ticked, verdict: ((await tstate())?.triage?.messages ?? []).find(x => x.id === m.id)?.verdict });
  if (await page.$('.tri-next')) { await page.click('.tri-next').catch(() => {}); await sleep(600); }
}
console.log(JSON.stringify(R.steps));
await sleep(2500);
await L.shot('result');
R.resultText = (await txt()).slice(0, 1500);
console.log('RESULT', R.resultText);
R.resultHeadline = await ev(() => [...document.querySelectorAll('[class*=headline],[class*=band],.tri-result h2,.tri-result h3')].map(e => e.className + ':' + e.innerText.trim()).slice(0, 8));
console.log('RH', JSON.stringify(R.resultHeadline));
R.toasts1 = await ev(() => [...document.querySelectorAll('#notification-container .notification')].map(n => n.innerText));
save();
// close the sort and look for toasts / the next stage
for (let i = 0; i < 3 && (await ev(() => window.__test.minigame.which?.())); i++) { await press('Done|Close|Continue|Back to the kiosk'); await ev(() => window.__test.minigame.close?.()); await sleep(1200); }
await sleep(2000);
await L.shot('after_close');
R.toasts2 = await ev(() => [...document.querySelectorAll('#notification-container .notification')].map(n => ({ t: n.innerText, w: n.getBoundingClientRect().width, h: n.getBoundingClientRect().height, sh: n.scrollHeight })));
R.recap = await ev(() => { try { return JSON.stringify(window.episodeEndRecap?.()); } catch (e) { return 'ERR ' + e; } });
R.state = await ev(() => Object.fromEntries(Object.entries(window.gameState.globalVariables).filter(([k]) => /e20.*(defend|band)/.test(k))));
console.log('TOASTS', JSON.stringify(R.toasts1), JSON.stringify(R.toasts2)); console.log('RECAP', R.recap); console.log('STATE', JSON.stringify(R.state));
save();
// debrief via the kiosk
await ev(() => window.__test.interact('training_kiosk')); await sleep(2500);
await L.shot('kiosk_reopen');
R.reopenText = (await txt()).slice(0, 2000); console.log('REOPEN', R.reopenText);
for (let i = 0; i < 4; i++) { if (!(await press('^\\s*(Next|Continue|Open the debrief|Debrief)'))) break; }
await L.shot('debrief');
R.debriefText = (await txt()).slice(0, 2500); console.log('DEBRIEF', R.debriefText);
save();
await L.browser.close();
