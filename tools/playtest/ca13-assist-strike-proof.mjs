// Live proof: the Brightwell Assist paste task shows each complaint-log line next to its Strike out button.
// Usage: node tools/playtest/ca13-assist-strike-proof.mjs <gameId> <port> <outPng>
import { open, dismiss, ev } from './m01-ol-lib.mjs';
const [gid, port, out] = process.argv.slice(2);
const h = await open(gid, port);
await dismiss(h);
await ev(h, () => {
  const find = (o, d = 0) => { if (!o || typeof o !== 'object' || d > 8) return null; if (o.assistant && o.assistant.paste) return o.assistant;
    for (const v of Object.values(o)) { const r = find(v, d + 1); if (r) return r; } return null; };
  const cfg = find(window.gameScenario);
  window.MinigameFramework.startMinigame('assistant-chat', null, { config: cfg });
});
await h.t(1500);
const rows = await ev(h, () => [...document.querySelectorAll('.ac-paste-line')].map((li) => {
  const t = li.querySelector('.ac-paste-line-text'), b = li.querySelector('.ac-strike-btn');
  const tr = t.getBoundingClientRect(), br = b.getBoundingClientRect(), cs = getComputedStyle(t);
  return { text: t.textContent.slice(0, 40), color: cs.color, w: Math.round(tr.width), h: Math.round(tr.height), tx: Math.round(tr.left), bx: Math.round(br.left),
    bg: getComputedStyle(li).backgroundColor, disp: cs.display, vis: cs.visibility, fs: cs.fontSize };
}));
console.log(JSON.stringify(rows, null, 1));
await ev(h, () => document.querySelector('.ac-paste')?.scrollIntoView());
await h.page.screenshot({ path: out });
console.log('buttons', JSON.stringify(await ev(h, () => [...document.querySelectorAll('.ac-game-container button, .ac-root button')].map((b) => ({ cls: b.className.slice(0, 40), label: (b.textContent || b.getAttribute('aria-label') || '').trim() })))));
console.log('errs', h.errs.slice(0, 3));
await h.browser.close();
