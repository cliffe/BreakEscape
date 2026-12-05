// t02c_attack_reply: r10 beats 5 and 6 (build, lands). A copy of t02_attack_run up to Send (the research steps give the client someone to write to; they are not used in the cut),
// with the "Send as" row, the learner's account label, the seeded inbox row and the result panel's banner and reply notes hidden. After Send the client stays open: Tom Reilly's reply
// arrives (about 6 s after Send), is opened, and is held 7 s. NEVER presses Continue, never closes the client. Entry state: fresh game, no flags (BE_SPRITE is NOT set).
//   tools/video/takes/run-take.sh ca07_voice_ceo t02c_attack_reply "" "--hide-hud --zoom-step 1"
// Asserts at the build and reply marks that none of "Red team", "Red-team", "Authorised", "In scope", "It landed", "analyst@", "Send as", "keep it between us" is visible.
// Windows (edit): build = slot1 minus 0.6 s for 4.635 s; lands = reply-open plus 0.3 s for 5.056 s.
// Marks: as t02 (start ... send), result-seen, reply-row (arrival), reply-open (+dom), reply-box, reply-held, end; frame:* for the dry run.
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, visible, waitVisible, mouseClick, css, checkSprite, ATTACK_HIDE, NARROW_MAIL, watchTts } from './_ca07.mjs';

export const REPLY_HIDE = `
.mail-compose-sendas, .mail-checklist-banner, .mail-checklist-reply, .mail-checklist-replyto { display: none !important; }
.mail-account-label, .mail-account-select, .mail-redflag-meter, .mail-to { visibility: hidden !important; }
.mail-reply-extra-hide { display: none !important; }
${process.env.CA07_EXTRA_HIDE || ''}`;
const BANNED = /Red[ -]team|Authorised|In scope|It landed|analyst@|Send as|keep it between us/i;

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

const flagCount = (page) => page.evaluate(() => { const e = [...document.querySelectorAll('.mail-redflag-count')].find(x => x.offsetParent); return e ? e.innerText.trim() : null; });
const box = (page, sel, re = null) => page.evaluate(([s, src, fl]) => { const r = src ? new RegExp(src, fl) : null;
  const e = [...document.querySelectorAll(s)].find(x => x.offsetParent && (!r || r.test((x.innerText || '').replace(/\s+/g, ' ')))); if (!e) return null;
  const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }, [sel, re && re.source, re && re.flags]);

export async function body(page, bridge, mark, narrow) {
  await css(page, ATTACK_HIDE + REPLY_HIDE);
  if (narrow) await css(page, NARROW_MAIL);
  // the seeded inbox row (sender "Red team lead", subject "Authorised exercise ...") is kept display:none on a 100 ms timer; Tom's reply row is never matched.
  await page.evaluate(() => { window.__rowHide = setInterval(() => { for (const e of document.querySelectorAll('.mail-row')) { const t = (e.innerText || ''); if (/Red[ -]team|Authorised|In scope|The crew|Brightwell job/i.test(t)) e.style.setProperty('display', 'none', 'important'); } }, 50); });
  const tts = watchTts(page, mark);
  await checkSprite(page, mark);
  let last = null; const watchFlags = async () => { const c = await flagCount(page); if (c !== null && c !== last) { last = c; mark('redflags:' + c); } };
  const noBanned = async (where) => { const hit = await page.evaluate((src) => { const re = new RegExp(src, 'i');
    for (const e of document.querySelectorAll('body *')) { if (!e.offsetParent && e.tagName !== 'BODY') continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' '); const v = (e.value || '') + ' ' + (e.getAttribute('aria-label') || ''); const m = re.exec(own + ' ' + (e.tagName === 'SELECT' ? '' : v)); if (m) return m[0] + ' @ ' + e.className; } return null; }, BANNED.source);
    if (hit) throw new Error('banned text visible at ' + where + ': ' + hit); };
  const note = async (id, label) => {
    await mouseClick(page, `.ob-block[data-id="${id}"]`, null, { steps: 12, dwell: 450 });
    await waitVisible(page, `.ob-block.is-noted[data-id="${id}"]`); mark(label); await sleep(1100);
  };
  await openKiosk(page, bridge, mark); await sleep(1200);
  await pressButton(page, /^Start$/); mark('start'); await sleep(1500);

  // research (not used in the cut)
  await pressButton(page, /Open the browser/);
  await waitVisible(page, '.ob-root'); mark('browser-open'); await sleep(1500);
  await note('blk_ceo', 'note-ceo');
  await mouseClick(page, 'button.ob-site', /Friendface/i, { steps: 12, dwell: 350 });
  await waitVisible(page, '.ob-profile-link'); mark('ff-open'); await sleep(700);
  await mouseClick(page, '.ob-profile-link', /Ravinder/i, { steps: 12, dwell: 350 });
  await waitVisible(page, '.ob-block[data-id="post_tradeshow"]'); mark('ff-profile'); await sleep(700);
  await note('post_tradeshow', 'note-post'); await sleep(900);
  await mouseClick(page, 'button.ob-site', /Brightwell/i, { steps: 12, dwell: 350 });
  await mouseClick(page, 'a.ob-link', /Our team/i, { steps: 12, dwell: 350 });
  await waitVisible(page, '.ob-block[data-id="blk_ap_clerk"]'); await sleep(600);
  await note('blk_ap_clerk', 'note-tom');
  await mouseClick(page, 'a.ob-link', /Finance update/i, { steps: 12, dwell: 350 });
  await waitVisible(page, '.ob-block[data-id="blk_payment"]'); await sleep(600);
  await note('blk_payment', 'note-payment');
  await bridge.minigame.close();
  if (!(await waitButton(page, /Open the mail client/, 10000))) throw new Error('mail client button never showed; buttons: ' + JSON.stringify(await buttons(page)));
  mark('browser-closed'); await sleep(1000);

  // build
  await pressButton(page, /Open the mail client/);
  await waitVisible(page, 'button.mail-compose-btn'); mark('mail-open'); await sleep(1500);
  await mouseClick(page, 'button.mail-compose-btn', null, { steps: 12, dwell: 400 });
  await waitVisible(page, 'select.mail-compose-template'); mark('compose'); mark('frame:compose'); await watchFlags(); await noBanned('compose'); await sleep(1600);
  const slot = async (name, re, label) => {
    await mouseClick(page, `button.mail-blank[data-slot="${name}"]`, null, { steps: 10, dwell: 450 });
    await waitVisible(page, '.mail-picker-option'); await sleep(700);
    const opts = await page.$$eval('.mail-picker-option', els => els.filter(e => e.offsetParent).map(e => (e.innerText || '').replace(/\s+/g, ' ').trim()));
    if (!opts.some(o => re.test(o))) throw new Error('slot ' + name + ' has no option ' + re + '; options: ' + JSON.stringify(opts));
    await mouseClick(page, '.mail-picker-option', re, { steps: 8, dwell: 300 });
    await page.waitForFunction((s) => { const b = document.querySelector(`button.mail-blank[data-slot="${s}"]`); return b && b.dataset.chosen; }, name, { timeout: 5000 });
    await sleep(350); mark(label, { options: opts }); await watchFlags(); await noBanned(label); await sleep(1000); await watchFlags();
  };
  await slot('sender_name', /Ravinder Sandhu/i, 'slot1'); mark('frame:slot1');
  await slot('sender_address', /ravinder\.sandhu@brightwellfoods\.example/i, 'slot2');
  await page.mouse.move(40, 40);
  await page.selectOption('select.mail-compose-template[data-part="pretext"]', 'pretext_ceo_payment'); await sleep(600); mark('pretext-set'); await watchFlags(); mark('frame:pretext'); await sleep(900);
  await slot('payment', /supplier payment/i, 'slot3'); mark('frame:slot3');
  await noBanned('build-held'); await sleep(1200); await watchFlags(); mark('build-held');
  await waitVisible(page, 'button.mail-compose-send:not([disabled])', null, 8000);

  // send (first Send is final); the client stays open
  await mouseClick(page, 'button.mail-compose-send', null, { steps: 14, dwell: 500 });
  const tSend = Date.now(); mark('send');
  await waitVisible(page, 'body *', /He would take the call/i, 15000).catch(() => { throw new Error('"He would take the call" never showed'); });
  mark('result-seen', { msAfterSend: Date.now() - tSend }); mark('frame:result');
  mark('dom:after-send', { text: (await page.evaluate(() => (document.querySelector('.mail-client') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 1500))) });
  await noBanned('result');

  // Tom's reply arrives
  const t1 = Date.now();
  while (!(await visible(page, '.mail-row', /Tom Reilly|Re:/i))) { if (Date.now() - t1 > 25000) { mark('dom:no-reply', { text: await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 1500)) }); throw new Error('Tom Reilly reply row never showed'); } await sleep(60); }
  mark('reply-row', { sSinceSend: +((Date.now() - tSend) / 1000).toFixed(2), rows: await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 100))) });
  mark('frame:reply-row'); await sleep(900);
  // the result panel covers the inbox: its Done button (not Continue) dismisses it and returns to the inbox
  await mouseClick(page, 'button.mail-checklist-done', null, { steps: 12, dwell: 450 }); mark('done-pressed'); await sleep(600);
  await mouseClick(page, '.mail-row', /Tom Reilly|Re:/i, { steps: 12, dwell: 450 });
  await waitVisible(page, 'body *', /release it now/i, 8000).catch(() => { throw new Error('reply text "release it now" never showed'); });
  mark('reply-open'); mark('frame:reply');
  mark('dom:reply', { html: await page.evaluate(() => { const p = document.querySelector('.mail-read-pane'); return p ? p.outerHTML.slice(0, 3500) : null; }), text: await page.evaluate(() => (document.querySelector('.mail-client') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 1500)) });
  mark('reply-box', { pane: await box(page, '.mail-read-pane'), line: await box(page, '.mail-read-pane *', /release it now/i), client: await box(page, '.mail-client') });
  await noBanned('reply-open');
  await sleep(3500); mark('frame:reply-mid'); await noBanned('reply-mid');
  await sleep(3500); mark('reply-held'); await noBanned('reply-held');
  tts.stop && tts.stop();
  mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, false);
