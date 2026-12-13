// t31_hall_panels: the Battery Rack Status Panels (digital tablet) and the Fire Suppression Control Panel in Battery Hall 1, each opened, held 2.4 s, closed (conference cut, minigame montage).
// Entry state: tools/video/takes/run-take.sh sis02 t31_hall_panels "--start-room battery_hall_1 --set briefing_played=true --set helen_briefed=true" "--hide-hud --zoom-step 1"
// Nothing is pressed inside either panel. Marks: <id>-open, <id>-rects, <id>-text (spoiler read), frame:<id>_t+N, <id>-closed, end.
import { sleep, prepare, sprite, interact, rectOf, frame, HIDE_BUBBLES, MUTE_BARKS, watchSays } from './_sis02.mjs';
export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }
export default async (page, bridge, mark) => {
  await sprite(page, mark);
  await page.evaluate(HIDE_BUBBLES); await page.evaluate(MUTE_BARKS);
  const says = await watchSays(page, mark);
  for (const id of ['rack_status_panel', 'hall1_suppression_panel']) {
    const r = await interact(bridge, mark, id);
    if (!r || !r.ok) throw new Error(id + ' interact failed');
    for (let i = 0; i < 80; i++) { const up = await page.evaluate(() => !!document.querySelector('.game-display-dialog, .game-confirm-dialog, [class*=suppression]')); if (up) break; await sleep(100); }
    mark(id + '-open', { active: (await bridge.getState()).activeMinigame || null }); await sleep(600);
    mark(id + '-rects', { dialog: await rectOf(page, '.game-display-dialog') || await rectOf(page, '.game-confirm-dialog') });
    mark(id + '-text', await page.evaluate(() => (document.querySelector('.game-display-dialog, .game-confirm-dialog') || document.body).innerText.replace(/\n+/g, ' | ').slice(0, 700)));
    const t1 = Date.now();
    for (const t of [0.4, 1.4, 2.4]) { await sleep(Math.max(0, t * 1000 - (Date.now() - t1))); frame(mark, id + '_t+' + t); await says.drain(); }
    await bridge.minigame.close().catch(() => {}); await sleep(900); mark(id + '-closed', { active: (await bridge.getState()).activeMinigame || null });
  }
  mark('end');
};
