// t05e_cloned_play (N3 wide, trailer shot; revised: the WHOLE voicemail, about 26 s, plays): ca07 r10 beat 8. The cloned voicemail opens idle, Play is pressed once, and the copied voice plays.
// Unlike t05c, the transcript stays on screen: line 2 is "The Leeds site: the agent needs the deposit, eighteen thousand four hundred, before five today ...".
// The email is never opened and no verdict is pressed. Marks: vm-playing:cloned = the voice starts; line-start/line-end come from the TTS manager when the
// voicemail is voiced through /tts; before-five-today-est is an estimate (clip time by character position) because the manager marks whole clips only.
// Entry state (as t05c, the kiosk opens on the Defend panel):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca07_voice_ceo t05e_cloned_play "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\"]} --set phish_ceo_voice_target_attempts=1" "--hide-hud --zoom-step 1"
import { sleep, prepare, openKiosk, pressButton, buttons, css, checkSprite, mouseClick, watchVoice } from './_ca07.mjs';

export const HIDE_MAIN = `
.aw-team-tally, .tri-progress, .tri-steps, .tri-verdicts, .tri-verdict-hint { display: none !important; }`;

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(400); }

export async function body(page, bridge, mark, narrow) {
  await css(page, HIDE_MAIN);
  if (narrow) { const { NARROW_MAIL } = await import('./_ca07.mjs'); await css(page, NARROW_MAIL); }
  await checkSprite(page, mark);
  const vw = await watchVoice(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  await sleep(1200);
  const bs = await buttons(page); mark('defend-panel', { buttons: bs });
  const launch = bs.find(b => /^Open the /i.test(b));
  if (!launch) throw new Error('no "Open the ..." launch button; buttons: ' + JSON.stringify(bs));
  await pressButton(page, new RegExp('^' + launch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')); await sleep(900);
  await pressButton(page, /^Start$/); await sleep(1200);
  await mouseClick(page, '.mail-row', /900771/, { steps: 12, dwell: 350 });
  await page.waitForSelector('.tri-vm-play', { state: 'visible', timeout: 8000 });
  await sleep(1200); mark('card-open:cloned');
  const pt = await page.evaluate(() => { const r = document.querySelector('.tri-vm-play').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.move(pt.x, pt.y, { steps: 12 }); await sleep(300);
  mark('vm-press:cloned'); await page.mouse.click(pt.x, pt.y);
  let tPlay = 0;
  for (let i = 0; i < 600 && !tPlay; i++) {
    const t = await page.evaluate(() => { const b = document.querySelector('.tri-vm-play'); return b ? b.textContent : ''; });
    if (t === 'Stop') tPlay = Date.now(); else await sleep(10);
  }
  if (!tPlay) throw new Error('voicemail never reached Stop');
  mark('vm-playing:cloned');
  // The whole voicemail plays (one clip of about 26 s): wait for the button to leave "Stop".
  // Segment marks: the transcript lines, in order, are estimated by character share of the clip (the TTS manager marks whole clips only).
  const SEG = [
    "Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile.",
    "The Leeds site: the agent needs the deposit, eighteen thousand four hundred, before five today or it goes to the other bidder. I've emailed you about it.",
    "Keep it between us until the board announces it, and don't wait for Adaeze. I'm signing it off myself. I'm going into a meeting, so just email me when it's gone. Thanks."
  ];
  const total = SEG.join(' ').length;
  let tEnd = 0;
  for (let i = 0; i < 4000 && !tEnd; i++) {
    const t = await page.evaluate(() => { const b = document.querySelector('.tri-vm-play'); return b ? b.textContent : ''; });
    if (t !== 'Stop') tEnd = Date.now(); else await sleep(20);
  }
  const clipMs = tEnd - tPlay;
  mark('vm-ended', { clipMs });
  const cut = (s) => clipMs * s / total;
  const k1 = SEG[0].length + 1, k2 = k1 + SEG[1].length;
  const leedsStart = tPlay + cut(k1), leedsKey = tPlay + cut(k1 + SEG[1].indexOf('before five today') + 'before five today'.length), leedsEnd = tPlay + cut(k2);
  mark('seg1-start-est', {}, tPlay);
  mark('seg2-leeds-start-est', { text: SEG[1].slice(0, 40) }, leedsStart);
  mark('seg2-before-five-today-end-est', { note: 'estimate by character share of the clip' }, leedsKey);
  mark('seg2-end-est', {}, leedsEnd);
  mark('seg3-start-est', {}, tPlay + cut(k2 + 1));
  if (vw.lines.length) mark('tts-lines-seen', { n: vw.lines.length });
  await sleep(800);
  await vw.stop();
  mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, false);
