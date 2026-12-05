// Live proof for CA R5 C10 (ca18): attack debrief cites only what the player saw, and its length. Fresh game only.
// Usage: BE_SPRITE=female_office_worker_v2 node tools/playtest/ca-r5-c10-debrief-proof.mjs <gameId> <port> <outDir> <tag> <sprayed:0|1> <landed:0|1> [lornaChoice]
import { start, seedStage, openKiosk, shot, wg, ev } from './ca-r5-l1c-lib.mjs';
import { writeFileSync } from 'node:fs';
const [gid, port, out, tag, sp, ld, lc] = process.argv.slice(2);
const h = await start(gid, port, { width: 1400, height: 1000 });
await wg(h, 'guess_e18_sprayed', sp === '1');
await wg(h, 'guess_e18_landed', ld === '1');
if (lc) await wg(h, 'kit_ca18_reset_choice', lc);
await h.t(400);
await seedStage(h, 'debrief', sp === '1' ? { sent: { kind: 'guess' } } : {});
await openKiosk(h);
await h.t(1500);
await ev(h, () => { const b = [...document.querySelectorAll('button')].find(e => /Straight to the debrief/i.test(e.textContent) && e.offsetParent); if (b) b.click(); });
await h.t(1500);
const info = await ev(h, () => {
  const root = document.querySelector('.epr-debrief, .aw-debrief, [class*="debrief"]') || document.body;
  const sc = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.offsetParent).sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
  const text = root.innerText;
  return { cls: root.className, text, words: text.split(/\s+/).filter(Boolean).length, lines: text.split('\n').filter(l => l.trim()).length,
    scroller: sc ? { cls: sc.className, scrollHeight: sc.scrollHeight, clientHeight: sc.clientHeight, screens: +(sc.scrollHeight / sc.clientHeight).toFixed(2) } : null, vh: innerHeight };
});
writeFileSync(`${out}/ca18_debrief_${tag}.txt`, info.text);
writeFileSync(`${out}/ca18_debrief_${tag}.json`, JSON.stringify({ ...info, text: undefined }, null, 1));
console.log(JSON.stringify({ ...info, text: undefined }));
await shot(h, out, `ca18_debrief_${tag}_0`);
const n = Math.min(6, Math.ceil(info.scroller?.screens || 1));
for (let i = 1; i < n; i++) {
  await ev(h, (a) => { const sc = [...document.querySelectorAll('*')].find(e => e.className === a.cls && e.scrollHeight > e.clientHeight + 20); if (sc) sc.scrollTop += sc.clientHeight - 40; }, info.scroller);
  await h.t(400); await shot(h, out, `ca18_debrief_${tag}_${i}`);
}
console.log('errs', h.errs.slice(0, 3));
await h.browser.close();
