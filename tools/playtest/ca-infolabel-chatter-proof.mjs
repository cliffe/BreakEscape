// Live proof: the HUD caption stays up beside a wall object while office-life staff chat and
// their world speech bubbles come and go (the removed worldSpeechUp hide used to blank it).
// Usage: BE_SPRITE=... node ca-infolabel-chatter-proof.mjs <gameId> <port> <outDir> <objectId> [seconds]
import { open, dismiss, ev } from './m01-ol-lib.mjs';
const [gid, port, out, objId, secs = '60'] = process.argv.slice(2);
const h = await open(gid, port);
await ev(h, () => window.__test.throttleFps?.(20));
await dismiss(h);
const m = await ev(h, (i) => window.__test.moveToNear(i, { timeoutMs: 40000 }), objId);
await h.t(800);
const sample = () => ev(h, () => {
  const e = document.getElementById('hud-info-label');
  const bs = window.npcWorldBubbles?.bubbles ? [...window.npcWorldBubbles.bubbles.values()].filter(b => b?.box?.visible).length : 0;
  return { cap: !!e && e.classList.contains('visible'), text: e ? e.textContent.slice(0, 50) : null, bubbles: bs };
});
let n = 0, capUp = 0, bubbleTicks = 0, both = 0, capDownDuringBubble = 0, shots = 0;
const t0 = Date.now();
while (Date.now() - t0 < Number(secs) * 1000) {
  const s = await sample(); n++;
  if (s.cap) capUp++;
  if (s.bubbles > 0) { bubbleTicks++; if (s.cap) both++; else capDownDuringBubble++; }
  if (s.bubbles > 0 && s.cap && shots < 2 && n > 10) { await h.page.screenshot({ path: `${out}/r1_m02_caption_with_bubble_${++shots}.png` }); }
  await h.t(500);
}
console.log(JSON.stringify({ move: m.ok, samples: n, captionUp: capUp, bubbleSamples: bubbleTicks, captionUpDuringBubble: both, captionDownDuringBubble: capDownDuringBubble, last: await sample() }));
console.log('errs', JSON.stringify(h.errs.slice(0, 5)));
await h.browser.close();
