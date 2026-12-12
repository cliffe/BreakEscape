// t04n_pa_inbox.C (R4, narrow redo): Tomas's PA inbox on the Defend panel, mail client capped at 500 px (the R4 panel size, not 760). The list is held,
// then the rows are lit in turn (move only, never a click) over 4.5 s: "About to board: need this paid" and the two voicemail rows are in the first run of rows.
// Marks: list-up, hover-row-1..5 (the edit cuts the 4.5 s around the lit rows), tts-check, end. Entry state as t04_pa_inbox run B (SEED_DEFEND).
//   CA04_RUN=C BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca04_exec_whaling t04n_pa_inbox_c '--set episode_e4_exec_whaling_state={"done":["brief","osint","write","flip"]} --set phish_exec_pa_attempts=1' "--hide-hud --zoom-step 1"
import { sleep, pressButton, waitVisible, addCss, DEFEND_HIDE_CSS, NARROW_CSS, watchTts, checkSprite } from './_ca04.mjs';
import { setup } from './t04_pa_inbox.mjs';
export { setup };
export default async (page, bridge, mark) => {
  mark('run', { RUN: 'C', narrow: true, px: 500 });
  await checkSprite(page, mark);
  const tts = await watchTts(page, mark);
  const T0 = Date.now(); const at = async (s) => { const w = T0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); };
  await at(0.4); await pressButton(page, /Open the inbox/); mark('inbox-open');
  await addCss(page, DEFEND_HIDE_CSS);
  await addCss(page, NARROW_CSS(500));
  await addCss(page, '.mail-compose-btn,.se-overlay-close,#minigame-close,.minigame-close-button{display:none !important;}');
  await at(1.3); await pressButton(page, /^Start$/); mark('start');
  await waitVisible(page, '.mail-row');
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 110)));
  if (rows.length !== 5) throw new Error('expected 5 inbox rows, saw ' + rows.length);
  mark('list-up', { rows }); mark('frame:list');
  await at(2.6);
  for (let i = 0; i < rows.length; i++) {
    const pt = await page.evaluate((k) => { const r = [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent)[k]; if (!r) return null; const q = r.getBoundingClientRect(); return { x: q.x + q.width * 0.55, y: q.y + q.height / 2 }; }, i);
    if (!pt) throw new Error('no row ' + i);
    await page.mouse.move(pt.x, pt.y, { steps: 14 }); mark('hover-row-' + (i + 1));   // move only, never a click
    await sleep(900);
  }
  await at(9.0);
  await tts.stop();
  mark('tts-check', { responses: tts.all.length });
  mark('end');
};
