// Tarrowby n2: does the ca02 game_loaded lead-in bark replay on reload until the player chooses, and does it stack?
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca02-leadin-reload-proof.mjs <gameId> <port> <outDir>
// Fresh game. Go clicked, bark heard once, no choice made; then 3 reloads: count Chidi lead-in 'say' events per load over 16 s.
import { start, seedStage, openKiosk, shot, clickText, ev, wg } from './ca-r5-l1c-lib.mjs';
import { load } from './m01-ol-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, loads: [] };
const says = () => ev(h, () => (window.npcWorldBubbles?.log || []).filter((e) => e.event === 'say' && /Microsoft's blocked/.test(e.text || '')).length);
const gv = () => ev(h, () => ({ asked: window.gameState.globalVariables.kit_ca02_asked, choice: window.gameState.globalVariables.kit_ca02_cv_choice, done: window.gameState.globalVariables.kit_ca02_done }));
try {
  R.scenario = await ev(h, () => window.gameScenario.social.awarenessEpisode.id);
  await seedStage(h, 'debrief');
  await wg(h, 'episode_e2_cv_lures_defend_percent', 70);
  await wg(h, 'episode_e2_cv_lures_defend_complete', true);
  await ev(h, async () => { await window.objectivesManager.completeTask('land_recruiter_contact'); });
  await h.t(1500);
  await openKiosk(h); await h.t(1000);
  R.go = await clickText(h, /Check the CV on screen/);
  const samples = [];
  for (let i = 0; i < 12; i++) { await h.t(1500); samples.push(await says()); }
  R.first = { samples, gv: await gv() };
  for (let n = 1; n <= 3; n++) {
    await load(h); 
    const s = [];
    for (let i = 0; i < 11; i++) { await h.t(1500); s.push(await says()); }
    R.loads.push({ n, samples: s, gv: await gv() });
    await shot(h, out, `n2_ca02_reload${n}`);
  }
} catch (er) { R.error = String(er).slice(0, 400); }
writeFileSync(`${out}/n2_ca02_reload_trace.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R));
await h.browser?.close?.();
process.exit(0);
