// Tarrowby batch live proof, ca02 Chidi lead-in bark ("Microsoft's blocked it...") after the leadInNoDone change.
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca02-leadin-proof.mjs <gameId> <port> <outDir> <plain|hold|hold-done>
//  plain     = click Go, wait: the bark fires after its 5.5 s delay.
//  hold      = click Go, reopen the kiosk at once (a full-screen minigame holds barks) for 12 s, close with a real X click: the bark plays on release.
//  hold-done = as hold, and kit_ca02_done is written true while the kiosk holds the bark (the episode marked done): the bark must still play.
// Fresh game only. Seeds the saved kiosk stage (debrief) and the real defend-complete globals, as the reload path does.
import { start, seedStage, openKiosk, shot, clickText, ev, wg } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out, mode] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, mode, samples: [] };
const gv = () => ev(h, () => { const v = window.gameState.globalVariables; return { out: v.kit_ca02_out, there: v.kit_ca02_there, asked: v.kit_ca02_asked, choice: v.kit_ca02_cv_choice, done: v.kit_ca02_done, quiet: v.kit_quiet }; });
const bubbles = () => ev(h, () => (window.npcWorldBubbles?.log || []).slice(-12).map((e) => `${e.npcId}:${e.event}:${(e.text || '').slice(0, 70)}`).filter((x) => /chidi/.test(x)));
const held = () => ev(h, () => !!window.MinigameFramework?.currentMinigame);
const sample = async (k) => R.samples.push({ k, gv: await gv(), held: await held(), q: await ev(h, () => window.barkSystem?.deferredBarkQueue?.length), bub: await bubbles() });
await seedStage(h, 'debrief');
await wg(h, 'episode_e2_cv_lures_defend_percent', 70);
await wg(h, 'episode_e2_cv_lures_defend_complete', true);
await ev(h, async () => { await window.objectivesManager.completeTask('land_recruiter_contact'); });
await h.t(1500);
R.scenarioRowOk = await ev(h, () => { const n = JSON.stringify(window.gameState?.scenario || window.gameScenario || {}); return n.includes("Microsoft's blocked it"); });
await openKiosk(h); await h.t(1000);
R.goClicked = await clickText(h, /Check the CV on screen/);
await h.t(600);
await sample('after_go');
if (mode === 'plain') {
  for (let i = 0; i < 10; i++) { await h.t(1500); await sample(`plain_${(i + 1) * 1.5}`); }
  await shot(h, out, 'ca02_leadin_plain_after');
} else {
  await openKiosk(h); await h.t(1000);
  await shot(h, out, `ca02_leadin_${mode}_01_kiosk_held`);
  for (let i = 0; i < 6; i++) { await h.t(2000); await sample(`held_${(i + 1) * 2}`); }
  if (mode === 'hold-done') { await wg(h, 'kit_ca02_done', true); R.seededDone = await gv(); }
  await shot(h, out, `ca02_leadin_${mode}_02_before_close`);
  const x = h.page.locator('button:visible', { hasText: /^×$/ }).last();
  R.xClick = await x.click({ timeout: 5000 }).then(() => 'ok').catch((e) => String(e).slice(0, 200));
  await h.t(1500);
  const keep = h.page.locator('button:visible', { hasText: /Keep looking around/ });
  R.keepLooking = (await keep.count()) ? await keep.first().click({ timeout: 4000 }).then(() => 'clicked').catch((e) => String(e).slice(0, 100)) : 'no episode-complete prompt';
  for (let i = 0; i < 14; i++) { await h.t(1500); await sample(`after_close_${(i + 1) * 1.5}`); }
  await shot(h, out, `ca02_leadin_${mode}_03_after_close`);
}
R.errs = h.errs?.slice(0, 5);
writeFileSync(`${out}/ca02_leadin_${mode}_trace.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R.samples.map((s) => [s.k, s.held, s.q, s.bub.join(' | ')])), R.xClick, R.keepLooking, R.scenarioRowOk);
await h.browser.close(); process.exit(0);
