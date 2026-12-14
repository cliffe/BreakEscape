// t01h_sarah_hub: Sarah Mitchell's closing hub line for the pair trailer's end shot (de301f, "Please be quick. Every minute without monitoring, I'm guessing.", npc_sarah.ink:390).
// The old end line (498a90, cutscene line 9) is gone. Entry: fresh game, --set briefing_played=true (the start knot then goes to bed4_concern, then the Bed 4 estimate choice, then the hub).
// Path: open Sarah, skip lines (0.45 s dwell) to each choice list, answer the Bed 4 estimate with "Could be soon" (no escalation), then pick "I'll come back when I know more." in the hub; de301f plays; hold to its end, close.
// Marks: chat-open, bar-rect, choices-shown:N, choice:*, end_start/end_end, frame:end_t+N, chat-closed, end. Edit: wide 36 f then 2x UI-free crop (bar and X cropped).
import { sleep, prepare, sprite, interact, rectOf, watchVoice, watchTts, frame } from './_sis01.mjs';
const BAR_SEL = '.person-chat-bar, [class*=dialogue-box], [class*=chat-bar], .person-chat-dialogue';
const PORTRAIT_SEL = '.person-chat-portrait, [class*=portrait] canvas, [class*=portrait] img, [class*=portrait]';
export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }
export default async (page, bridge, mark) => {
  watchTts(page, mark);
  await sprite(page, mark);
  const vw = await watchVoice(page, mark);
  mark('start-hold'); await sleep(1200);
  await interact(bridge, mark, 'sarah_mitchell');
  let d = null; for (let i = 0; i < 300 && !d; i++) { d = (await bridge.getState()).dialogue; if (!d) await sleep(100); }
  if (!d) throw new Error('chat never opened');
  mark('chat-open', { speaker: d.speaker });
  mark('bar-rect', { bar: await rectOf(page, BAR_SEL), portrait: await rectOf(page, PORTRAIT_SEL) });
  const PICKS = [/Could be soon/i, /come back when I know more/i];
  let pi = 0; const t0 = Date.now(); let st = null, fi = 0; const F = [0.3, 1.0, 1.6, 2.4, 3.2, 3.8];
  while (Date.now() - t0 < 120000) {
    if (pi >= PICKS.length) {
      if (!st) { st = await page.evaluate(() => (window.__voiceEvents || []).find(e => e.type === 'start' && /Please be quick/i.test(e.text || '')) || null).catch(() => null); if (st) mark('end_start', { text: st.text.slice(0, 80) }, st.start); }
      if (st) { const el = (Date.now() - st.start) / 1000; while (fi < F.length && el >= F[fi]) { frame(mark, 'end_t+' + F[fi]); fi++; } await vw.drain(); const l = vw.lines.find(x => /Please be quick/i.test(x.text)); if (l) { mark('end_end', { durMs: l.durMs }, l.end); break; } }
      await sleep(30); continue;
    }
    const dd = (await bridge.getState()).dialogue;
    if (dd && dd.awaitingChoice) {
      mark('choices-shown:' + pi, { choices: dd.choices.map(c => c.text) });
      const ch = await bridge.minigame.choose(PICKS[pi]);
      if (!ch || !ch.ok) throw new Error('choose failed ' + JSON.stringify(ch).slice(0, 200));
      mark('choice:' + ch.chose); pi++; continue;
    }
    if (dd && dd.canContinue) { await sleep(450); await bridge.minigame.continue_().catch(() => {}); }
    await sleep(100);
  }
  if (!st) throw new Error('de301f never played');
  await sleep(500);
  await bridge.minigame.close().catch(() => {}); mark('chat-closed');
  await vw.stop(); await sleep(400); mark('end');
};
