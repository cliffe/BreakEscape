// t32_sis_config: the SIS Configuration Panel (engineering workshop, sis-config-threshold minigame): open, hold 3 s, close. Nothing is clicked or edited.
// Entry state: tools/video/takes/run-take.sh sis02 t32_sis_config "--start-room engineering_workshop --set briefing_played=true --set helen_briefed=true" "--hide-hud --zoom-step 1"
// Marks: panel-open, rects, text (spoiler read, judged before use), frame:sis_t+N, closed, end.
import { sleep, prepare, sprite, interact, rectOf, frame, HIDE_BUBBLES, MUTE_BARKS, watchSays } from './_sis02.mjs';
export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }
export default async (page, bridge, mark) => {
  await sprite(page, mark);
  await page.evaluate(HIDE_BUBBLES); await page.evaluate(MUTE_BARKS);
  const says = await watchSays(page, mark);
  const r = await interact(bridge, mark, 'sis_config_panel');
  if (!r || !r.ok) throw new Error('sis_config_panel interact failed');
  await sleep(900);
  const st = await bridge.getState(); mark('panel-open', { active: st.activeMinigame || null });
  mark('rects', { box: await rectOf(page, '.console-window') || await rectOf(page, '[class*=sis-config]') || await rectOf(page, '.minigame-container') });
  mark('text', await page.evaluate(() => (document.body.innerText || '').replace(/\n+/g, ' | ').slice(0, 900)));
  const t1 = Date.now();
  for (const t of [0.5, 1.5, 2.8]) { await sleep(Math.max(0, t * 1000 - (Date.now() - t1))); frame(mark, 'sis_t+' + t); await says.drain(); }
  await bridge.minigame.close().catch(() => {}); await sleep(800); mark('closed', { active: (await bridge.getState()).activeMinigame || null });
  mark('end');
};
