// Time Chris's (hampshire) coffee/hunger trips on the game clock. Head-start game in open_plan.
//   node tools/playtest/lpp-chris-trip-probe.mjs <gameId> [port] [outFile] [maxClockSec]
import { writeFileSync } from 'node:fs';
import { open, ev } from './m01-ol-lib.mjs';
const [gid, port = '3092', out = 'tmp/lpp-chris-trip.json', maxSec = '420'] = process.argv.slice(2);
const h = await open(gid, port, { skipResume: true });
const rows = []; let last = '';
for (let i = 0; i < 4000; i++) {
  const r = await ev(h, () => { const s = window.__test.needs.state('hampshire'); const n = window.npcNeedsSystem;
    return { clock: Math.round(n.clockMs / 1000), atPost: s?.atPost, mode: s?.mode, job: s?.job ? (s.job.need || s.job.kind || s.job.type) : null, lv: s?.levels ? Object.fromEntries(Object.entries(s.levels).map(([k, v]) => [k, Math.round(v)])) : null }; });
  const key = `${r.mode}|${r.job}|${r.atPost}`;
  if (key !== last) { rows.push(r); console.log(JSON.stringify(r)); last = key; }
  if (r.clock > Number(maxSec)) break;
  await h.t(1000);
}
writeFileSync(out, JSON.stringify(rows, null, 1));
await h.browser.close();
