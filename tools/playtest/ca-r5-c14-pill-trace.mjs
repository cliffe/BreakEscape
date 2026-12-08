// CA R5 C14 item 5 trace on a fresh ca15_shadow_it game: aims and objective pill at the lost-property step-away.
// Usage: node ca-r5-c14-pill-trace.mjs <gameId> <port> <outDir> <A|B> --fresh-game
//  A = attacker's-side USB drop skipped (red_team_drop_aim untouched); B = drop done (both its tasks completed via the manager first).
import { start, seedStage, openKiosk, shot, text, buttons, clickText, ev, wg } from './ca-r5-c14-proof-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out, variant] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!process.argv.includes('--fresh-game')) { console.error('pass --fresh-game'); process.exit(2); }
const h = await start(gid, port);
const R = { gid, variant };
const aims = () => ev(h, () => window.objectivesManager.getAllAims().map((a) => ({ id: a.aimId, status: a.status, tasks: (a.tasks || []).map((t) => `${t.taskId}:${t.status}${t.optional ? '(opt)' : ''}`) })));
const pill = () => ev(h, () => { const c = document.querySelector('.objectives-pill-count'); const t = document.querySelector('.objectives-pill-text'); return { count: c?.textContent ?? null, text: t?.textContent ?? null, held: !!window.endingCheck?.hasHeld?.() }; });
if (variant === 'B') {
  await ev(h, async () => { await window.objectivesManager.completeTask('drop_the_stick'); await window.objectivesManager.completeTask('watch_who_finds_it'); });
  await h.t(600);
}
R.before = { aims: await aims(), pill: await pill() };
// Defend finished: write the real completion global (the mappings complete sort_shortcuts and set kit_defend_done).
await seedStage(h, 'debrief');
await wg(h, 'episode_e15_shadow_it_defend_percent', 70);
await wg(h, 'episode_e15_shadow_it_defend_complete', true);
await h.t(1500);
R.afterDefend = { aims: await aims(), pill: await pill() };
await shot(h, out, `i5_${variant}_01_after_defend_before_kiosk`);
await openKiosk(h);
await h.t(1200);
R.stepAwayPanel = { text: (await text(h)).slice(-500), buttons: await buttons(h), aims: await aims(), pill: await pill() };
await shot(h, out, `i5_${variant}_02_step_away_panel`);
const go = await clickText(h, /Check lost property/);
await h.t(2500);
R.afterGo = { go, aims: await aims(), pill: await pill(), room: await ev(h, () => window.__test.getState().player.room) };
await shot(h, out, `i5_${variant}_03_after_step_away_go`);
// Return to the kiosk (the step-away is saved), go to the debrief, and finish: the pill must name the debrief; the ending must still fire.
await openKiosk(h);
await h.t(1500);
R.reopen = { buttons: await buttons(h), pill: await pill() };
await clickText(h, /Straight to the debrief|Carry on|Back to the debrief/);
await h.t(2500);
R.debrief = { aims: await aims(), pill: await pill(), tail: (await text(h)).slice(-300) };
await shot(h, out, `i5_${variant}_04_debrief_pill`);
R.finishClicked = await clickText(h, /^\s*Finish\s*$/);
await h.t(3500);
R.finish = { aims: await aims(), pill: await pill(), overlay: await ev(h, () => { const o = document.getElementById('ending-check-overlay') || document.querySelector('.conclusion-screen, [class*=conclusion]'); return o ? o.innerText.slice(0, 300) : null; }) };
await shot(h, out, `i5_${variant}_05_finish`);
R.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/i5_${variant}_trace.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R));
await h.browser?.close?.();
process.exit(0);
