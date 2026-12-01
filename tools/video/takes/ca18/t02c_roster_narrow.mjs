// t02c_roster_narrow: the build shot (script r2 "Takes"). Same steps as t02b to "Open the guesser" (five pins, browser closed), then the guesser's list is held scrolled so "Who works here" sits at the
// panel's top edge and the top note (banned word) is out of view above it. The build steps (2 fact rows, 5 addresses, 4 words = 11) are pressed from page.evaluate (button.click(), no focus move, no scroll)
// about 280 ms apart, with scrollTop pinned every frame; at every step the take asserts the note is above the visible region. Stops after the words: no passes. GUESSER_HIDE_CSS as t02b, narrow 560 px.
// Entry state: fresh game, no flags.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca18 t02c_roster_narrow "" "--hide-hud --zoom-step 1"
// Marks: kiosk-open, start, browser-open, note-team/pattern/project/strapline/street, browser-closed, guesser-open, pin-set (scroll geometry), step-1..11 (row states), roster-collected, words-collected, scroll-drift, end; frame:*.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, waitVisible, mouseClick, addCss, textShowing, GUESSER_HIDE_CSS, NARROW_CSS, checkSprite } from './_ca18.mjs';

export const setup = async (page, bridge) => {
  await prepare(page, bridge);
  await addCss(page, GUESSER_HIDE_CSS);
  await addCss(page, NARROW_CSS(560));
  await sleep(400);
};
export default async (page, bridge, mark) => {
  const note = async (id, label) => {
    await mouseClick(page, `.ob-block[data-id="${id}"]`, null, { steps: 12, dwell: 450 });
    await waitVisible(page, `.ob-block.is-noted[data-id="${id}"]`); await sleep(500);
    const line = await page.evaluate(() => [...document.querySelectorAll('.ob-live')].map(e => e.innerText.trim()).filter(Boolean).join(' | '));
    mark(label, { line }); await sleep(1000);
  };
  const goto = async (re, blk) => { await mouseClick(page, 'a.ob-link', re, { steps: 12, dwell: 350 }); await waitVisible(page, `.ob-block[data-id="${blk}"]`); await sleep(500); };
  const assertHidden = async (where) => {
    if (await textShowing(page, /harbour|ladder|crimson/i)) throw new Error('passphrase showing at ' + where);
  };

  await checkSprite(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open'); await sleep(1200);
  await pressButton(page, /^Start$/); mark('start'); await sleep(1500);
  await pressButton(page, /Open the browser/);
  await waitVisible(page, '.ob-root'); await waitVisible(page, '.ob-block[data-id="blk_people"]'); mark('browser-open'); await sleep(600);
  await page.mouse.move(40, 40);
  await note('blk_people', 'note-team');
  await goto(/Contact us/, 'blk_contact'); await note('blk_contact', 'note-pattern');
  await goto(/Projects/, 'blk_projects'); await note('blk_projects', 'note-project');
  await goto(/^Home$/, 'blk_home'); await note('blk_home', 'note-strapline');
  await goto(/Visit us/, 'blk_visit'); await note('blk_visit', 'note-street');
  await bridge.minigame.close();
  if (!(await waitButton(page, /Open the guesser/, 10000))) throw new Error('guesser button never showed; buttons: ' + JSON.stringify(await buttons(page)));
  mark('browser-closed'); await sleep(1000);

  await pressButton(page, /Open the guesser/);
  await waitVisible(page, '.epr-gs-root'); mark('guesser-open'); await assertHidden('guesser-open');

  // pin: heading "Who works here" at the root's top edge; the note above it. A per-frame loop holds scrollTop.
  const geo = await page.evaluate(() => {
    const root = document.querySelector('.epr-gs-root');
    const h = [...root.querySelectorAll('.epr-gs-heading')].find(e => /Who works here/i.test(e.innerText));
    if (!h) return { err: 'no heading', heads: [...root.querySelectorAll('.epr-gs-heading')].map(e => e.innerText) };
    const rr = root.getBoundingClientRect(); const hr = h.getBoundingClientRect();
    const target = Math.max(0, Math.round(root.scrollTop + (hr.top - rr.top) - 8));
    root.scrollTop = target;
    window.__pinTarget = target;
    const loop = () => { if (window.__pinStop) return; root.scrollTop = window.__pinTarget; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const n = root.querySelector('.epr-gs-note');
    return { target, scrollHeight: root.scrollHeight, clientHeight: root.clientHeight, rootTop: Math.round(rr.top), rootH: Math.round(rr.height) };
  });
  if (geo.err) throw new Error('pin failed: ' + JSON.stringify(geo));
  mark('pin-set', geo); await sleep(700); mark('frame:pinned');
  const noteAbove = () => page.evaluate(() => {
    const root = document.querySelector('.epr-gs-root'); const rr = root.getBoundingClientRect();
    const n = root.querySelector('.epr-gs-note'); const nr = n.getBoundingClientRect();
    const h = [...root.querySelectorAll('.epr-gs-heading')].find(e => /Who works here/i.test(e.innerText)).getBoundingClientRect();
    return { noteBottom: Math.round(nr.bottom - rr.top), headTop: Math.round(h.top - rr.top), st: Math.round(root.scrollTop), ok: nr.bottom <= rr.top + 1 };
  });
  const st0 = await noteAbove(); mark('note-check-0', st0); if (!st0.ok) throw new Error('top note in view before the steps: ' + JSON.stringify(st0));
  await sleep(1200);                                  // hold on the waiting rows
  mark('hold-start');
  for (let i = 1; i <= 11; i++) {
    await page.evaluate(() => document.querySelector('.epr-gs-step').click());
    mark('step-' + i, await page.evaluate(() => [...document.querySelectorAll('.epr-gs-row')].slice(0, 11).map(e => e.dataset.state).join(',')));
    const c = await noteAbove(); if (!c.ok) throw new Error('top note in view at step ' + i + ': ' + JSON.stringify(c));
    if (i === 2 || i === 7 || i === 11) mark('frame:step_' + i);
    if (i === 7) mark('roster-collected'); if (i === 11) mark('words-collected');
    await sleep(280);
  }
  await assertHidden('words');
  await sleep(1500); mark('frame:end');
  mark('scroll-drift', await noteAbove());
  await page.evaluate(() => { window.__pinStop = true; });
  mark('end');
};
