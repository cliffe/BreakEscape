// t02b_research_narrow: the research browser narrowed to 520 px (injected CSS) so Quayholt's Company news reads at 3x (16:9) and 2x (9:16, 1:1).
// Entry state: fresh game, no flags. setup() (off camera): kiosk, Start, Open the browser, note blk_staff, Signing in, note blk_sso and blk_itdesk, close.
// Body: Open the browser, hold the open browser 1.0 s, click Company news, hold 1.6 s on the loaded news page, click blk_news (highlight, "Noted"),
// hold 3 s. Nothing is hidden: the research page has no scope text. Cuts come from screen changes, not marks.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca05 t02b_research_narrow "" "--hide-hud --zoom-step 1"
// Marks: browser-open, news-open, note-news, hold-end, end; frame:* for the dry run.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, waitVisible, mouseClick, css, checkSprite } from './_ca05.mjs';

// The frame is .osint-browser-game-container (width min(1100px, 96vw), max-height min(92vh, 860px)). 520 px wide gives a news column about 480 px.
export const NARROW = `
.osint-browser-game-container { width: 520px !important; max-width: 520px !important; height: 960px !important; max-height: 960px !important; }
.osint-browser-game-container * { min-width: 0 !important; box-sizing: border-box; }
.ob-page { max-width: 100% !important; }`;

export async function setup(page, bridge) {
  await prepare(page, bridge);
  await sleep(400);
  await openKiosk(page, bridge, () => {}); await sleep(800);
  await pressButton(page, /^Start$/); await sleep(800);
  await pressButton(page, /Open the browser/);
  await waitVisible(page, '.ob-root');
  const note = async (id) => { await mouseClick(page, `.ob-block[data-id="${id}"]`, null, { steps: 6, dwell: 100 }); await waitVisible(page, `.ob-block.is-noted[data-id="${id}"]`); await sleep(200); };
  await note('blk_staff');
  await mouseClick(page, 'a.ob-link', /Signing in/i, { steps: 6, dwell: 100 });
  await waitVisible(page, '.ob-block[data-id="blk_sso"]'); await note('blk_sso'); await note('blk_itdesk');
  await bridge.minigame.close();
  if (!(await waitButton(page, /Open the browser/, 10000))) throw new Error('browser button never reshowed; buttons: ' + JSON.stringify(await buttons(page)));
  await sleep(500);
}

export default async (page, bridge, mark) => {
  await css(page, NARROW);
  await checkSprite(page, mark);
  await sleep(1200);
  await pressButton(page, /Open the browser/);
  await waitVisible(page, '.ob-root'); mark('browser-open'); mark('frame:browser-open'); await sleep(1000);
  await mouseClick(page, 'a.ob-link', /Company news/i, { steps: 14, dwell: 400 });
  await waitVisible(page, '.ob-block[data-id="blk_news"]'); mark('news-open'); mark('frame:news'); await sleep(1600);
  await mouseClick(page, '.ob-block[data-id="blk_news"]', null, { steps: 14, dwell: 450 });
  await waitVisible(page, '.ob-block.is-noted[data-id="blk_news"]'); mark('note-news'); mark('frame:noted'); await sleep(3000);
  mark('hold-end'); mark('end');
};
