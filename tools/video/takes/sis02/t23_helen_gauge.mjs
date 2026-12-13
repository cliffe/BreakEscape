// t23_helen_gauge: Helen's gauge_decision opening line (conference cut v4, Helen option C): "Fifty-one on the dial. Twenty-eight on my screen. One of them's lying to us. Which would you bet the hall on?"
// Entry state: tools/video/takes/run-take.sh sis02 t23_helen_gauge "--set anomaly_detected=true --set briefing_played=true --set helen_briefed=true" "--hide-hud --zoom-step 1"
// Talk to Helen, pick the hub entry "That dial in the hall. Which do we believe?", let the voiced line play to its end, close the chat before any pick (gauge_verdict stays unset).
// Marks: sprite, choices-before-pick, gauge_start/gauge_end (the voice's own clock), frame:gauge_t+N, bar-rect, chat-closed, end.
import { sleep, watchVoice, prepare, sprite, watchTts, playLine, openChat, markChatRects, pickChoice, awaitChoice } from './_sis02.mjs';

export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }

export default async (page, bridge, mark) => {
  watchTts(page, mark); await sprite(page, mark);
  const vw = await watchVoice(page, mark);
  mark('start-hold'); await sleep(1200);
  await openChat(bridge, mark, 'helen_marsh');
  const d = await awaitChoice(bridge, 30000);
  mark('choices-before-pick', { choices: d && d.choices.map(c => c.text) });
  await pickChoice(bridge, /dial in the hall/i);
  await sleep(150);
  await markChatRects(page, mark, 'bar-rect');
  await playLine(page, mark, vw, /Fifty-one on the dial/i, 'gauge', [0.3, 1.5, 3.0, 5.0, 6.5]);
  await sleep(500);
  await bridge.minigame.close().catch(() => {}); mark('chat-closed');
  await vw.stop(); await sleep(400); mark('end');
};
