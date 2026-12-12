// t04d_pa_open (wide, 760 px mail client): Tomás's PA inbox on the Defend panel. The five-row list is held about 1.5 s, the cursor moves to the
// 09:41 message from Catherine Merrin (the impersonated boss, "About to board: need this paid before I land") and clicks it (mark click).
// The message is open when the subject and body are both showing (mark message-shown: sender, subject, first body line in the data); it is then held 5 s
// so the sender line and body are readable. No reply and no verdict button is hovered or pressed. If the click does not open the message (a choice or
// dialogue fires instead), the take throws with the visible state, and the take is not used.
// Entry state as t04_pa_inbox (SEED_DEFEND):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca04_exec_whaling t04d_pa_open '--set episode_e4_exec_whaling_state={"done":["brief","osint","write","flip"]} --set phish_exec_pa_attempts=1' "--hide-hud --zoom-step 1"
// setup() is t04_pa_inbox's setup (kiosk on the Defend panel, pointer parked). Marks: inbox-open, start, list-up, frame:list, click, message-shown, tts-check, end.
// runOpen() is shared with t04e_pa_open_narrow (the same shot at 500 px).
import { sleep, pressButton, waitVisible, addCss, buttons, DEFEND_HIDE_CSS, NARROW_CSS, watchTts, checkSprite } from './_ca04.mjs';
import { setup } from './t04_pa_inbox.mjs';
export { setup };

const HIDE_COMPOSE = '.mail-compose-btn,.se-overlay-close,#minigame-close,.minigame-close-button{display:none !important;}';

export async function runOpen(page, bridge, mark, { narrow = false, px = 500 } = {}) {
  mark('run', { narrow, px: narrow ? px : null, target: '09:41 Catherine Merrin' });
  await checkSprite(page, mark);
  const tts = await watchTts(page, mark);
  const T0 = Date.now(); const at = async (s) => { const w = T0 + s * 1000 - Date.now(); if (w > 0) await sleep(w); };
  await at(0.4); await pressButton(page, /Open the inbox/); mark('inbox-open');
  await addCss(page, DEFEND_HIDE_CSS);
  if (narrow) { await addCss(page, NARROW_CSS(px)); await addCss(page, HIDE_COMPOSE); }
  await at(1.3); await pressButton(page, /^Start$/); mark('start');
  await waitVisible(page, '.mail-row');
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 110)));
  if (rows.length !== 5) throw new Error('expected 5 inbox rows, saw ' + rows.length + ': ' + JSON.stringify(rows));
  const idx = rows.findIndex(r => /Catherine Merrin/.test(r) && /09:41/.test(r));
  if (idx < 0) throw new Error('no 09:41 row from Catherine Merrin: ' + JSON.stringify(rows));
  mark('list-up', { rows, target: idx + 1 }); mark('frame:list');
  await sleep(1500);   // hold the list about 1.5 s, no cursor on it
  const pt = await page.evaluate((k) => {
    const r = [...document.querySelectorAll('.mail-row')].filter(e => e.offsetParent)[k];
    if (!r) return null; const q = r.getBoundingClientRect(); return { x: q.x + q.width * 0.55, y: q.y + q.height / 2 };
  }, idx);
  if (!pt) throw new Error('no row ' + idx);
  await page.mouse.move(pt.x, pt.y, { steps: 18 });
  await page.mouse.click(pt.x, pt.y);
  mark('click', { row: rows[idx] });
  const opened = await page.waitForFunction(() => {
    const vis = (e) => e && e.offsetParent;
    const s = [...document.querySelectorAll('.mail-subject')].find(vis);
    const b = [...document.querySelectorAll('.mail-body')].find(vis);
    return !!(s && b && /About to board/.test(s.textContent) && b.textContent.trim().length > 40);
  }, null, { timeout: 5000, polling: 100 }).then(() => true, () => false);
  if (!opened) {
    const state = await page.evaluate(() => ({
      subjects: [...document.querySelectorAll('.mail-subject')].map(e => e.textContent),
      placeholder: [...document.querySelectorAll('.mail-placeholder')].map(e => e.textContent),
      text: (document.querySelector('.mail-client') || document.body).innerText.slice(0, 300),
    }));
    throw new Error('the click did not open the 09:41 message (stop and report): ' + JSON.stringify({ state, buttons: await buttons(page) }));
  }
  const shown = await page.evaluate(() => {
    const q = (s) => [...document.querySelectorAll(s)].find(e => e.offsetParent);
    return {
      from: ((q('.mail-from-name') || {}).textContent || '').trim(),
      subject: ((q('.mail-subject') || {}).textContent || '').trim(),
      bodyStart: ((q('.mail-body') || {}).textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    };
  });
  if (!/Catherine Merrin/.test(shown.from)) throw new Error('opened message is not from Catherine Merrin: ' + JSON.stringify(shown));
  mark('message-shown', shown);
  await sleep(5000);   // hold the opened message; cursor stays on the list row, no verdict hovered
  await tts.stop();
  mark('tts-check', { responses: tts.all.length });
  mark('end');
}

export default (page, bridge, mark) => runOpen(page, bridge, mark, { narrow: false });
