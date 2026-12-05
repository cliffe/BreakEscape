// t09c_nilesh_tell_it: beat 12. Nilesh's first line after the defend set, whole: "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round." (ink :65), in the
// person-chat view with the game's own subtitle bar. Held at least 8.0 s after line_start; the second line ("And nobody gets told off for asking.") is allowed to start, its start is marked.
// Entry state (as t09b):
//   BE_SPRITE=female_office_worker_v2 run-take.sh ca15_shadow_it t09c_nilesh_tell_it \
//     "--set episode_e15_shadow_it_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"defend\"]} --set episode_e15_shadow_it_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e15_shadow_it_defend_percent=60 --set kit_ca15_host_said=true" \
//     "--hide-hud --zoom-step 1"
// The menu (the reply choices) is hidden by CSS. Throws unless the first voiced line is the ink :65 text word for word.
// M11 measures (mark `bar-box`): the subtitle bar's box (.person-chat-caption-area), the dialogue text's box and per-line boxes (width of the widest line), the Skip button's box, per aspect window
//   9:16 x 958 to 1498, y 60 to 1020 and 1:1 x 698 to 1778 (540 square, cy 540: y 270 to 810 is NOT the bar; see `fits`) with whether the whole text sits inside.
// Marks: start-hold, interact, frame:npc-portrait-up, line-start/line-end per line (voice watcher), line_start, line_end, next_line_start, bar-box, bar-lines, fits, frame:line_end+0.4, frame:line_end+0.55, chat-closed, end, player-sprite.
import { sleep, prepare, interactRetry, waitNpcPortrait, checkSprite, hideCss, watchTts } from './_ca15.mjs';
import { watchVoice, setPlayerName } from '../lib/lib.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }

const LINE = "That's shadow IT for you. If the official way's slow, tell us rather than building your own way round.";
const WIN = { '9:16': { x0: 958, y0: 60, x1: 1498, y1: 1020 }, '1:1': { x0: 698, y0: 0, x1: 1778, y1: 1080 } };

const barInfo = (page) => page.evaluate(() => {
  const r2 = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x0: Math.round(r.left), y0: Math.round(r.top), x1: Math.round(r.right), y1: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
  const bar = document.querySelector('.person-chat-caption-area'), txt = document.querySelector('.person-chat-dialogue-text');
  const skip = [...document.querySelectorAll('button')].find(b => b.offsetParent && /Skip/i.test(b.innerText || ''));
  const lines = []; if (txt) { const w = document.createTreeWalker(txt, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const re = /\S+/g; let m; while ((m = re.exec(n.nodeValue))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const b = r.getBoundingClientRect(); const l = lines.find(L => Math.abs(L.top - b.top) < 6); if (l) { l.words.push(m[0]); l.left = Math.min(l.left, b.left); l.right = Math.max(l.right, b.right); l.bottom = Math.max(l.bottom, b.bottom); } else lines.push({ top: b.top, bottom: b.bottom, left: b.left, right: b.right, words: [m[0]] }); } } }
  const cs = txt && getComputedStyle(txt);
  return { bar: r2(bar), text: r2(txt), skip: r2(skip), fontSize: cs && cs.fontSize, lineHeight: cs && cs.lineHeight, shown: txt ? (txt.innerText || '').replace(/\s+/g, ' ').trim() : null,
    lines: lines.map(L => ({ top: Math.round(L.top), bottom: Math.round(L.bottom), left: Math.round(L.left), right: Math.round(L.right), text: L.words.join(' ') })) };
});

export default async (page, bridge, mark) => {
  await setPlayerName(page, mark);
  watchTts(page, mark);
  const vw = await watchVoice(page, mark);
  await checkSprite(page, mark);
  await hideCss(page, '.person-chat-choices-container, .person-chat-choices { visibility: hidden !important; }');
  mark('start-hold'); await sleep(1500);
  const up = waitNpcPortrait(page, bridge, mark, /Nilesh/i, 30000); up.catch(() => {});
  await interactRetry(bridge, 'nilesh_solanki', mark); mark('interact');
  await up;
  // vw.waitForLine only returns after a line ENDS, so the bar is measured while it plays: poll the voice watcher's start events.
  const first = await (async () => { for (let i = 0; i < 1000; i++) { const evs = await page.evaluate(() => (window.__voiceEvents || []).filter(e => e.type === 'start' && /shadow IT for you|That's the lot|stick/i.test(e.text))).catch(() => []); if (evs.length) return evs[0]; await sleep(30); } return null; })();
  if (!first) throw new Error('no first line voiced; heard: ' + JSON.stringify(vw.lines.map(l => l.text)));
  const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
  if (norm(first.text) !== LINE) throw new Error('first line is not ink :65: ' + first.text);
  mark('line_start', { text: first.text }, first.start);
  await sleep(700);
  const info = await barInfo(page);
  mark('bar-box', { bar: info.bar, text: info.text, skip: info.skip, fontSize: info.fontSize, lineHeight: info.lineHeight, shown: info.shown });
  mark('bar-lines', { lines: info.lines });
  const fit = {};
  for (const [a, w] of Object.entries(WIN)) { const L = info.lines; fit[a] = { textInside: L.length > 0 && L.every(l => l.left >= w.x0 && l.right <= w.x1), widestLine: L.length ? Math.max(...L.map(l => l.right - l.left)) : null, barInside: !!info.bar && info.bar.x0 >= w.x0 && info.bar.x1 <= w.x1, barOverX: info.bar ? { left: w.x0 - info.bar.x0, right: info.bar.x1 - w.x1 } : null, barYInside: !!info.bar && info.bar.y0 >= w.y0 && info.bar.y1 <= w.y1 }; }
  mark('fits', fit);
  mark('frame:line');
  // line_end: the voice watcher's end for the first line
  const end = await (async () => { for (let i = 0; i < 400; i++) { const l = vw.lines.find(x => x.start === first.start); if (l && l.end) return l; await sleep(50); } return null; })();
  if (!end) throw new Error('first line never ended');
  mark('line_end', { durMs: end.durMs }, end.end);
  const tEnd = end.end; const sinceStart = () => (Date.now() - first.start) / 1000;
  const waitTo = async (epochMs) => { const d = epochMs - Date.now(); if (d > 0) await sleep(d); };
  await waitTo(tEnd + 400); mark('frame:line_end+0.4');
  await waitTo(tEnd + 550); mark('frame:line_end+0.55');
  const nb = vw.lines.find(l => /nobody gets told off/i.test(l.text) && l.start > first.start);
  if (nb) mark('next_line_start', null, nb.start);
  const wait = first.start + 8300 - Date.now(); if (wait > 0) await sleep(wait);
  mark('held', { sinceLineStart: +sinceStart().toFixed(2) });
  const nb2 = vw.lines.find(l => /nobody gets told off/i.test(l.text) && l.start > first.start);
  if (nb2 && !nb) mark('next_line_start', null, nb2.start);
  await vw.stop();
  await bridge.minigame.close().catch(() => {}); mark('chat-closed');
  await sleep(500); mark('end');
};
