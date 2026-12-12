// ca20 UI R1 live proof (pill, long pill, phone pending toast)
// derived from ca20-ui-proof.mjs
// : the 96% defend round (all three traps reported, one tell missed on the lure),
// the headline on the result screen / debrief / window.episodeEndRecap() / reopened kiosk, the toast, the folded pill.
//   node ca20-ui-proof.mjs <gameId> <port> <outDir> [missTell]    (fresh ca20 game; missTell default urgencyCalibrated)
import { launch, sleep } from './_pl.mjs';
const [gid, port, out, miss = 'urgencyCalibrated'] = process.argv.slice(2);
const L = await launch(gid, port, out, { width: 1280, height: 800 }); const { page } = L;
const ev = (f, a) => page.evaluate(f, a).catch(e => ({ err: String(e).slice(0, 200) }));
const R = { gid, miss, steps: [] };
const phoneToast = async (name) => { R[name] = await ev(() => [...document.querySelectorAll('#notification-container .notification')].map(n => { const m = n.querySelector('.notification-message'); const lh = parseFloat(getComputedStyle(m).lineHeight) || 20; return { cls: n.className, text: m?.innerText, scrollH: m?.scrollHeight, clientH: m?.clientHeight, lines: Math.round(m.scrollHeight / lh), clamped: m.scrollHeight > m.clientHeight + 1 }; })); console.log(name, JSON.stringify(R[name])); };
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


// long-title pill: a lab-length task title must stop at four lines; the tooltip keeps all of it
const LONG = 'Compare the hand on Nightshade\'s file with the signature on the ledger page, then tell HaX what you see in the chat window, and check the evidence box again for the missing receipt';
await ev(() => window.objectivesPanel?.setCollapsed?.(false)); await sleep(500);
R.longSet = await ev((L) => { const am = window.objectivesManager; for (const a of am.aims) for (const t of a.tasks || []) if (t.status === 'active') { t.title = L; am.notifyListeners?.(); return t.title.length; } return 0; }, LONG); await sleep(500);
await ev(() => window.objectivesPanel?.setCollapsed?.(true)); await sleep(1200);
await L.shot('pill_long_title');
R.longPill = await ev(() => { const p = document.querySelector('.objectives-pill-text'); const lh = parseFloat(getComputedStyle(p).lineHeight); const c = document.getElementById('objectives-panel'); return { text: p?.textContent, lineH: lh, scrollH: p?.scrollHeight, clientH: p?.clientHeight, shownLines: Math.round(p.clientHeight / lh), fullLines: Math.round(p.scrollHeight / lh), panelH: c.getBoundingClientRect().height, title: document.querySelector('.objectives-header')?.title }; });
console.log('LONGPILL', JSON.stringify(R.longPill));
// restore the real title for the rest
save();
await L.browser.close();
