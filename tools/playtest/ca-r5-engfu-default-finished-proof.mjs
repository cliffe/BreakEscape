// CA R5 engine follow-up live proof: an episode without strings.finished (ca15 defend) shows the plain default
// "That's the episode done." on the reopened "Episode finished" card (the two-button modal leads with the send-off).
// It seeds episode state, so it only runs on a game you made with new-game.sh.
// Usage: node ca-r5-engfu-default-finished-proof.mjs <gameId> <port> <outDir> --fresh-game
import { start, seedStage, openKiosk, shot, clickText, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!process.argv.includes('--fresh-game')) { console.error('Refusing to run: pass --fresh-game to confirm game ' + gid + ' was created by you with new-game.sh.'); process.exit(2); }
const h = await start(gid, port);
if ((await ev(h, () => window.gameScenario?.social?.awarenessEpisode?.id)) !== 'e15_shadow_it_defend') { console.error('Refusing to run: game ' + gid + ' is not a ca15 shadow_it defend game.'); await h.browser?.close?.(); process.exit(2); }
const result = { gid, steps: {} };
await seedStage(h, 'debrief');
result.hasOwnFinished = await ev(h, () => !!window.gameScenario.social.awarenessEpisode.strings?.finished);
await openKiosk(h);
await h.t(900);
result.steps.finishClicked = await clickText(h, /^\s*Finish\s*$/);
await h.t(2500);
result.steps.modal = await ev(h, () => { const o = document.getElementById('ending-check-overlay'); return o ? { text: o.innerText, buttons: [...o.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null; });
await shot(h, out, 'default_finished_modal');
result.steps.keep = await clickText(h, /Keep looking around/, '.ending-check-overlay button');
await h.t(1200);
await openKiosk(h);
await h.t(1200);
result.steps.panel = await ev(h, () => { const p = document.querySelector('.epr-finished, .epr-panel'); const all = document.body.innerText; return { hasDefault: /That's the episode done\./.test(all), hasOld: /Close this screen to look around/.test(all), snippet: (all.match(/.{0,60}episode done.{0,80}/s) || [''])[0] }; });
await shot(h, out, 'default_finished_reopened_card');
result.pass = !!(result.steps.panel.hasDefault && !result.steps.panel.hasOld) && !result.hasOwnFinished && !!result.steps.modal;
result.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/default_finished_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
await h.browser?.close?.();
process.exit(0);
