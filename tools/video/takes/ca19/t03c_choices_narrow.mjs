// t03c_choices_narrow: the Choices modal capped at 520 px for the 9:16 and 1:1 crops (R1-m7, R2-M7), with the beat 1 intro hidden and the beat 3 options hidden for the topic freeze only (R3-M1).
// Same entry state (fresh game, no flags) and picks as t03_choices_reveal / t03b (narrowed montage, bezel 560 px). Adds, over t03b:
//   (1) the Choices modal ancestors of .epr-sbx-root that measure wider than 520 px are capped at 520 px and centred (marks modal-chain-before / modal-chain-after list each ancestor's class and width);
//   (2) .epr-sbx-intro { display: none } (mark intro-proof: no visible element with "not scored");
//   (3) beat 3: the option buttons, Next choice and the hint hidden (visibility), the "What do you do?" legend kept visible (legendVisible must be true) after the beat 2 Next, marks c3_shown and frame:c3-unpicked (optionsVisible must be false), then shown again and picked as t03 does;
//   plus c2_shown and modal-box at each frame mark.
//   tools/video/takes/run-take.sh ca19_malware_and_updates t03c_choices_narrow "" "--hide-hud --zoom-step 1"
// Marks: c1_shown, frame:c1-unpicked, c1_pick, frame:c1-picked, c2_shown, c3_shown, frame:c3-unpicked, c4_shown, frame:c4-unpicked, c4_pick, frame:c4-picked, reveal, beat-boxes, trim-log, end.
import { sleep, prepare, openKiosk, pressButton, pressEl, buttons, hideText, narrow, tabs, sprite } from './_ca19.mjs';

// Reveal mode: a pick is locked with Check (the mark chip and reason show), then Next. `check` presses Check and marks it.
async function check(page, mark, tag) { await pressButton(page, /^Check$/); await sleep(900); mark(tag + '_checked', { chip: await page.evaluate(() => (document.querySelector('.epr-sbx-chip') || {}).textContent || null) }); await sleep(1200); }
// An off-camera safe pick: select, Check, Next.
async function pass(page, re) { await pressEl(page, re); await sleep(600); await pressButton(page, /^Check$/); await sleep(700); await pressButton(page, /^Next|^See where they led/); await sleep(1000); }

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(500); }

const RESTART_1 = 'Friday morning came before your restart did.';
const CAP = 520;

const chain = (page) => page.evaluate(() => {
  const out = []; let e = document.querySelector('.epr-sbx-root');
  while (e && e !== document.body && out.length < 14) { const r = e.getBoundingClientRect(); out.push({ cls: String(e.className).slice(0, 60), id: e.id || '', x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), pos: getComputedStyle(e).position }); e = e.parentElement; }
  return out;
});
const modalBox = (page) => page.evaluate(() => {
  const root = document.querySelector('.epr-sbx-root'); if (!root) return null;
  let m = root, widest = root.getBoundingClientRect();
  for (let e = root; e && e !== document.body; e = e.parentElement) { const r = e.getBoundingClientRect(); if (r.width > widest.width && r.width < 900) { widest = r; m = e; } }
  return { cls: String(m.className).slice(0, 50), x: Math.round(widest.x), y: Math.round(widest.y), w: Math.round(widest.width), h: Math.round(widest.height) };
});
const optionsVisible = (page) => page.evaluate(() => [...document.querySelectorAll('.epr-sbx-options > :not(.epr-sbx-legend), .epr-sbx-confirm, .epr-sbx-hint')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && (e.innerText || '').trim()).length > 0);
const legendVisible = (page) => page.evaluate(() => { const l = document.querySelector('.epr-sbx-legend'); return !!(l && l.offsetParent && getComputedStyle(l).visibility !== 'hidden' && /What do you do/.test(l.innerText || '')); });

export async function run(page, bridge, mark) {
  await sprite(page, mark);
  await openKiosk(page, bridge, mark);
  mark('kiosk-buttons', { b: await buttons(page) });
  await pressButton(page, /^Start$/); await sleep(900);
  await pressButton(page, /Make the choices|Make the calls|Start the choices/); await sleep(1200);
  await narrow(page, '.epr-kiosk-bezel', 560);
  const before = await chain(page); mark('modal-chain-before', before);
  // cap every ancestor of the sandbox root that is wider than CAP (the Choices modal is the one at 714 px)
  await page.evaluate((cap) => {
    for (let e = document.querySelector('.epr-sbx-root'); e && e !== document.body; e = e.parentElement) {
      const w = e.getBoundingClientRect().width; if (w > cap && w < 900) { e.dataset.vcap = '1'; }
    }
    const s = document.createElement('style'); s.id = 'vcap-style';
    s.textContent = '[data-vcap="1"]{max-width:' + cap + 'px !important;width:' + cap + 'px !important;margin-left:auto !important;margin-right:auto !important;box-sizing:border-box !important}.epr-sbx-root{max-width:' + (cap - 24) + 'px !important}.epr-sbx-intro{display:none !important}';
    document.head.appendChild(s);
  }, CAP);
  await sleep(500);
  mark('modal-chain-after', await chain(page));
  mark('intro-proof', await page.evaluate(() => ({ notScoredVisible: [...document.querySelectorAll('body *')].some(e => e.offsetParent && /not scored/i.test(e.innerText || '') && ![...e.children].some(c => /not scored/i.test(c.innerText || ''))) })));
  mark('c1_shown', { tabs: await tabs(page), box: await modalBox(page) }); await sleep(700); mark('frame:c1-unpicked', { box: await modalBox(page) }); await sleep(800);
  await pressEl(page, /^Remind me tomorrow/); mark('c1_pick'); await sleep(1500); mark('frame:c1-picked', { box: await modalBox(page) }); await sleep(300);
  await check(page, mark, 'c1'); await pressButton(page, /^Next/); await sleep(1100);
  mark('c2_shown', { box: await modalBox(page) });
  await pass(page, /^Close the banner and check/);
  await pass(page, /^Close it without enabling/);
  // beat 3: options, Next choice and hint hidden for the topic frame only
  await page.addStyleTag({ content: '.epr-sbx-options > :not(.epr-sbx-legend), .epr-sbx-confirm, .epr-sbx-hint { visibility: hidden !important; }' });
  mark('c3_shown', { box: await modalBox(page) }); await sleep(700);
  const vis3 = await optionsVisible(page);
  const leg3 = await legendVisible(page);
  mark('frame:c3-unpicked', { optionsVisible: vis3, legendVisible: leg3, box: await modalBox(page) });
  if (vis3) throw new Error('beat 3 options still visible at the topic frame');
  if (!leg3) throw new Error('"What do you do?" prompt is not visible at the topic frame');
  await page.evaluate(() => { const st = [...document.querySelectorAll('style')].filter(s => /epr-sbx-legend\), \.epr-sbx-confirm, \.epr-sbx-hint \{ visibility: hidden/.test(s.textContent)); st.forEach(s => s.remove()); });
  await sleep(300);
  mark('options-restored', { optionsVisible: await optionsVisible(page) });
  await pressEl(page, /^Leave it blocked and tell the service desk/); await sleep(900); await check(page, mark, 'c4a'); await pressButton(page, /^Next/); await sleep(1100);
  mark('c4_shown', { box: await modalBox(page) }); await sleep(700); mark('frame:c4-unpicked', { box: await modalBox(page) }); await sleep(800);
  await pressEl(page, /^Leave it on the desktop/); mark('c4_pick'); await sleep(1500); mark('frame:c4-picked', { box: await modalBox(page) }); await sleep(300); await check(page, mark, 'c5');
  await hideText(page, /^Your call/i);
  await page.evaluate(() => { window.__hideTimers = window.__hideTimers || []; window.__hideTimers.push(setInterval(() => {
    for (const e of document.querySelectorAll('body *')) { const cs = getComputedStyle(e); if (parseFloat(cs.borderLeftWidth) >= 3 && cs.borderLeftStyle !== 'none' && e.closest('.minigame-container, [class*=epr], [class*=reveal]')) { e.style.setProperty('border-left-color', '#1c2f5a', 'important'); e.style.setProperty('background-color', '#ffffff', 'important'); } }
  }, 100)); });
  await page.addStyleTag({ content: 'li.aw-montage-beat[data-beat="fake_update"],li.aw-montage-beat[data-beat="enable_content"],li.aw-montage-beat[data-beat="security_alert"]{display:none !important}' });
  await pressButton(page, /See where they led|See where they lead/); await sleep(700);
  mark('reveal', { tabs: await tabs(page), b: await buttons(page) });
  const beats = await page.evaluate(() => [...document.querySelectorAll('li.aw-montage-beat')].map(e => { const r = e.getBoundingClientRect(); return { beat: e.dataset.beat, shown: e.offsetParent !== null, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), txt: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 220) }; }));
  mark('beat-boxes', beats);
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
  if (trim.some(t => t.err)) throw new Error('trim failed: ' + JSON.stringify(trim));
  await sleep(1500); mark('frame:reveal'); await sleep(4500); mark('frame:reveal-mid'); await sleep(1500);
  // led_save shot: the card-1 shot is over, so hide the attacker section above the cards and card 1 (visibility, layout kept) and leave card 2 alone in the window
  const hid = await page.evaluate(() => { const li = document.querySelector('li.aw-montage-beat[data-beat="restart_prompt"]'); const out = { card1: false, haulHeads: 0, haulBoxes: 0 };
    if (li) { li.style.setProperty('visibility', 'hidden', 'important'); out.card1 = true; }
    const h = [...document.querySelectorAll('h2,h3,h4')].find(e => /left for an attacker/i.test(e.innerText || ''));
    if (h) { out.haulHeads = 1; for (let e = h; e && !(e.querySelector && e.querySelector('li.aw-montage-beat')) && !(e.matches && e.matches('li.aw-montage-beat')); e = e.nextElementSibling) { e.style.setProperty('visibility', 'hidden', 'important'); if (e !== h) out.haulBoxes++; } }
    return out; });
  mark('card1-hidden', hid); await sleep(6500);
  mark('end');
}
export default (page, bridge, mark) => run(page, bridge, mark);
