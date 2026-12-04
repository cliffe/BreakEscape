// Live proof for CA R5 C4 (ca18): the changed research (osint) text shows in the kiosk. Fresh game only; writes no globals.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c4-ca18-proof.mjs <gameId> <port> <outDir>
import { start, openKiosk, shot, clickText } from './ca-r5-l1c-lib.mjs';
import { ev } from './m01-ol-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await start(gid, port, { width: 1400, height: 1000 });
await openKiosk(h);
await clickText(h, /^Start$/);
await h.t(800);
const r = await ev(h, () => { const all = document.body.innerText; return { hasNew: /A spray needs two of them before it can aim at anyone/.test(all), hasOld: /The lines worth noting are/.test(all), snippet: (all.match(/Open the browser and read.{0,420}/s) || [''])[0] }; });
console.log(JSON.stringify(r));
await shot(h, out, 'ca18_osint_text');
await clickText(h, /Open the browser/);
console.log('errs', h.errs.slice(0, 3));
await h.browser.close();
