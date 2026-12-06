// t16_shortcuts: beats 5 to 8 of the ca15 r11 trailer. The everyday choices (card 1 personal email, card 3 visitor's USB stick picked) and the
// "Six months later" consequence of each, one at a time. Entry state: fresh game, no flags. No BE_SPRITE (CA0 ruling 28 Nov).
//   tools/video/takes/run-take.sh ca15_shadow_it t16_shortcuts "" "--hide-hud --zoom-step 1"
// Path: kiosk, Start, Make the choices. "Choice N of 4" hidden from the first card. Card 1: hold 2.8 s, pick send_personal, hold 4.0 s, Next. Card 2: either,
// off window. Card 3: hold 4.5 s, pick plug_visitor, hold 3.5 s, Next. Card 4: either, "See where they led"; the step-away panel (if it comes first) is dismissed
// off camera. The reveal page lists four beats; the take shows card 1's only (hold 7.0 s), then card 3's only (hold 6.0 s). Every item's left border is the neutral
// panel navy on plain white, the per-choice tag and any "Your call" label are hidden. Asserts: card 1 "client files", card 3 "USB stick", reveal 1 contains
// "never known the copy was there" and not "reused password", no \bpack\b, no .aw-montage-tag visible. Records (M18) the rectangle and font size of each picked option
// and the two key sentences, and the height of each consequence page.
// Marks: kiosk-open, c1_shown, c1_pick, c2_pick, c3_shown, c3_pick, c4_pick, reveal_email, reveal_stick, m18-measure (rects), frame:*, end.
import { sleep, prepare, openKiosk, pressButton, pressEl, waitButton, buttons, hideCss, hideText } from './_ca15.mjs';
import { pressSel, hasSel } from '../_stepaway.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }

const rectOf = (page, sel, phrase) => page.evaluate(([sel, phrase]) => {
  const root = document.querySelector(sel); if (!root) return null;
  let r;
  if (phrase) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n, hit = null;
    while ((n = w.nextNode())) { const i = n.textContent.indexOf(phrase); if (i >= 0) { const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + phrase.length); hit = { rg, el: n.parentElement }; break; } }
    if (!hit) return { missing: phrase };
    const b = hit.rg.getBoundingClientRect(); r = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), font: getComputedStyle(hit.el).fontSize };
  } else { const b = root.getBoundingClientRect(); r = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), font: getComputedStyle(root).fontSize }; }
  return r;
}, [sel, phrase]);

const only = (page, id) => page.evaluate((id) => {
  for (const li of document.querySelectorAll('li.aw-montage-beat')) li.style.setProperty('display', li.dataset.beat === id ? '' : 'none', 'important');
  const li = document.querySelector('li.aw-montage-beat[data-beat="' + id + '"]');
  return li ? (li.innerText || '') : null;
}, id);

export default async (page, bridge, mark) => {
  await hideCss(page, '.epr-sbx-heading{visibility:hidden!important} .aw-montage-tag{display:none!important} li.aw-montage-beat{border-left-color:#1c2f5a!important;background:#fff!important} .person-chat-continue-button{display:none!important}');
  await hideText(page, /^Your call/i);
  await openKiosk(page, bridge, mark); mark('kiosk-open'); await sleep(900);
  await pressButton(page, /^Start$/); await sleep(900);
  await pressButton(page, /Make the choices/); await sleep(1200);
  mark('c1_shown'); await sleep(2800);
  const t1 = await page.evaluate(() => document.body.innerText);
  if (!/client files/i.test(t1)) throw new Error('card 1 text lacks "client files"');
  await pressEl(page, /^Send the (pack|client files) to your personal email/); mark('c1_pick');
  const m1 = await rectOf(page, '.epr-sbx-picked .epr-sbx-option-label'); mark('m18-option1', m1); await sleep(4000);
  await pressButton(page, /^Next/); await sleep(1300);
  await pressEl(page, /^Ask IT for an approved team channel/); mark('c2_pick'); await sleep(900);
  await pressButton(page, /^Next/); await sleep(1100);
  mark('c3_shown');
  const t3 = await page.evaluate(() => document.body.innerText);
  if (!/USB stick/i.test(t3)) throw new Error('card 3 text lacks "USB stick"');
  await sleep(4500);
  await pressEl(page, /^Plug the visitor's (USB )?stick into your (work )?laptop/); mark('c3_pick');
  const m3 = await rectOf(page, '.epr-sbx-picked .epr-sbx-option-label'); mark('m18-option3', m3); await sleep(3500);
  await pressButton(page, /^Next/); await sleep(1100);
  await pressEl(page, /^Hold off, and ask IT/); mark('c4_pick'); await sleep(900);
  await pressButton(page, /See where they led/); await sleep(900);
  // the step-away panel may come before the reveal: dismiss it off camera
  for (let i = 0; i < 20; i++) {
    if (await page.evaluate(() => !!document.querySelector('li.aw-montage-beat'))) break;
    const bs = await buttons(page);
    if (await hasSel(page, '.epr-carry-on')) { await pressSel(page, '.epr-carry-on'); mark('stepaway_dismissed'); }
    await sleep(500);
  }
  if (!(await page.evaluate(() => !!document.querySelector('li.aw-montage-beat')))) throw new Error('reveal page never showed; buttons ' + JSON.stringify(await buttons(page)));
  const txt1 = await only(page, 'personal_email'); await sleep(400);
  if (!txt1 || !/never known the copy was there/.test(txt1) || /reused password/i.test(txt1)) throw new Error('card 1 consequence wrong: ' + txt1);
  const all = await page.evaluate(() => document.body.innerText);
  if (/\bpack\b/i.test(all)) throw new Error('the word "pack" shows on the reveal page');
  mark('reveal_email');
  const m6 = await rectOf(page, 'li.aw-montage-beat[data-beat="personal_email"]', 'IT had never known the copy was there');
  const p6 = await rectOf(page, '.aw-montage'); const b6 = await rectOf(page, 'li.aw-montage-beat[data-beat="personal_email"]');
  mark('m18-reveal1', { key: m6, list: p6, item: b6 });
  mark('frame:reveal_email_2'); await sleep(7000);
  const txt3 = await only(page, 'visitor_stick'); await sleep(400);
  if (!txt3 || !/USB stick/i.test(txt3)) throw new Error('card 3 consequence wrong: ' + txt3);
  mark('reveal_stick');
  const m8 = await rectOf(page, 'li.aw-montage-beat[data-beat="visitor_stick"]', 'copied the folders it could reach');
  const b8 = await rectOf(page, 'li.aw-montage-beat[data-beat="visitor_stick"]');
  mark('m18-reveal3', { key: m8, item: b8 });
  const tags = await page.evaluate(() => [...document.querySelectorAll('.aw-montage-tag')].filter(e => e.offsetParent).length);
  if (tags) throw new Error('verdict tag visible: ' + tags);
  mark('frame:reveal_stick_2'); await sleep(6000);
  mark('end');
};
