// Live proof for CA R5 C4 R2 (ca18): the flip's haul rows on a landed spray. Fresh game only; seeds globals via stateSync.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c4-ca18-haul-proof.mjs <gameId> <port> <outDir>
import { start, seedStage, openKiosk, shot, wg, ev, dismiss } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
const res = {};
async function view(name, sprayed, landed) {
  await dismiss(h);
  await wg(h, 'guess_e18_sprayed', sprayed);
  await wg(h, 'guess_e18_landed', landed);
  await h.t(400);
  await seedStage(h, 'flip', { sent: { kind: 'guess' } });
  await openKiosk(h);
  await h.t(1200);
  res[name] = await ev(h, () => ({ haul: document.querySelector('.aw-flip-haul')?.innerText ?? null, flip: document.querySelector('.aw-flip')?.innerText?.slice(0, 1200) ?? null }));
  await shot(h, out, `ca18_haul_${name}`);
  await dismiss(h);
}
await view('sprayed_and_landed', true, true);
await view('landed_only', false, true);
await view('neither', false, false);
res.errs = h.errs.slice(0, 5);
writeFileSync(`${out}/ca18_haul_result.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
await h.browser.close();
