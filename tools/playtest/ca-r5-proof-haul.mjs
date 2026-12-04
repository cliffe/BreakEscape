// CA R5 haul live proof: episode.flipHaul rows in the ca19 montage flip, one row conditioned on a global.
// Patched IN MEMORY (window.gameScenario) only. Usage: node ca-r5-proof-haul.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, dismiss, wg, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';

const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const result = { gid, proof: 'haul', views: {} };

result.episode = await ev(h, () => ({ id: window.gameScenario.social.awarenessEpisode.id, flip: window.gameScenario.social.awarenessEpisode.flip }));

await ev(h, () => {
  const ep = window.gameScenario.social.awarenessEpisode;
  ep.flipHaul = [
    { label: 'PROOF ROW always', value: 'Shown on every run.' },
    { label: 'PROOF ROW conditional', value: 'Shown only when kit_ca19_asked is true.', condition: 'globalVars.kit_ca19_asked' }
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
    flipHeading: document.querySelector('.aw-flip .aw-heading')?.textContent ?? null,
    hasHaulAlways: document.body.innerText.includes('PROOF ROW always'),
    hasHaulConditional: document.body.innerText.includes('PROOF ROW conditional'),
    defenderLine: document.querySelector('.aw-defender-line')?.textContent ?? null,
    minigameOpen: !!window.__test.getState().activeMinigame
  }));
  v.flipText = await ev(h, () => document.querySelector('.aw-flip')?.innerText?.slice(0, 900) ?? null);
  await shot(h, out, `haul_montage_${label}`);
  result.views[label] = v;
  await dismiss(h);
}

await view('asked_false', false);
await view('asked_true', true);

const d = result.views;
result.pass = d.asked_false.hasHaulAlways === true && d.asked_false.hasHaulConditional === false
  && d.asked_true.hasHaulAlways === true && d.asked_true.hasHaulConditional === true;
result.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/haul_result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await h.browser.close();
