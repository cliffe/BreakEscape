// CA R5 engine R2 (m-B2) live proof on a fresh ca01 defend game: X on the debrief, Keep looking around, reopen the kiosk, Finish.
// The end question must open again, and End the episode must end it. Patches: none (stage seeded through saved state, as the other proofs).
// Usage: node ca-r5-proof-route.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, clickText, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';

const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const result = { gid, proof: 'route-x-keep-reopen-finish', steps: {} };
const modal = () => ev(h, () => { const o = document.querySelector('.ending-check-overlay'); return o ? { text: o.innerText.slice(0, 600), buttons: [...o.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null; });
const status = () => ev(h, () => ({ held: window.endingCheck.hasHeld(), heldLabel: window.endingCheck.heldLabel(), ended: window.gameState.globalVariables.__ca_episode_ended === true, kioskOpen: !!window.__test.getState().activeMinigame, finishedCard: document.body.innerText.includes('Episode finished') }));

await seedStage(h, 'debrief');
await openKiosk(h);
await h.t(900);
// 1. the X on the framed kiosk
result.steps.xClicked = await ev(h, () => { const b = [...document.querySelectorAll('.minigame-container button')].find((x) => /^[×✕xX]$/.test((x.textContent || '').trim()) && x.offsetParent !== null); if (b) { b.click(); return true; } return false; });
await h.t(1200);
result.steps.afterX = { modal: await modal(), ...await status() };
await shot(h, out, 'route_1_after_x');
// 2. Keep looking around
result.steps.keepClicked = await clickText(h, /Keep looking around/, '.ending-check-overlay button');
await h.t(500);
result.steps.afterKeep = { modal: await modal(), ...await status() };
await shot(h, out, 'route_2_after_keep');
// 3. reopen the kiosk (still on the debrief), Finish
await openKiosk(h);
await h.t(900);
result.steps.reopened = await ev(h, () => ({ finishVisible: !!document.querySelector('.aw-finish'), heading: document.querySelector('.aw-heading')?.textContent ?? null }));
result.steps.finishClicked = await clickText(h, /^\s*Finish\s*$/);
await h.t(1500);
result.steps.afterFinish = { modal: await modal(), ...await status() };
await shot(h, out, 'route_3_after_finish');
// 4. End the episode
result.steps.endClicked = await clickText(h, /End the episode/, '.ending-check-overlay button');
await h.t(2500);
result.steps.afterEnd = { modal: await modal(), ...await status() };
await shot(h, out, 'route_4_after_end');
const s = result.steps;
result.pass = s.xClicked && s.afterX.modal && s.keepClicked && s.afterKeep.held === true && s.reopened.finishVisible && s.finishClicked
  && s.afterFinish.modal && /episode complete/i.test(s.afterFinish.modal.text) && !s.afterFinish.finishedCard && s.endClicked && s.afterEnd.modal === null && s.afterEnd.ended === true && s.afterEnd.held === false;
result.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/route_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await h.browser.close();
