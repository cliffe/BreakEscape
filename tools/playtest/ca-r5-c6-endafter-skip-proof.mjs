import { start, seedStage, openKiosk, shot, ev, clickText, wg } from '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-r5-c6/tools/playtest/ca-r5-l1c-lib.mjs';
const [mode, gid, port, out] = process.argv.slice(2);   // mode: skip | visit
const h = await start(gid, port);
await wg(h, 'kit_defend_done', true);
await seedStage(h, 'debrief');
await openKiosk(h);
await h.t(1500);
await shot(h, out, `endafter_${mode}_panel`);
if (mode === 'skip') {
  console.log('carry', await clickText(h, /Straight to the debrief/));
} else {
  // the real desk visit: the step-away mapping sets kit_ca16_out, the visit completes kit_ca16_done
  await ev(h, () => window.eventDispatcher?.emit?.('episode_step_away', {}) );
  await h.t(800);
  await wg(h, 'kit_ca16_out', true);
  await h.t(500);
  await wg(h, 'kit_ca16_done', true);
}
await h.t(3000);
const g = () => ev(h, () => { const v = window.gameState.globalVariables; return { out: v.kit_ca16_out, done: v.kit_ca16_done, visited: v.kit_ca16_desk_visited }; });
console.log('globals', JSON.stringify(await g()));
console.log('finish click', await clickText(h, /^\s*Finish\s*$/));
await h.t(2500);
const m = await ev(h, () => { const o = document.querySelector('.ending-check-overlay'); return o ? { text: o.innerText, buttons: [...o.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null; });
console.log(mode, JSON.stringify(await g()), JSON.stringify(m));
await shot(h, out, `endafter_${mode}`);
await h.browser.close();
