// Reads the A2 debrief after ca-r5-c7b-a2-proof.mjs answered every message. Usage: node ... <gameId> <port> <outDir>
import { start, openKiosk, shot, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port);
await openKiosk(h); await h.t(1500);
const r = await ev(h, () => {
  const d = document.querySelector('.aw-debrief') || document.querySelector('.aw-root') || document.body;
  return { text: d.innerText, cls: d.className, stage: window.gameState.globalVariables.episode_e2_cv_lures_defend_state?.stage };
});
r.hasLabel = r.text.includes("Reporting when you're unsure is always fine. Here, trusting it scored more.");
r.genuineItems = await ev(h, () => [...document.querySelectorAll('.aw-genuine-item')].map((e) => e.textContent));
await ev(h, () => { const d = document.querySelector('.aw-genuine-fold'); if (d) d.open = true; });
r.hasCost = r.genuineItems.some((t) => t.includes("Tendai's application never reaches Colin"));
await ev(h, () => { const el = [...document.querySelectorAll('.aw-genuine-item')].find((e) => /Tendai/.test(e.textContent)); el?.scrollIntoView({ block: 'center' }); });
await h.t(500);
await shot(h, out, 'a2_debrief_tendai');
writeFileSync(`${out}/a2_debrief.json`, JSON.stringify(r, null, 1));
console.log(r.hasLabel, r.hasCost, r.stage); console.log(JSON.stringify(r.genuineItems,null,1));
await h.browser.close();
