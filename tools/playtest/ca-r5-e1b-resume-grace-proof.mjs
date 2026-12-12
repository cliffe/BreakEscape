// Live proof for CA R5 E1b: a beat's resumeGraceMs holds the kiosk back so the payoff stays visible.
// Usage: node tools/playtest/ca-r5-e1b-resume-grace-proof.mjs <gameId> <port> <outPrefix> [graceMs]
// Fresh ca15_shadow_it game. The beat's resumeGraceMs is set IN MEMORY only (window.gameScenario), never in the
// scenario file or the game row. Seeds the saved state "Look up picked on red_stick" and the drop globals, restarts the
// watcher from that state (the reload path), then writes ca15_drop_done and samples the screen over time.
import { open, dismiss, ev } from './m01-ol-lib.mjs';
const [gid, port, out, graceArg] = process.argv.slice(2);
const grace = Number(graceArg || 12000);
const h = await open(gid, port);
await ev(h, () => window.__test.throttleFps?.(20));
await dismiss(h);
const wg = (n, v) => ev(h, ([n, v]) => window.stateSync.writeGlobal(n, v), [n, v]);
const info = await ev(h, (grace) => {
  const e = window.gameScenario.social.awarenessEpisode;
  if (grace) e.stepAways.find((b) => b.id === 'red_stick').resumeGraceMs = grace;
  return { id: e.id, stages: e.stages, beat: e.stepAways.find((b) => b.id === 'red_stick') };
}, grace || null);
console.log('episode', JSON.stringify(info));
const stages = info.stages;
const at = stages.indexOf('mistake');
await wg('ca15_drop_given', true);
await wg('ca15_drop_dropped', true);
await wg('ca15_drop_found', true);
await wg('episode_e15_shadow_it_state', { v: 1, done: stages.slice(0, at + 1), stage: stages[at + 1], worldBeatPicked: true, worldBeatPickedVia: 'lookup' });
await h.t(500);
const started = await ev(h, () => window.startStepAwayWatchFromState?.().then((b) => b?.id ?? null));
console.log('watcher restarted for beat', started);
const t0 = Date.now();
await wg('ca15_drop_done', true);
const snap = () => ev(h, () => {
  const fw = window.MinigameFramework;
  const g = window.gameState?.globalVariables || {};
  const inv = (window.inventory?.items || []).map((i) => i?.scenarioData?.id || i?.id).filter(Boolean);
  const hints = [...document.querySelectorAll('[class*="hint"],[class*="toast"],[class*="notification"]')].filter((el) => el.offsetParent !== null && el.textContent.trim()).map((el) => el.textContent.trim().slice(0, 80));
  return { kiosk: fw?.currentMinigame?._sceneType || null, done: g.ca15_drop_done, note: inv.filter((i) => /ca15_session_note/.test(i)), hints: hints.slice(0, 3) };
});
const shotAt = new Set([2, 6, 10, 13, 16]);
const taken = new Set();
let last = '';
for (let i = 0; i < 90; i++) {
  const t = (Date.now() - t0) / 1000;
  const s = await snap();
  const k = JSON.stringify(s);
  if (k !== last) console.log(t.toFixed(1), k);
  last = k;
  for (const sec of shotAt) if (t >= sec && !taken.has(sec)) { taken.add(sec); await h.page.screenshot({ path: `${out}_t${String(sec).padStart(2, '0')}.png` }); console.log(t.toFixed(1), 'shot', sec, 'kiosk=', s.kiosk); }
  if (t > 17) break;
  await h.t(250);
}
console.log('errs', h.errs.slice(0, 3));
await h.browser.close();
