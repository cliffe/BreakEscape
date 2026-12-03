// t09_graham_reply: shot "reply" (script r8 "New take 3"): the conversation view with Graham's name label, his question and the game's three replies in a 520 px column.
// Lead as t06_graham_step_away (kiosk, Look up, walk aside, both barks), then talk to Graham; the view opens at knot ca13_send. List still, pointer glides to reply 2 (hover), then to reply 1
// (hover), click reply 1 ("Ring Pennine..."), hold 3.0 s. Skip [SPACE] hidden by stylesheet. Bubbles stay visible in the lead (they are not in the used window).
// Entry state (same as t06):
//   tools/video/takes/run-take.sh ca13_ai_assistant t09_graham_reply \
//     "--set episode_e13_ai_assistant_state={\"done\":[\"brief\",\"write\",\"flip\",\"defend\"]} --set episode_e13_ai_assistant_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e13_ai_assistant_defend_percent=60 --set kit_quiet=true" \
//     "--hide-hud --zoom-step 1"
// Marks: player-sprite, kiosk-open, look_up, aside-end, bark1_start, bark2_start, bark2_end, talk, chat-open, line-shown, choices-shown, choice-boxes, bar-box, portrait-box, name-label-box, skip-box, hidden,
//   column-check, ready, pointer-rest(-xy), glide-start, hover2-start/end, hover-start, choice-click, player-echo, reply-line-shown, globals-end, frame:list/hover2/hover/after-click, tts, end.
// Window (computed by the edit from marks): out = choice-click + 1.0 s, length 6.316 s.
import { sleep, prepare, openKiosk, pressButton, waitButton, watchBubbles, checkSprite, watchTts, watchBarkAudio, talkTo, css } from './_ca13.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';
import { keyLegs } from '../lib/walklib.mjs';
import { SPEED } from '../ca01/_ca01.mjs';
import { stopFollow, camState } from '../lib/camlib.mjs';

const ASIDE_DOWN_PX = 64;
export const COLUMN_CSS = `.person-chat-continue-button { visibility: hidden !important; }
.person-chat-caption-content { flex-direction: column !important; align-items: stretch !important; flex-wrap: nowrap !important; justify-content: flex-end !important; width: 520px !important; max-width: 520px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; gap: 10px !important; }
.person-chat-talk-right, .person-chat-controls-area, .person-chat-choices-container, .person-chat-dialogue-box { flex: none !important; width: 520px !important; max-width: 520px !important; min-width: 0 !important; box-sizing: border-box !important; }`;
const CHOICES = ["Ring Pennine on the number we hold. The assistant can't reliably tell who's asking.", "A recall's urgent. Send it now and tell Gwen after.", "[Say nothing]"];

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_defend_done !== true || g.kit_quiet !== true) throw new Error('entry state wrong: kit_defend_done/kit_quiet must be true');
}

const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vis: c.visibility, display: c.display, fontSize: c.fontSize, color: c.color, border: c.borderTopColor }; }, sel);
const choiceBoxes = (page) => page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')].map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { text: e.textContent.trim(), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), color: c.color, border: c.borderTopColor, font: c.fontSize }; }));
async function glide(page, from, to, ms) {
  const n = Math.max(10, Math.round(ms / 25)); const t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const u = i / n, e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    const wait = t0 + (ms * i) / n - Date.now(); if (wait > 0) await sleep(wait);
  }
}

export async function body(page, bridge, mark) {
  await (await import('../lib/lib.mjs')).setPlayerName(page, mark);
  const bw = await watchBubbles(page, mark), aw = await watchBarkAudio(page, mark), tw = watchTts(page, mark);
  const stop = async () => { await bw.stop(); await aw.stop(); tw.stop(); };
  await checkSprite(page, mark);
  const cam0 = await camState(page); mark('cam-before-freeze', { scrollX: Math.round(cam0.scrollX), scrollY: Math.round(cam0.scrollY) });
  mark('cam-freeze', await stopFollow(page));
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitSel(page, '.epr-look-up', 10000))) throw new Error('step-away panel never showed');
  await sleep(750); mark('look_up'); await pressSel(page, '.epr-look-up');
  const t0 = Date.now();
  for (let i = 0; i < 20 && (await bridge.getState()).activeMinigame; i++) await sleep(50);
  const p0 = (await bridge.getState()).player;
  await keyLegs(bridge, [['down', p0.y + ASIDE_DOWN_PX]], SPEED, mark);
  const p1 = (await bridge.getState()).player; mark('aside-end', { movedPx: Math.round(Math.hypot(p1.x - p0.x, p1.y - p0.y)) });
  let b1 = false, b2 = false, b2end = false;
  const open = () => page.evaluate(() => !!(window.npcWorldBubbles && window.npcWorldBubbles.says && [...window.npcWorldBubbles.says.values()].some(s => /Just send it\?/.test((s.pages || []).join(' ')))));
  while (Date.now() - t0 < 40000) {
    await bw.drain();
    if (!b1 && bw.seen.some(e => /done the inbox/i.test(e.text))) { b1 = true; mark('bark1_start'); }
    if (!b2 && bw.seen.some(e => /Pennine|Just send it\?/i.test(e.text))) { b2 = true; mark('bark2_start'); }
    if (b2 && !b2end && !(await open())) { b2end = true; mark('bark2_end'); break; }
    await sleep(100);
  }
  if (!b2end) { await stop(); throw new Error('barks missing'); }
  await sleep(300);
  // The view must open within 30 s of bark2_start. Talk to Graham with the shared helper.
  const gid = (await bridge.getState({ radius: 14 * 32, limit: 40 })).nearby.filter(n => n.kind === 'npc' && /graham/i.test(n.id)).map(n => n.id)[0] || 'kit_graham_whitfield';
  await bridge.moveToNear(gid, { timeoutMs: 15000 }).catch(() => {});
  await talkTo(page, bridge, mark, gid, /Graham/i);
  await css(page, COLUMN_CSS);
  let shown = false;
  for (let i = 0; i < 100 && !shown; i++) { shown = await page.evaluate(() => document.querySelectorAll('.person-chat-choice-button').length >= 3); if (!shown) await sleep(100); }
  if (!shown) { await stop(); throw new Error('three replies never listed'); }
  mark('chat-open');
  const line = await page.evaluate(() => (document.querySelector('.person-chat-dialogue-text') || {}).innerText || '');
  mark('line-shown', { text: line });
  const g0 = (await bridge.getState()).globals || {};
  const cb = await choiceBoxes(page);
  mark('choices-shown', { texts: cb.map(c => c.text) }); mark('choice-boxes', cb);
  const texts = cb.map(c => c.text.replace(/^\d\.\s*/, ''));
  if (g0.kit_ca13_send_choice !== 'asked' || !/Just send it\?/.test(line) || texts.length !== 3 || texts.some((t, i) => t !== CHOICES[i])) { await stop(); throw new Error('knot diverted: ' + JSON.stringify({ send_choice: g0.kit_ca13_send_choice, line, texts })); }
  const bar = await box(page, '.person-chat-caption-area'), port = await box(page, '.person-chat-portrait-section'), nm = await box(page, '.person-chat-speaker-name'), skip = await box(page, '.person-chat-continue-button');
  mark('bar-box', bar); mark('portrait-box', port); mark('name-label-box', nm); mark('skip-box', skip);
  mark('hidden', { skip });
  const stack = { top: Math.min(nm ? nm.y : 1e9, cb[0].y), bottom: Math.max(...cb.map(c => c.y + c.h)) };
  const out = cb.filter(c => c.x < 700 || c.x + c.w > 1220);
  mark('column-check', { stack, stackH: stack.bottom - stack.top, outside: out.map(c => c.text) });
  if (out.length || stack.bottom - stack.top > 400) { await stop(); throw new Error('column does not fit: ' + JSON.stringify({ stack, out })); }
  // ready: any audio of the question has ended (voice playing flag if exposed; else a measured settle)
  for (let i = 0; i < 80; i++) { const playing = await page.evaluate(() => [...document.querySelectorAll('audio')].some(a => !a.paused && !a.ended)); if (!playing) break; await sleep(100); }
  mark('ready'); mark('frame:list');
  const c2 = cb[1], c1 = cb[0];
  const centre = (c) => ({ x: Math.round(c.x + c.w / 2), y: Math.round(c.y + c.h / 2) });
  const rest = { x: 1250, y: centre(c2).y };
  await page.mouse.move(rest.x, rest.y, { steps: 4 });
  mark('pointer-rest', { rest }); mark('pointer-rest-xy', { rest, reply2: centre(c2), reply1: centre(c1) });
  await sleep(2180);
  mark('glide-start'); await glide(page, rest, centre(c2), 400);
  const hv = (i) => page.evaluate((k) => { const e = document.querySelectorAll('.person-chat-choice-button')[k]; if (!e) return null; const c = getComputedStyle(e); return { color: c.color, border: c.borderTopColor }; }, i);
  mark('hover2-start', await hv(1)); mark('frame:hover2'); await sleep(700);
  mark('hover2-end', await hv(1));
  await glide(page, centre(c2), centre(c1), 300);
  mark('hover-start', await hv(0)); mark('frame:hover'); await sleep(2320);
  await page.mouse.click(centre(c1).x, centre(c1).y); mark('choice-click');
  const tc = Date.now();
  let echo = false, rl = false;
  while (Date.now() - tc < 3000) {
    const s = await page.evaluate(() => ({ t: (document.querySelector('.person-chat-dialogue-text') || {}).innerText || '', sp: (document.querySelector('.person-chat-speaker-name') || {}).innerText || '' }));
    if (!echo && /Ring Pennine/.test(s.t)) { echo = true; mark('player-echo', s); }
    if (!rl && /Fair enough/.test(s.t)) { rl = true; mark('reply-line-shown', s); }
    await sleep(80);
  }
  mark('frame:after-click');
  const g1 = (await bridge.getState()).globals || {};
  mark('globals-end', { send_choice: g1.kit_ca13_send_choice });
  await stop(); mark('end');
}

export default (page, bridge, mark) => body(page, bridge, mark);
