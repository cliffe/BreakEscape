// t08_wifi_choice: the Wi-Fi choice (beat 4, cafe_wifi) shown alone for the Wi-Fi shots: beats 1 to 3 clicked through with no hold (never in the edit), then on beat 4 the situation text alone
// (the option list, the "Choice 4 of 5" counter, the "What do you do?" legend, the hint and the Next button hidden by CSS), held 10.8 s; then ONLY the unsafe option shown (the safe one is display:none),
// unpicked 3.0 s, picked, held 2.5 s; Next (invisible, opacity 0, still clickable); beat 5 picked either way with no hold; "See where they led" and the montage with the café Wi-Fi card ALONE
// (every other beat card and the headline hidden, "Your call" tags hidden, borders neutral), held 7.3 s. Never presses Continue. Never opens the Defend half.
// Entry state: fresh game, no flags (Skip tutorial and the Mission Brief popup closed in setup()).
//   tools/video/takes/run-take.sh ca20 t08_wifi_choice "" "--hide-hud --zoom-step 1"
// Selectors (dry-run verified 28 Nov): .epr-sbx-root (panel body, 640 wide), .epr-sbx-heading (counter), .epr-sbx-situation, .epr-sbx-options (fieldset) with .epr-sbx-legend, label.epr-sbx-option,
//   button.epr-sbx-confirm, .epr-sbx-hint. Hides are keyed to body classes (be-c4, be-c4-opts) so beats 1-3 and 5 are untouched.
// Marks: c4_text_done, options-hidden (options box + visibility proof), furniture-hidden (boxes of counter, legend, hint, button), panel-box (.minigame-game-container), root-box, text-box (the situation text),
//   c4_option_shown, c4_pick, frame:c4-unpicked, frame:c4-picked, c4_next, c5_pick, reveal, solo:cafe_wifi (visible count), headline-box, beat-box, layout-card-y, frame:led, end.
import { sleep, prepare, openKiosk, pressButton, pressEl, buttons, tabs, hideText } from './_ca20.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }

const PICKS = [/^Stay in the aisle seat/, /^Read the code and the room list out quietly/, /^Thank them and leave it with them/, /^Join the stronger network and sign in with your work account/, /^Leave it till morning/];
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { box: [r.x, r.y, r.width, r.height].map(Math.round), display: cs.display, visibility: cs.visibility, opacity: cs.opacity }; }, sel);

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  await openKiosk(page, bridge, mark);
  mark('kiosk-buttons', { b: await buttons(page) });
  await pressButton(page, /^Start$/); await sleep(900);
  await pressButton(page, /Make the choices|Make the calls|Start the choices|Make the everyday calls/); await sleep(1200);
  await page.mouse.move(1500, 1000);
  // stylesheet in place from the start, inert until body.be-c4 is set (just before beat 3's Next, so beat 4 never renders with its furniture)
  await page.addStyleTag({ content: `
body.be-c4 .epr-sbx-heading, body.be-c4 .epr-sbx-legend { display: none !important; }
body.be-c4 .epr-sbx-options { visibility: hidden !important; }
body.be-c4.be-c4-opts .epr-sbx-options { visibility: visible !important; }
body.be-c4 label.epr-sbx-option.be-safe { display: none !important; }
body.be-c4 .epr-sbx-hint { visibility: hidden !important; }
body.be-c4 button.epr-sbx-confirm { opacity: 0 !important; }
${narrowed ? `body.be-c4 .epr-sbx-root, body .epr-sbx-root { width: 480px !important; max-width: 480px !important; margin-left: auto !important; margin-right: auto !important; }
body .minigame-game-container { max-width: 520px !important; overflow-x: hidden !important; }` : ''}
` });
  mark('c1_shown', { tabs: await tabs(page), b: await buttons(page) });
  for (let i = 0; i < 3; i++) {
    await sleep(900); await pressEl(page, PICKS[i]); mark('c' + (i + 1) + '_pick'); await sleep(600);
    if (i === 2) await page.evaluate(() => { document.body.classList.add('be-c4'); });
    await pressButton(page, /^Next/); await sleep(1100);
  }
  // beat 4: tag the safe option, wait for the full situation text
  await page.evaluate(() => { for (const l of document.querySelectorAll('label.epr-sbx-option')) if (/^\s*Ask the staff/i.test(l.textContent)) l.classList.add('be-safe'); });
  const sit = await page.evaluate(() => { const e = document.querySelector('.epr-sbx-situation'); return e ? e.innerText.replace(/\s+/g, ' ') : null; });
  if (!sit || !/café Wi-Fi list|cafe Wi-Fi list/i.test(sit)) throw new Error('beat 4 situation not showing: ' + sit);
  await page.mouse.move(1500, 1000); await sleep(400);
  mark('c4_text_done', { text: sit });
  // proofs: what is hidden, boxes, the panel's height with them hidden
  const furn = { heading: await box(page, '.epr-sbx-heading'), legend: await box(page, '.epr-sbx-legend'), hint: await box(page, '.epr-sbx-hint'), button: await box(page, 'button.epr-sbx-confirm'), options: await box(page, '.epr-sbx-options') };
  mark('furniture-hidden', furn);
  mark('options-hidden', { options: furn.options, visibleLabels: await page.evaluate(() => [...document.querySelectorAll('label.epr-sbx-option')].filter(e => getComputedStyle(e).display !== 'none' && getComputedStyle(e.closest('.epr-sbx-options')).visibility !== 'hidden').length) });
  mark('panel-box', await box(page, '.minigame-game-container'));
  mark('root-box', await box(page, '.epr-sbx-root'));
  mark('text-box', await box(page, '.epr-sbx-situation'));
  const vis0 = await page.evaluate(() => [...document.querySelectorAll('.minigame-game-container *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0' && e.children.length === 0 && (e.innerText || '').trim()).map(e => e.innerText.trim().slice(0, 60)));
  mark('visible-text-c4', vis0);
  if (vis0.some(t => /Choice 4 of 5|What do you do\?$|Next choice|Choose an option|Ask the staff/i.test(t) && !/^The café/.test(t))) throw new Error('furniture still visible: ' + JSON.stringify(vis0));
  await sleep(10800 - 400); mark('frame:c4-text');
  // the unsafe option only
  await page.evaluate(() => document.body.classList.add('be-c4-opts'));
  await sleep(120);
  mark('c4_option_shown', { opt: await box(page, 'label.epr-sbx-option:not(.be-safe)'), panelAfter: await box(page, '.minigame-game-container'), visibleLabels: await page.evaluate(() => [...document.querySelectorAll('label.epr-sbx-option')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.innerText.trim().slice(0, 40))) });
  await sleep(1400); mark('frame:c4-unpicked'); await sleep(1600 - 120);
  await pressEl(page, PICKS[3]); mark('c4_pick');
  await page.mouse.move(1500, 1000);
  await sleep(1200); mark('frame:c4-picked'); await sleep(1300);
  mark('c4_next'); await pressButton(page, /^Next/);
  await page.evaluate(() => document.body.classList.remove('be-c4', 'be-c4-opts'));
  await sleep(1100);
  await pressEl(page, PICKS[4]); mark('c5_pick'); await sleep(900);
  // montage: live before it renders: tags hidden, borders neutral
  await hideText(page, /^Your call/i);
  await page.evaluate(() => { window.__hideTimers = window.__hideTimers || []; window.__hideTimers.push(setInterval(() => {
    for (const e of document.querySelectorAll('body *')) { const cs = getComputedStyle(e); if (parseFloat(cs.borderLeftWidth) >= 3 && cs.borderLeftStyle !== 'none' && e.closest('.minigame-container, [class*=epr], [class*=reveal]')) { e.style.setProperty('border-left-color', '#1c2f5a', 'important'); e.style.setProperty('background-color', '#ffffff', 'important'); } }
  }, 100)); });
  await pressButton(page, /See where they led|See where they lead/); await sleep(700);
  await page.mouse.move(1500, 1000);
  const info = await page.evaluate(() => {
    const b = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); };
    return { headline: [...document.querySelectorAll('.aw-montage-headline')].map(e => ({ box: b(e), shown: !!e.offsetParent, txt: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 200) })),
      beats: [...document.querySelectorAll('li.aw-montage-beat')].map(e => ({ beat: e.dataset.beat, box: b(e), shown: !!e.offsetParent, txt: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 200) })) };
  });
  mark('reveal', { tabs: await tabs(page), info });
  // which element carries the Wi-Fi text? keep that one, hide the rest
  const carrier = await page.evaluate(() => {
    const re = /stronger network|work email|work password|sign(ed)? in/i;
    for (const e of document.querySelectorAll('.aw-montage-headline')) if (re.test(e.innerText)) return { kind: 'headline' };
    for (const e of document.querySelectorAll('li.aw-montage-beat')) if (re.test(e.innerText) || e.dataset.beat === 'cafe_wifi') return { kind: 'beat', beat: e.dataset.beat };
    return null; });
  mark('carrier', carrier);
  if (!carrier) throw new Error('no element carries the café Wi-Fi card');
  await page.evaluate((c) => {
    for (const e of document.querySelectorAll('.aw-montage-headline')) if (c.kind !== 'headline') e.style.setProperty('display', 'none', 'important');
    for (const e of document.querySelectorAll('li.aw-montage-beat')) if (e.dataset.beat !== 'cafe_wifi') e.style.setProperty('display', 'none', 'important'); // the headline wraps (or overlays) the cafe_wifi li: both stay
  }, carrier);
  await page.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0; });
  await sleep(500);
  const solo = await page.evaluate(() => { const b = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); };
    const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; const shown = [...document.querySelectorAll('.aw-montage-headline')].filter(vis); const lis = [...document.querySelectorAll('li.aw-montage-beat')].filter(vis).map(e => e.dataset.beat);
    return { count: shown.length, visibleBeats: lis, boxes: shown.map(e => ({ cls: e.className, beat: e.dataset.beat || null, box: b(e), txt: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 400) })) }; });
  mark('solo:cafe_wifi', solo); mark('layout-card-y', { y: solo.boxes[0] && solo.boxes[0].box });
  if (solo.count !== 1 || solo.visibleBeats.length > 1 || (solo.visibleBeats[0] && solo.visibleBeats[0] !== 'cafe_wifi')) throw new Error('visible cards: ' + solo.count);
  const proof = await page.evaluate(() => { const vis = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => e.innerText || '').join(' ');
    return { yourCall: /Your call/i.test(vis), tablet: /tablet/i.test(vis), trainCall: /aisle seat|room list|laptop/i.test(vis), exercise: /exercise|break escape/i.test(vis), safe: /Ask the staff|hotspot|warned everyone/i.test(vis) }; });
  mark('hidden-cards-proof', proof);
  if (proof.yourCall || proof.tablet || proof.exercise) throw new Error('forbidden text on the led page: ' + JSON.stringify(proof));
  await sleep(3500); mark('frame:led'); await sleep(3800);
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
