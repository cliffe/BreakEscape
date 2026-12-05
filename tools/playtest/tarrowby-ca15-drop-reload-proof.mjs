// Tarrowby batch live proof, ca15: 'go and finish the drop' route, then a reload at the debrief stage.
// Usage: BE_SPRITE=female_office_worker_v2 node tarrowby-ca15-drop-reload-proof.mjs <gameId> <port> <outDir>
// Checks the objectives pill and the red_team_drop_aim tasks at: defend done, after the step-away (drop finished through the manager), at the debrief, after a reload at the debrief.
import { start, seedStage, openKiosk, shot, clickText, ev, wg } from './ca-r5-c14-proof-lib.mjs';
import { text, buttons } from './ca-r5-c14-proof-lib.mjs';
import { load } from './m01-ol-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const R = { gid, route: 'ca15 go-and-finish-the-drop, reload at debrief' };
const aims = () => ev(h, () => window.objectivesManager.getAllAims().map((a) => ({ id: a.aimId, status: a.status, tasks: (a.tasks || []).map((t) => `${t.taskId}:${t.status}${t.optional ? '(opt)' : ''}`) })));
const pill = () => ev(h, () => ({ count: document.querySelector('.objectives-pill-count')?.textContent ?? null, text: document.querySelector('.objectives-pill-text')?.textContent ?? null }));
const snap = async (k) => { R[k] = { aims: await aims(), pill: await pill() }; await shot(h, out, `m2_ca15_${k}`); };
const barks = () => ev(h, () => (window.npcWorldBubbles?.log || []).slice(-30).map((e) => `${e.npcId}:${e.event}:${(e.text || '').slice(0, 60)}`));
try {
  R.scenarioId = await ev(h, () => window.gameScenario.social.awarenessEpisode.id);
  await snap('01_start');
  const e = await seedStage(h, 'debrief');
  await wg(h, `episode_${e.id}_defend_percent`, 70);
  await wg(h, `episode_${e.id}_defend_complete`, true);
  await h.t(1500);
  await snap('02_after_defend');
  await openKiosk(h); await h.t(1200);
  R.panel = { text: (await text(h)).slice(-400), buttons: await buttons(h) };
  await shot(h, out, 'm2_ca15_03_step_away_panel');
  R.go = await clickText(h, /Check lost property/); await h.t(2500);
  R.room = await ev(h, () => window.__test.getState().player.room);
  await snap('04_after_go');
  // finish the drop through the manager (the player-facing drop is the USB placement in the lost property area)
  await ev(h, async () => { await window.objectivesManager.completeTask('drop_the_stick'); await window.objectivesManager.completeTask('watch_who_finds_it'); });
  await h.t(1200);
  await snap('05_drop_finished');
  await openKiosk(h); await h.t(1500);
  R.reopen = { buttons: await buttons(h) };
  await clickText(h, /Straight to the debrief|Carry on|Back to the debrief/); await h.t(2500);
  await snap('06_debrief');
  R.stateAtDebrief = await ev(h, () => window.gameState?.globalVariables?.[`episode_${window.gameScenario.social.awarenessEpisode.id}_state`]);
  // reload at the debrief stage (do not click Finish)
  await load(h); await h.t(3000);
  await snap('07_after_reload');
  R.barksAfterReload = await barks();
  R.stateAfterReload = await ev(h, () => window.gameState?.globalVariables?.[`episode_${window.gameScenario.social.awarenessEpisode.id}_state`]);
  await openKiosk(h); await h.t(1500);
  R.reloadKioskButtons = await buttons(h);
  R.reloadKioskText = (await text(h)).slice(-300);
  await shot(h, out, 'm2_ca15_08_kiosk_after_reload');
  await snap('09_kiosk_reopen');
  // real X click to close
  const x = h.page.locator('button:visible', { hasText: /^×$/ }).last();
  R.xClick = await x.click({ timeout: 5000 }).then(() => 'ok').catch((er) => String(er).slice(0, 150));
  await h.t(1500);
  const keep = h.page.locator('button:visible', { hasText: /Keep looking around/ });
  if (await keep.count()) await keep.first().click({ timeout: 4000 }).catch(() => {});
  await h.t(1000);
  await snap('10_after_close');
} catch (er) { R.error = String(er).slice(0, 400); }
R.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/m2_ca15_trace.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R).slice(0, 4000));
await h.browser?.close?.();
process.exit(0);
