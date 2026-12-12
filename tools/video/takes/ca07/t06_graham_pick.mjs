// t06_graham_pick: r10 beat 11. After the step-away call (G1, G2 as in t01r), talk to Graham: the chat opens at knot ca07_call with the two answers
//   "Go ahead. It's his own mobile on the screen, so it's him."   (the wrong one, the cursor rests here)
//   "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file."   (picked)
// "[Say nothing]" is hidden (visibility, so the two answers do not move). The chat's own subtitle bar (.person-chat-caption-area) stays on: it captions Graham's reply
// "You're right. I'll hang up and ring them both myself." (M11, M12), so no burned caption. Timeline from the answers on screen with the chat's audio quiet:
//   +0.0 both answers up, cursor away; +1.0 cursor arrives on the wrong answer (hover state); +3.8 cursor moves up to the right answer; +4.3 click; hold to the reply's audio end + 1.0 s.
//   Window in the edit: pick - 3.7 s, 7.584 s. Answer within 45 s of G2 or a timer answers for you.
// Entry state: the step-away flags, as t01r:
//   tools/video/takes/run-take.sh ca07_voice_ceo t06_graham_pick "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\",\"defend\"]} --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true" "--hide-hud --zoom-step 1"
// t06b_graham_pick_narrow runs this body with the narrow column (NARROW_CHAT) for the 9:16 and 1:1 windows.
// Marks: player-sprite, kiosk-open, look_up, bark1_start, bark2_start, g2-audio-end, talk, chat-open, line-shown, choices (texts, boxes, font px), say-nothing-hidden, bar-box, portrait-box, column-check,
//   quiet, t0, rest, pick-start, pick, reply-bar (text, box), line-start/line-end (voice), audio-start/audio-end, tts, bar-samples, globals-end, frame:*, end.
import { sleep, prepare, openKiosk, pressButton, waitButton, watchBubbles, checkSprite, watchTts, watchBarkAudio, talkTo, css, watchVoice } from './_ca07.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';

export const WRONG = "Go ahead. It's his own mobile on the screen, so it's him.";
export const RIGHT = "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file.";
/** 9:16 and 1:1: the talk column 520 px wide, centred under the portrait, the answers stacked full width in it. */
export const NARROW_CHAT = `.person-chat-continue-button { visibility: hidden !important; }
.person-chat-caption-content { flex-direction: column !important; align-items: stretch !important; flex-wrap: nowrap !important; justify-content: flex-end !important; width: 520px !important; max-width: 520px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; gap: 10px !important; }
.person-chat-talk-right, .person-chat-controls-area, .person-chat-choices-container, .person-chat-dialogue-box { flex: none !important; width: 520px !important; max-width: 520px !important; min-width: 0 !important; box-sizing: border-box !important; }`;
const WIDE_CHAT = `.person-chat-continue-button { visibility: hidden !important; }`;
const GID = 'kit_graham_whitfield';

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_defend_done !== true || g.kit_quiet !== true) throw new Error('entry state wrong: kit_defend_done/kit_quiet must be true');
}

const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vis: c.visibility, display: c.display, fontSize: c.fontSize }; }, sel);
const choiceBoxes = (page) => page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')].map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { text: e.textContent.trim().replace(/^\d\.\s*/, ''), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), fontSize: c.fontSize, vis: c.visibility, color: c.color, border: c.borderTopColor }; }));
const hover = (page, k) => page.evaluate((i) => { const e = document.querySelectorAll('.person-chat-choice-button')[i]; if (!e) return null; const c = getComputedStyle(e); return { color: c.color, border: c.borderTopColor, matches: e.matches(':hover') }; }, k);
const centre = (c) => ({ x: Math.round(c.x + c.w / 2), y: Math.round(c.y + c.h / 2) });
async function glide(page, from, to, ms) {
  const n = Math.max(8, Math.round(ms / 25)); const t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const u = i / n, e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    const wait = t0 + (ms * i) / n - Date.now(); if (wait > 0) await sleep(wait);
  }
}

export async function body(page, bridge, mark, narrow) {
  const bw = await watchBubbles(page, mark), aw = await watchBarkAudio(page, mark), tw = watchTts(page, mark), vw = await watchVoice(page, mark);
  const stop = async () => { await bw.stop(); await aw.stop(); tw.stop(); await vw.stop(); };
  await checkSprite(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitSel(page, '.epr-look-up', 10000))) throw new Error('step-away panel never showed');
  await sleep(750); mark('look_up'); await pressSel(page, '.epr-look-up');
  const t0 = Date.now(); let b1 = false, b2 = false, g2end = false;
  const audio = () => page.evaluate((id) => (window.__audioEvents || []).filter(e => e.npc === id), GID);
  while (Date.now() - t0 < 45000) {
    await bw.drain(); await aw.drain();
    if (!b1 && bw.seen.some(e => /on the line/i.test(e.text))) { b1 = true; mark('bark1_start'); }
    if (!b2 && bw.seen.some(e => /Ashcarr|Go ahead\?/i.test(e.text))) { b2 = true; mark('bark2_start'); }
    const ev = await audio();
    if (ev.filter(e => e.type === 'start').length >= 2 && ev.filter(e => e.type === 'end').length >= 2) { g2end = true; mark('g2-audio-end'); break; }
    await sleep(100);
  }
  if (!g2end) { await stop(); throw new Error('barks missing: bark1 ' + b1 + ' bark2 ' + b2); }
  const tG2 = Date.now();
  await sleep(250);
  await css(page, narrow ? NARROW_CHAT : WIDE_CHAT);
  // hide "[Say nothing]" the moment it is drawn (visibility: the two answers keep their places)
  await page.evaluate(() => {
    const fix = () => document.querySelectorAll('.person-chat-choice-button').forEach(e => { if (/Say nothing/i.test(e.textContent)) e.style.setProperty('visibility', 'hidden', 'important'); });
    new MutationObserver(fix).observe(document.body, { childList: true, subtree: true, characterData: true }); fix();
  });
  // Owner note (ca07 r2): the player's speaker label must read "Player", not the test account's saved code name ("playtest", PlayerPreference.in_game_name of the shared demo user).
  // Set in the page only (no game row, no preference row): the chat copies the registry's player when it opens.
  const nm = await page.evaluate(() => { const was = [window.characterRegistry?.player?.displayName, window.gameScenario?.player?.displayName];
    if (window.characterRegistry?.player) window.characterRegistry.player.displayName = 'Player';
    if (window.gameScenario?.player) window.gameScenario.player.displayName = 'Player'; return was; });
  mark('player-name', { was: nm, now: 'Player' });
  await bridge.moveToNear(GID, { timeoutMs: 15000 }).catch(() => {});
  await talkTo(page, bridge, mark, GID, /Graham/i);
  let shown = false;
  for (let i = 0; i < 120 && !shown; i++) { shown = await page.evaluate(() => document.querySelectorAll('.person-chat-choice-button').length >= 2); if (!shown) await sleep(100); }
  if (!shown) { await stop(); throw new Error('answers never listed'); }
  mark('chat-open');
  const line = await page.evaluate(() => (document.querySelector('.person-chat-dialogue-text') || {}).innerText || '');
  mark('line-shown', { text: line });
  const cb = await choiceBoxes(page);
  mark('choices', { boxes: cb });
  const say = cb.find(c => /Say nothing/i.test(c.text));
  mark('say-nothing-hidden', { box: say || null });
  const wrong = cb.find(c => c.text === WRONG), right = cb.find(c => c.text === RIGHT);
  if (!wrong || !right || (say && say.vis !== 'hidden')) { await stop(); throw new Error('choices wrong: ' + JSON.stringify(cb.map(c => [c.text, c.vis]))); }
  const bar = await box(page, '.person-chat-caption-area'), port = await box(page, '.person-chat-portrait-section'), cap = await box(page, '.person-chat-caption-content');
  mark('bar-box', bar); mark('portrait-box', port); mark('column-box', cap);
  const colW = Math.max(...[wrong, right].map(c => c.w)), colCx = Math.round((Math.min(wrong.x, right.x) + Math.max(wrong.x + wrong.w, right.x + right.w)) / 2);
  mark('column-check', { answerColW: colW, answerCentreX: colCx, wrongPx: wrong.fontSize, rightPx: right.fontSize, portraitCentreX: port && Math.round(port.x + port.w / 2) });
  if (narrow && colW > 540) { await stop(); throw new Error('answer column wider than 540 px: ' + colW); }
  // quiet: any audio of the repeated question has ended; this is +0.0
  for (let i = 0; i < 100; i++) { const playing = await page.evaluate(() => { const mg = window.MinigameFramework && window.MinigameFramework.currentMinigame; return !!(mg && mg.ttsManager && mg.ttsManager.playing); }); if (!playing) break; await sleep(100); }
  await vw.drain();
  const sinceG2 = (Date.now() - tG2) / 1000;
  mark('quiet', { sinceG2, voiced: vw.lines.map(l => l.text) });
  if (sinceG2 > 40) { await stop(); throw new Error('too slow: the 45 s timer would answer (' + sinceG2 + ' s)'); }
  // park the pointer away from the answers
  const away = { x: Math.max(60, Math.min(wrong.x, right.x) - 260), y: Math.round(centre(wrong).y) };
  await page.mouse.move(away.x, away.y, { steps: 3 });
  mark('t0', { away }); mark('frame:t0');
  const T0 = Date.now(); const at = (s) => sleep(Math.max(0, T0 + s * 1000 - Date.now()));
  await at(0.6); mark('pick-start-rest');
  await glide(page, away, centre(wrong), 400);
  await at(1.0); mark('rest', { hover: await hover(page, cb.findIndex(c => c === wrong)), at: centre(wrong) }); mark('frame:rest');
  await at(3.4); mark('frame:rest-late');
  await at(3.8);
  await glide(page, centre(wrong), centre(right), 400);
  mark('hover-right', { hover: await hover(page, cb.findIndex(c => c === right)) }); mark('frame:hover-right');
  await at(4.3);
  await page.mouse.click(centre(right).x, centre(right).y); mark('pick');
  const tc = Date.now(); const samples = []; let replyAt = 0;
  while (Date.now() - tc < 2500) {
    const s = await page.evaluate(() => { const a = document.querySelector('.person-chat-caption-area'); const e = document.querySelector('.person-chat-dialogue-text'); const r = a ? a.getBoundingClientRect() : null;
      return { t: performance.timeOrigin + performance.now(), t0: (e && e.innerText || '').slice(0, 90), vis: !!(a && a.offsetParent), h: r ? Math.round(r.height) : 0, y: r ? Math.round(r.top) : 0 }; }).catch(() => null);
    if (s) { samples.push(s); if (!replyAt && /You.re right/.test(s.t0)) { replyAt = s.t; mark('reply-bar', { text: s.t0, box: await box(page, '.person-chat-caption-area') }, s.t); } }
    await sleep(40);
  }
  mark('frame:after-pick');
  const rl = await vw.waitForLine(/You.re right|hang up/i, 12000);
  if (!rl) { await stop(); throw new Error('Graham reply not voiced; heard ' + JSON.stringify(vw.lines.map(l => l.text))); }
  mark('audio-start', null, rl.start); mark('audio-end', { durMs: rl.durMs }, rl.end);
  const tEnd = rl.end + 1000; const wait = tEnd - Date.now(); if (wait > 0) await sleep(wait);
  const late = await page.evaluate(() => { const a = document.querySelector('.person-chat-caption-area'); const e = document.querySelector('.person-chat-dialogue-text'); return { open: !!(a && a.offsetParent), text: (e && e.innerText || '').slice(0, 90) }; }).catch(() => ({}));
  mark('bar-at-end', late);
  mark('bar-samples', { n: samples.length, firstReply: replyAt, rows: samples.filter((s, i) => i % 5 === 0).map(s => [Math.round(s.t % 1e6), s.vis ? 1 : 0, s.h, s.y, s.t0.slice(0, 24)]) });
  const g1 = (await bridge.getState()).globals || {};
  mark('globals-end', { call_choice: g1.kit_ca07_call_choice });
  await sleep(200); await stop(); mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark, false);
