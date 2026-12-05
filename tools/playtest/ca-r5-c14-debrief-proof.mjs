// CA R5 C14 live proof (items 1 and 6): debrief panel text on a fresh game. Items: 1 = defend twin panel 1 wording; 6 = full panel 1 length.
// Usage: node ca-r5-c14-debrief-proof.mjs <gameId> <port> <outDir> --fresh-game
import { start, seedStage, openKiosk, shot, text, ev, wg } from './ca-r5-c14-proof-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!process.argv.includes('--fresh-game')) { console.error('pass --fresh-game'); process.exit(2); }
const h = await start(gid, port);
const id = await ev(h, () => window.gameScenario.social.awarenessEpisode.id);
await seedStage(h, 'debrief');
await wg(h, `episode_${id}_defend_percent`, 70);
await wg(h, `episode_${id}_defend_complete`, true);
await h.t(1500);
await openKiosk(h);
await h.t(1500);
const pre = await text(h);
if (/Straight to the debrief/.test(pre)) { await h.page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Straight to the debrief/.test(b.textContent))?.click()); await h.t(2500); }
const panels = await ev(h, () => [...document.querySelectorAll('[class*=concept]')].map((e) => ({ cls: e.className, len: e.innerText.length, t: e.innerText.slice(0, 1200) })));
await shot(h, out, `debrief_${id}`);
const body = await ev(h, () => document.body.innerText);
const R = { gid, id, panels: panels.slice(0, 6), hasOldClaim: /who had posted nothing/.test(body), hasNewClaim: /anyone can write them, so a posted stick is a found stick too/.test(body), errs: h.errs.slice(0, 5) };
writeFileSync(`${out}/debrief_${id}.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R).slice(0, 2500));
await h.browser?.close?.();
process.exit(0);
