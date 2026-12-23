// t10b_hax_hook: Agent HaX's opening briefing (dialogue view, portrait, game subtitle bar). Replaces t10 (its hook line was removed).
//   Line 1 plays, then the target plays in full: "ENTROPY has a cell inside Viral Dynamics Media." (first sentence of
//   m01_opening_briefing.ink:20; one clip with the second sentence, 7.13 s, gap 3.34 to 3.66 s for the edit). No choices.
// Entry state: fresh game (the briefing opens itself on load).
// Record: BE_SPRITE=male_hacker_hood_v2 tools/video/takes/run-take.sh m01 t10b_hax_hook "" ""
// Marks: line-start:/line-end: for every voiced line, hax_hook-done.
import { sleep, watchVoice, setPlayerName } from '../lib/lib.mjs';
import { hideToasts } from './_pos.mjs';
const TARGET = /ENTROPY has a cell inside Viral Dynamics Media/i;
export async function setup(page) { await setPlayerName(page); await hideToasts(page); }
export default async (page, bridge, mark) => {
  // the briefing starts on load: if ffmpeg started so late that the target is already playing, its head is lost
  if (await page.evaluate((src) => { const t = window.MinigameFramework?.currentMinigame?.ttsManager; return !!(t && t.playing && new RegExp(src, 'i').test(t.currentText || '')); }, TARGET.source)) throw new Error('target already playing at take start, record again');
  const vw = await watchVoice(page, mark);
  const t0 = Date.now(); let idle = Date.now(), line = null;
  while (!line && Date.now() - t0 < 60000) {
    await vw.drain();
    line = vw.lines.find(l => TARGET.test(l.text)) || null;
    if (line) break;
    // voiced lines advance by themselves; only press on if nothing has played for 5 s
    const playing = await page.evaluate(() => !!window.MinigameFramework?.currentMinigame?.ttsManager?.playing);
    if (playing) idle = Date.now();
    else if (Date.now() - idle > 5000) {
      const d = (await bridge.getState()).dialogue;
      if (d && d.awaitingChoice) throw new Error('reached the choices without the target line');
      if (d && d.canContinue && !TARGET.test(d.text || '')) { mark('continue'); await bridge.minigame.continue_(); }
      idle = Date.now();
    }
    await sleep(100);
  }
  if (!line) throw new Error('target line never played');
  mark('hax_hook-done', { durMs: line.durMs });
  await sleep(900);
  await vw.stop();
};
