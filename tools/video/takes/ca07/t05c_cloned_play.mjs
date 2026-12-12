// t05c_cloned_play: r10 beats 8 and 9. The defend finance phone: the cloned voicemail ("07700 900771 (not in your contacts)") opens idle, the cursor goes to "Play voicemail", one click,
// the card shows "Loading, press to cancel" (if the load is long enough to catch) then "Stop" / "Playing." and the waveform steps while the copied voice says the first transcript line.
// Played 8.0 s from the playing state, then the email "Need this paid today" is opened (which stops the voicemail) and held 6.5 s. Nothing else is pressed: never a verdict.
// Only the cloned clip is played (the genuine Ravinder voicemail is never opened). Transcript lines 2 and 3 of the cloned card and the email body are hidden by CSS ("Leeds site", the amount).
// Entry state (defend seed; the kiosk opens on the Defend panel; BE_SPRITE is NOT set):
//   tools/video/takes/run-take.sh ca07_voice_ceo t05c_cloned_play "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_ceo_voice_target_attempts=1" "--hide-hud --zoom-step 1"
// Dry runs only: CA07_DRY_TTS_DELAY=<ms> delays POST <...>/tts (method POST, pathname ending /tts, nothing else is routed) so the loading label can be caught.
// Marks: kiosk-open, defend-panel, list, card-open:cloned (+vm-block), cursor-on-play, vm-press:cloned, vm-loading, vm-playing:cloned (+bars), vm-bars:2, vm-bars:3, tts, email-open (+header box), frame:*, end.
import { sleep, prepare, openKiosk, pressButton, buttons, css, hideText, checkSprite, mouseClick, visible, watchTts, NARROW_MAIL } from './_ca07.mjs';

export const HIDE_MAIN = `
.aw-team-tally, .tri-progress, .tri-steps, .tri-verdicts, .tri-verdict-hint { display: none !important; }
.tri-kind-voicemail .tri-transcript li:nth-child(n+2), .mail-body, .mail-link-status { display: none !important; }`;

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

const sumBars = (page) => page.evaluate(() => { const bs = [...document.querySelectorAll('.tri-vm-bar')]; return { n: bs.length, sum: +bs.reduce((a, b) => a + b.getBoundingClientRect().height, 0).toFixed(2) }; });
const unionBox = (boxes) => { const b = boxes.filter(Boolean); if (!b.length) return null; const x0 = Math.min(...b.map(q => q[0])), y0 = Math.min(...b.map(q => q[1])), x1 = Math.max(...b.map(q => q[0] + q[2])), y1 = Math.max(...b.map(q => q[1] + q[3])); return [x0, y0, x1 - x0, y1 - y0]; };
/** Box [x, y, w, h] from the "Voicemail" label to the foot of transcript line 1 (control, waveform and speaker label included). */
const vmBox = (page) => page.evaluate(() => {
  const card = document.querySelector('.tri-kind-voicemail'); if (!card) return null;
  const top = card.querySelector('.tri-kind-label').getBoundingClientRect();
  const li = card.querySelector('.tri-transcript li'); const lb = (li || card.querySelector('.tri-vm-heading')).getBoundingClientRect();
  const all = [...card.querySelectorAll('.tri-kind-label, .tri-vm-player, .tri-vm-wave, .tri-vm-heading, .tri-transcript li:first-child')].map(e => e.getBoundingClientRect());
  const x0 = Math.min(top.x, ...all.map(r => r.x)), x1 = Math.max(...all.map(r => r.right));
  return [Math.round(x0), Math.round(top.y), Math.round(x1 - x0), Math.round(lb.bottom - top.y)];
});
const btnState = (page) => page.evaluate(() => { const b = document.querySelector('.tri-vm-play'); const s = document.querySelector('.tri-vm-status'); if (!b) return null; const r = b.getBoundingClientRect(), q = s.getBoundingClientRect();
  return { text: b.textContent, status: s.textContent, btn: [r.x, r.y, r.width, r.height].map(Math.round), st: [q.x, q.y, q.width, q.height].map(Math.round), stLines: Math.round(q.height / (parseFloat(getComputedStyle(s).lineHeight) || q.height)) }; });

export async function body(page, bridge, mark, narrow) {
  const CTL = '.tri-vm-play';
  await css(page, HIDE_MAIN);
  await hideText(page, /Risks reported or checked for the team|Phish stopped for the team/i);
  if (narrow) await css(page, NARROW_MAIL);
  const delay = Number(process.env.CA07_DRY_TTS_DELAY || 0);
  if (delay > 0) {
    await page.route((u) => /\/tts$/.test(u.pathname), async (route) => {
      if (route.request().method() === 'POST') await sleep(delay);
      await route.continue();
    });
    mark('dry-tts-delay', { delay });
  }
  const tts = watchTts(page, mark);
  const rm = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  mark('reduced-motion', { reduce: rm }); if (rm) throw new Error('prefers-reduced-motion is reduce: the waveform would not step');
  await checkSprite(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  await sleep(1200);
  const bs = await buttons(page); mark('defend-panel', { buttons: bs });
  const launch = bs.find(b => /^Open the /i.test(b));
  if (!launch) throw new Error('no "Open the ..." launch button; buttons: ' + JSON.stringify(bs));
  await pressButton(page, new RegExp('^' + launch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')); await sleep(900); mark('intro', { launch });
  await pressButton(page, /^Start$/); await sleep(1200);
  const rows = await page.$$eval('.mail-row', els => els.filter(e => e.offsetParent).map(e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 90)));
  if (rows.length !== 5) throw new Error('expected 5 rows, saw ' + rows.length + ': ' + JSON.stringify(rows));
  mark('list', { rows }); mark('frame:list');
  await sleep(600);
  // (1) the cloned voicemail, idle
  const cur = await mouseClick(page, '.mail-row', /900771/, { steps: 12, dwell: 350 });
  await page.waitForSelector(CTL, { state: 'visible', timeout: 8000 });
  const card = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const t0 = Date.now(); mark('card-open:cloned', { cloned: /900771/.test(card) && /Hi, it's Ravinder\. I'm on a borrowed phone/.test(card), box: await vmBox(page), state: await btnState(page) });
  if (await visible(page, 'body *', /Leeds site|eighteen thousand/i)) throw new Error('"Leeds site" or "eighteen thousand" is visible');
  if (await page.evaluate(() => !!document.querySelector('.person-chat-portrait, .person-chat-dialogue-text'))) throw new Error('a person chat is open');
  mark('dom:read-pane', { html: (await page.evaluate(() => { const p = document.querySelector('.mail-read-pane') || document.querySelector('.tri-kind-voicemail'); return p ? p.outerHTML.slice(0, 2500) : null; })) });
  await sleep(Math.max(0, 1200 - (Date.now() - t0))); mark('frame:idle');
  // cursor to the control over 0.4 s, rest 0.3 s, one click
  const pt = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, CTL);
  for (let i = 1; i <= 12; i++) { await page.mouse.move(cur.x + (pt.x - cur.x) * i / 12, cur.y + (pt.y - cur.y) * i / 12); await sleep(33); }   // 0.4 s of travel
  mark('cursor-on-play', { pt }); await sleep(300);
  const idleBox = await vmBox(page); const idleState = await btnState(page);
  mark('vm-press:cloned'); const tPress = Date.now();
  await page.mouse.click(pt.x, pt.y);
  let seenLoading = false, loadingBox = null, loadingState = null, playingBox = null, tPlay = 0, last = '';
  for (let i = 0; i < 600; i++) {
    const s = await btnState(page); if (!s) { await sleep(10); continue; }
    if (/Loading/.test(s.text) && !seenLoading) { seenLoading = true; loadingBox = await vmBox(page); loadingState = s; mark('vm-loading', { box: loadingBox, state: s }); }
    if (s.text === 'Stop') { tPlay = Date.now(); playingBox = await vmBox(page); mark('vm-playing:cloned', { box: playingBox, state: s, bars: await sumBars(page) }); break; }
    last = s.text; await sleep(10);
  }
  if (!tPlay) throw new Error('never reached Stop; last button text ' + last);
  mark('load-time-js', { ms: tPlay - tPress });
  const b1 = (await sumBars(page)).sum; await sleep(150); const b2 = (await sumBars(page)).sum; await sleep(150); const b3 = (await sumBars(page)).sum;
  mark('vm-bars:2', { sum: b2 }); mark('vm-bars:3', { sum: b3 });
  mark('bars-three', { sums: [b1, b2, b3], differ: new Set([b1, b2, b3]).size > 1 });
  if (new Set([b1, b2, b3]).size < 2) throw new Error('waveform bar heights did not change across three samples: ' + [b1, b2, b3]);
  mark('vm-block', { box: unionBox([idleBox, loadingBox, playingBox]), idle: idleBox, loading: loadingBox, playing: playingBox, loadingSeen: seenLoading, idleState, loadingState });
  await sleep(2500); mark('frame:playing');
  await sleep(Math.max(0, 8000 - (Date.now() - tPlay)));
  // (2) the email, which stops the voicemail
  mark('email-click');
  await mouseClick(page, '.mail-row', /Need this paid today/i, { steps: 12, dwell: 350 });
  await sleep(500);
  const afterEmail = await page.evaluate(() => ({ playing: !!document.querySelector('.tri-vm-playing'), text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 900) }));
  mark('email-open', { playing: afterEmail.playing, text: afterEmail.text, html: await page.evaluate(() => { const p = document.querySelector('.mail-read-pane'); return p ? p.outerHTML.slice(0, 3500) : null; }) });
  mark('frame:email');
  await sleep(6000); mark('frame:email-late');
  tts.stop && tts.stop();
  mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, false);
