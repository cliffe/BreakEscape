// t03_choices_reveal: the four everyday calls. Beat 1 (restart prompt) and beat 4 (save location) are picked on the UNSAFE option and filmed at the pick (highlighted, no marks); beats 2 and 3
// are clicked through off camera on the SAFE options so no "Enable content" or "Allow" click is on screen (the inbox's tell words). Then the montage tab "Later that afternoon": "Your call" tags hidden,
// borders neutral, the enable_content and security_alert cards display:none, the restart card trimmed to its first sentence ("... the ones it locked.") in the page DOM, the save card left whole
// (both sentences). Ends on the montage page; Continue is not pressed (the flip is t04, seeded).
// Entry state: fresh game, no flags.
//   tools/video/takes/run-take.sh ca19_malware_and_updates t03_choices_reveal "" "--hide-hud --zoom-step 1"
// Picks: beat 1 "Remind me tomorrow" (unsafe), beat 2 "Leave it, and report it", beat 3 "Leave protection on and tell the service desk what it found", beat 4 "Leave it on the desktop" (unsafe).
// Marks: c1_shown, c1_pick, c4_shown, c4_pick, reveal, beat-boxes, trim-log, card1-hidden (v3: after the card-1 shot the attacker section and card 1 are hidden so the save card stands alone), labels-left-visible, hidden-cards-proof, end, plus frame:*.
import { sleep, prepare, openKiosk, pressButton, pressEl, buttons, hideText, narrow, tabs, sprite } from './_ca19.mjs';

// Reveal mode: a pick is locked with Check (the mark chip and reason show), then Next. `check` presses Check and marks it.
async function check(page, mark, tag) { await pressButton(page, /^Check$/); await sleep(900); mark(tag + '_checked', { chip: await page.evaluate(() => (document.querySelector('.epr-sbx-chip') || {}).textContent || null) }); await sleep(1200); }
// An off-camera safe pick: select, Check, Next.
async function pass(page, re) { await pressEl(page, re); await sleep(600); await pressButton(page, /^Check$/); await sleep(700); await pressButton(page, /^Next|^See where they led/); await sleep(1000); }

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }

const RESTART_1 = 'Friday morning came before your restart did.';

export async function run(page, bridge, mark, { narrowed = false } = {}) {
  await sprite(page, mark);
  await openKiosk(page, bridge, mark);
  mark('kiosk-buttons', { b: await buttons(page) });
  await pressButton(page, /^Start$/); await sleep(900);
  mark('kiosk-buttons2', { b: await buttons(page) });
  await pressButton(page, /Make the choices|Make the calls|Start the choices/); await sleep(1200);
  if (narrowed) await narrow(page, '.epr-kiosk-bezel', 560);
  mark('c1_shown', { tabs: await tabs(page) }); await sleep(700); mark('frame:c1-unpicked'); await sleep(800);
  await pressEl(page, /^Remind me tomorrow/); mark('c1_pick'); await sleep(1500); mark('frame:c1-picked'); await sleep(300);
  await check(page, mark, 'c1'); await pressButton(page, /^Next/); await sleep(1100);
  await pass(page, /^Close the banner and check/);
  await pass(page, /^Close it without enabling/);
  await pass(page, /^Leave it blocked and tell the service desk/);
  mark('c4_shown'); await sleep(700); mark('frame:c4-unpicked'); await sleep(800);
  await pressEl(page, /^Leave it on the desktop/); mark('c4_pick'); await sleep(1500); mark('frame:c4-picked'); await sleep(300); await check(page, mark, 'c5');
  // live before the montage renders: tags hidden, borders and backgrounds neutral, the enable_content and security_alert cards display:none
  await hideText(page, /^Your call/i);
  await page.evaluate(() => { window.__hideTimers = window.__hideTimers || []; window.__hideTimers.push(setInterval(() => {
    for (const e of document.querySelectorAll('body *')) { const cs = getComputedStyle(e); if (parseFloat(cs.borderLeftWidth) >= 3 && cs.borderLeftStyle !== 'none' && e.closest('.minigame-container, [class*=epr], [class*=reveal]')) { e.style.setProperty('border-left-color', '#1c2f5a', 'important'); e.style.setProperty('background-color', '#ffffff', 'important'); } }
  }, 100)); });
  await page.addStyleTag({ content: 'li.aw-montage-beat[data-beat="fake_update"],li.aw-montage-beat[data-beat="enable_content"],li.aw-montage-beat[data-beat="security_alert"]{display:none !important}' });
  await pressButton(page, /See where they led|See where they lead/); await sleep(700);
  mark('reveal', { tabs: await tabs(page), b: await buttons(page) });
  const beats = await page.evaluate(() => [...document.querySelectorAll('li.aw-montage-beat')].map(e => { const r = e.getBoundingClientRect(); return { beat: e.dataset.beat, shown: e.offsetParent !== null, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), txt: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 220) }; }));
  mark('beat-boxes', beats);
  // trim: replace each punch-in line's text with its first sentence (word for word). The line element is the deepest element of the beat whose text starts with the line.
  const trim = await page.evaluate(([o]) => {
    const out = [];
    for (const [beat, first] of [['restart_prompt', o]]) {
      const li = document.querySelector('li.aw-montage-beat[data-beat="' + beat + '"]'); if (!li) { out.push({ beat, err: 'no li' }); continue; }
      const el = [...li.querySelectorAll('*')].filter(e => (e.textContent || '').trim().startsWith(first) && ![...e.children].some(c => (c.textContent || '').trim().startsWith(first))).pop();
      if (!el) { out.push({ beat, err: 'no line starting with first sentence', all: (li.innerText || '').slice(0, 200) }); continue; }
      const before = (el.textContent || '').trim(); el.textContent = first;
      out.push({ beat, cls: String(el.className).slice(0, 40), before, after: el.textContent });
    }
    return out;
  }, [RESTART_1]);
  mark('trim-log', trim);
  // v3 fix: collapse the intro line and rule under the "Where they led" heading (display:none), and the haul section's second paragraph, so the heading, the haul section and card 1 fit one 2x window below a top caption
  const intro = await page.evaluate(() => { const out = { head: false, hidden: 0 };
    const hd = [...document.querySelectorAll('h1,h2,h3,h4')].find(e => /^\s*Where they led\s*$/i.test(e.innerText || ''));
    const hz = [...document.querySelectorAll('h2,h3,h4')].find(e => /left for an attacker/i.test(e.innerText || ''));
    if (hd && hz) { out.head = true; const stop = (e) => e === hz || (e.contains && e.contains(hz));
      for (let e = hd.nextElementSibling; e && !stop(e); e = e.nextElementSibling) { e.style.setProperty('display', 'none', 'important'); out.hidden++; } }
    const nx = [...document.querySelectorAll('li.aw-montage-beat, body *')].filter(e => (e.textContent || '').trim().startsWith('Next it comes back tomorrow') && ![...e.children].some(c => (c.textContent || '').trim().startsWith('Next it comes back tomorrow'))).pop();
    if (nx) { nx.style.setProperty('display', 'none', 'important'); out.nextLineHidden = true; }
    return out; });
  mark('intro-hidden', intro);
  if (trim.some(t => t.err)) throw new Error('trim failed: ' + JSON.stringify(trim));
  await sleep(1500); mark('frame:reveal'); await sleep(4500); mark('frame:reveal-mid'); await sleep(1500);
  // led_save shot: the card-1 shot is over, so hide the attacker section above the cards and card 1 (display:none, so the space collapses and card 2 sits under the heading) and leave card 2 alone in the window
  const hid = await page.evaluate(() => { const li = document.querySelector('li.aw-montage-beat[data-beat="restart_prompt"]'); const out = { card1: false, haulHeads: 0, haulBoxes: 0 };
    if (li) { li.style.setProperty('display', 'none', 'important'); out.card1 = true; }
    const h = [...document.querySelectorAll('h2,h3,h4')].find(e => /left for an attacker/i.test(e.innerText || ''));
    if (h) { out.haulHeads = 1; for (let e = h; e && !(e.querySelector && e.querySelector('li.aw-montage-beat')) && !(e.matches && e.matches('li.aw-montage-beat')); e = e.nextElementSibling) { e.style.setProperty('display', 'none', 'important'); if (e !== h) out.haulBoxes++; } }
    return out; });
  mark('card1-hidden', hid); await sleep(6500);
  const left = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && /^Your call/i.test((e.innerText || '').trim()) && (e.innerText || '').length < 60).length);
  mark('labels-left-visible', { left });
  if (left) throw new Error('verdict labels still visible: ' + left);
  // proof the three unwanted cards are not rendered, and no text of theirs is anywhere visible
  const proof = await page.evaluate(() => { const vis = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => e.innerText || '').join(' ');
    return { enable: /credit note|hidden program ran|browser's own settings/i.test(vis), alert: /saved passwords|Quayholt Protect caught/i.test(vis), restartSecond: /last month's update closes, and locked/i.test(vis), saveBoth: /rebuilding them by hand/i.test(vis) }; });
  mark('hidden-cards-proof', proof);
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark, { narrowed: false });
