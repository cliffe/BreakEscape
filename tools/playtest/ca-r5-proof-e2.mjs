// CA R5 E2 live proof: a conditional copy entry (strings.flipDefenderLine, montage flip of ca19) chosen by a global.
// The scenario is patched IN MEMORY (window.gameScenario), never in a file or a game row.
// Usage: node ca-r5-proof-e2.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, dismiss, wg, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';

const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const result = { gid, proof: 'E2', views: {} };

result.episode = await ev(h, () => ({ id: window.gameScenario.social.awarenessEpisode.id, stages: window.gameScenario.social.awarenessEpisode.stages, style: window.breakEscapeConfig?.missionTitleStyle }));

await ev(h, () => {
  const ep = window.gameScenario.social.awarenessEpisode;
  ep.strings.flipDefenderLine = [
    { condition: 'globalVars.kit_ca19_asked', text: 'PROOF ASKED LINE: the kit_ca19_asked branch.' },
    { text: 'PROOF DEFAULT LINE: the fallthrough branch.' }
  ];
});

async function view(label, asked) {
  await dismiss(h);
  await wg(h, 'kit_ca19_asked', asked);
  await h.t(400);
  await seedStage(h, 'flip');
  await openKiosk(h);
  await h.t(900);
  const v = await ev(h, () => ({
    heading: document.querySelector('.aw-flip .aw-heading')?.textContent ?? null,
    defenderLine: document.querySelector('.aw-defender-line')?.textContent ?? null,
    kitGlobal: window.gameState.globalVariables.kit_ca19_asked,
    minigameOpen: !!window.__test.getState().activeMinigame
  }));
  await shot(h, out, `e2_flip_${label}`);
  v.flipText = await ev(h, () => document.querySelector('.aw-flip')?.innerText?.slice(0, 600) ?? null);
  result.views[label] = v;
  await dismiss(h);
}

await view('asked_false', false);
await view('asked_true', true);

const d = result.views;
result.pass = d.asked_false.defenderLine?.includes('PROOF DEFAULT LINE') === true
  && d.asked_true.defenderLine?.includes('PROOF ASKED LINE') === true;
result.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/e2_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await h.browser.close();
