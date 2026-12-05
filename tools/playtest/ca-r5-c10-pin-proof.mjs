// Live proof for CA R5 C10 (ca18): pinning a staff email in the research browser gives a useful note, not "Nothing here you can use". Fresh game only.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c10-pin-proof.mjs <gameId> <port> <outDir>
import { start, openKiosk, shot, clickText } from './ca-r5-l1c-lib.mjs';
import { ev } from './m01-ol-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port, { width: 1400, height: 1000 });
await openKiosk(h); await clickText(h, /^Start$/); await h.t(800); await clickText(h, /Open the browser/); await h.t(1500);
const res = [];
for (const who of ['Catherine Merrin', 'Julian Sallow', 'Dani Fenwick']) {
  const ok = await ev(h, (w) => { const b = [...document.querySelectorAll('.ob-block')].find(e => e.textContent.includes(w) && /@merrinsallow/.test(e.textContent) && e.offsetParent); if (b) { b.click(); return true; } return false; }, who);
  await h.t(700);
  const r = await ev(h, (w) => { const b = [...document.querySelectorAll('.ob-block')].find(e => e.textContent.includes(w) && /@merrinsallow/.test(e.textContent)); return { block: b?.innerText, live: document.querySelector('.ob-live')?.textContent, toast: document.querySelector('.ob-note-toast')?.textContent ?? null }; }, who);
  res.push({ who, clicked: ok, ...r });
  await shot(h, out, `ca18_pin_${who.split(' ')[0].toLowerCase()}`);
}
const nothing = await ev(h, () => /Nothing here you can use/i.test(document.body.innerText));
res.push({ nothingTextAnywhere: nothing, errs: h.errs.slice(0, 3) });
writeFileSync(`${out}/ca18_pin_result.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
await h.browser.close();
