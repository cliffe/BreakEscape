// t21_choice_decision: a dialogue decision held long enough to explain: Ravi Anand (IT Security) first talk. Choice list held 5 s with a real mouse hover over each option, a REAL click on the third
// choice ("Why not cut the link now?"), then his reply (e1d540, both sentences) played in full, held 1 s, chat closed.
// Entry state: tools/video/takes/run-take.sh sis01 t21_choice_decision "--start-room it_security_office --set briefing_played=true" "--hide-hud --zoom-step 1"
// Marks: chat-open, choices-shown, choices-rect, hover:N, picked, line-start:/line-end:, reply-held, chat-closed, end.
import { sleep, prepare, sprite, interact, rectOf, watchVoice, watchTts, BAR_SEL, PORTRAIT_SEL, markChatRects, skipToChoices } from './_sis01b.mjs';

export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }

export default async (page, bridge, mark) => {
  watchTts(page, mark);
  await sprite(page, mark);
  const vw = await watchVoice(page, mark);
  mark('start-hold'); await sleep(1200);
  await interact(bridge, mark, 'ravi_anand');
  let d = null; for (let i = 0; i < 300 && !d; i++) { d = (await bridge.getState()).dialogue; if (!d) await sleep(100); }
  if (!d) throw new Error('chat never opened');
  mark('chat-open', { speaker: d.speaker });
  await skipToChoices(bridge, mark);
  await sleep(500);
  const rects = await page.evaluate(() => [...document.querySelectorAll('.person-chat-choice, [class*=choice] button, button[class*=choice]')].filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return { text: (e.textContent || '').trim().slice(0, 70), x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
  mark('choices-rect', { rects, bar: await rectOf(page, BAR_SEL) });
  if (rects.length < 3) throw new Error('fewer than 3 choices: ' + rects.length);
  await sleep(1500);
  for (let i = 0; i < rects.length; i++) { await page.mouse.move(rects[i].x, rects[i].y, { steps: 12 }); mark('hover:' + i, { text: rects[i].text }); await sleep(800); }
  const pick = rects.findIndex(r => /Why not cut the link now/i.test(r.text)); if (pick < 0) throw new Error('pick not found');
  await page.mouse.move(rects[pick].x, rects[pick].y, { steps: 12 }); await sleep(900);
  mark('picked', { text: rects[pick].text }); await page.mouse.click(rects[pick].x, rects[pick].y);
  const t0 = Date.now(); let ok = false;
  while (Date.now() - t0 < 25000) { await vw.drain(); if (vw.lines.some(l => /can't sign that alone/i.test(l.text))) { ok = true; break; } await sleep(60); }
  if (!ok) throw new Error('reply line never completed; heard ' + JSON.stringify(vw.lines.map(l => l.text.slice(0, 40))));
  await sleep(1000); mark('reply-held');
  await bridge.minigame.close().catch(() => {}); mark('chat-closed');
  await vw.stop(); await sleep(400); mark('end');
};
