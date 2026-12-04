// t23_week_later (desk_led, 5.056 s): the "A week later" montage card for Ross's USB stick, alone and whole ("Ross's USB stick", "The stick went home in Ross's box. ...").
// Same run as t22_ross_desk, continued: the stick is dropped in Ross's box, then "I'm done out there" (.epr-carry-on, never on screen: the kiosk reopens and the take presses it before any recording crop),
// then the "A week later" montage. Every other montage card is display:none (picked by data-beat, as t03), "Your call" tags are hidden. Never on screen: task tracker, "I'm done out there", other cards, Continue (hidden by visibility, layout unchanged).
// Entry state as t22:
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t23_week_later \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\"]}" "--hide-hud --zoom-step 1"
// Marks: the t22 marks (prefixed `t22:`), carry_on, reveal, beat-boxes (label and first-sentence boxes in source px), solo:room_stick, frame:solo, end.
// The edit lands on `reveal`; the take runs the world beat first, so trim the head to `reveal` minus 0.2 s.
import { sleep, openKiosk, buttons, pressButton, hideText, tabs } from './_ca16.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';
import t22, { setup as setup22 } from './t22_ross_desk.mjs';

export const setup = setup22;
const FIRST = "The stick went home in Ross's box.";
const KEEP = 'room_stick';

export default async (page, bridge, mark) => {
  await t22(page, bridge, (n, ...a) => mark('t22:' + n, ...a));
  const g = (await bridge.getState()).globals || {};
  if (g.ca16_ross_usb_to !== 'box') throw new Error('stick not in the box: ' + g.ca16_ross_usb_to);
  // finish the world beat off the shot: the kiosk reopens on its "waiting" panel
  await openKiosk(page, bridge, mark);
  if (!(await waitSel(page, '.epr-carry-on', 10000))) throw new Error('no .epr-carry-on; buttons ' + JSON.stringify(await buttons(page)));
  mark('carry_on_panel', { b: await buttons(page) });
  await pressSel(page, '.epr-carry-on'); await sleep(900);
  mark('carry_on', { b: await buttons(page), tabs: await tabs(page) });
  // advance to the montage (the choices/reveal path), hiding verdict tags before it renders
  await hideText(page, /^Your call/i);
  const all = await page.evaluate(() => [...document.querySelectorAll('li.aw-montage-beat')].map(e => e.dataset.beat));
  mark('beats-in-dom', { all });
  await page.addStyleTag({ content: `li.aw-montage-beat:not([data-beat="${KEEP}"]){display:none !important}` });
  for (let i = 0; i < 6 && !(await page.evaluate((k) => !!document.querySelector(`li.aw-montage-beat[data-beat="${k}"]`), KEEP)); i++) {
    const b = await buttons(page); mark('advance', { b });
    const m = b.find(x => /week later|See where|Continue|Next|Start/i.test(x));
    if (!m) break;
    await pressButton(page, new RegExp('^' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))); await sleep(900);
  }
  await sleep(300);
  mark('reveal', { tabs: await tabs(page) });
  // the Continue button sits just under the card and cannot be cropped out at the card's framing; hide it (visibility keeps the layout still)
  const hid = await page.evaluate(() => { let n = 0; for (const b of document.querySelectorAll('button')) if (/^Continue$/i.test((b.innerText || '').trim())) { b.style.setProperty('visibility', 'hidden', 'important'); n++; } return n; });
  mark('continue-hidden', { n: hid });
  const boxes = await page.evaluate(([k, first]) => {
    const li = document.querySelector(`li.aw-montage-beat[data-beat="${k}"]`); if (!li) return { err: 'no card' };
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    const leaf = (re) => [...li.querySelectorAll('*')].filter(e => re.test((e.innerText || '').trim()) && ![...e.children].some(c => re.test((c.innerText || '').trim()))).pop();
    const lab = leaf(/^Ross's USB stick/i); const line = leaf(/^The stick went home/i);
    return { vw: innerWidth, vh: innerHeight, card: box(li), label: lab && { ...box(lab), t: lab.innerText.trim().slice(0, 60) }, line: line && { ...box(line), t: line.innerText.trim().slice(0, 120) }, txt: (li.innerText || '').replace(/\s+/g, ' ').slice(0, 260),
      visibleBeats: [...document.querySelectorAll('li.aw-montage-beat')].filter(e => e.offsetParent).map(e => e.dataset.beat) };
  }, [KEEP, FIRST]);
  mark('beat-boxes', boxes);
  if (boxes.err || boxes.visibleBeats.length !== 1) throw new Error('card not alone: ' + JSON.stringify(boxes).slice(0, 300));
  mark('solo:' + KEEP); await sleep(700); mark('frame:solo'); await sleep(1200);
  const left = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && /^(Your call|I'm done out there)/i.test((e.innerText || '').trim()) && (e.innerText || '').length < 60).length);
  mark('labels-left-visible', { left });
  if (left) throw new Error('forbidden labels visible: ' + left);
  mark('end');
};
