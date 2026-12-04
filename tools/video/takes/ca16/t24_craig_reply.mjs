// t24_craig_reply: shot "cooler" (script r4 row 10, take t24, 8.005 s): the conversation view at the cooler. Craig's name label and his voiced question "She'd know, wouldn't she? What do you reckon?",
// then the three replies in a 520 px column (x 700-1220, as ca13 t09_graham_reply). The pointer rests on the tempting third reply ("No idea. Anyway, how's your week?"), glides to the safe first reply
// ("If you're worried about something, take it to your manager. Not the cooler.") and clicks it. The take ends 0.9 s after the click, before Craig answers.
// Entry (direct path, one visit): corner world beat after `play`, press "Go out to the office", enterRoom open_plan, stand at the cooler; the exchange (ink ca16_cooler_talk) plays, line 5 fires Craig's ask 6 s
// later (erb ca16_craig_asked_l5); talk to Craig, knot ca16_turn. If the exchange did not start in time the pre-exchange ask fires first (ca16_craig_asked_pre): the take THROWS, retake on a fresh game.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t24_craig_reply \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"play\"]} --set kit_quiet=true" "--hide-hud --zoom-step 1"
// Timeline in the shot (V = time the question line is shown; the shot starts at V-0.3): hover_tempting V+3.3, hover_safe (arrived) V+4.6, click V+6.8, end V+7.705 (= click + 0.905). The edit trims in at V-0.3.
// Marks: look_up, entered, exchange_start (line 1, Craig; the t20 trim sits here), line5 (Sofia "And don't go reading anything into that."), ask_fired, talk, ask_line_shown (V), ask_audio (voice event if any),
//   replies_on, column-check, frame:question/replies/hover_tempting/hover_safe/click, hover_tempting, hover_safe, click, player_echo, next_line (Craig's answer text; gap logged), end.
// Audio: the keyless server has no TTS, so no clip plays. The edit lays the cached clip aa13cbbb*.mp3 (2.568 s) at ask_line_shown (V), and Craig's answer audio is NOT used (cut before it).
// A keyed server logs which clip plays (ask_audio, tts-response); a keyless run notes 'no voice events'.
import { sleep, prepare, openKiosk, buttons, spriteCheck, talkTo, watchVoice, watchTts2 } from './_ca16.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';
import { setPlayerName } from '../lib/lib.mjs';

export const COLUMN_CSS = `.person-chat-continue-button { visibility: hidden !important; }
.person-chat-caption-content { flex-direction: column !important; align-items: stretch !important; flex-wrap: nowrap !important; justify-content: flex-end !important; width: 520px !important; max-width: 520px !important; margin-left: auto !important; margin-right: auto !important; box-sizing: border-box !important; gap: 10px !important; }
.person-chat-talk-right, .person-chat-controls-area, .person-chat-choices-container, .person-chat-dialogue-box { flex: none !important; width: 520px !important; max-width: 520px !important; min-width: 0 !important; box-sizing: border-box !important; }`;
const CHOICES = ["If you're worried about something, take it to your manager. Not the cooler.", "Yeah, I'd heard that too.", "No idea. Anyway, how's your week?"];
const ASK = /She'd know, wouldn't she\? What do you reckon\?/;
const T_HOVER_TEMPT = 3300, T_ARRIVE_SAFE = 4600, T_CLICK = 6800, T_END = 7705, GLIDE_BACK_MS = 400;

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.ca16_w2_live === true || g.ca16_craig_asked === true) throw new Error('entry state wrong: corner beat already live or Craig already asked; retake on a fresh game');
}

const choiceBoxes = (page) => page.evaluate(() => [...document.querySelectorAll('.person-chat-choice-button')].map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { text: e.textContent.trim(), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), color: c.color, border: c.borderTopColor, font: c.fontSize }; }));
const hv = (page, i) => page.evaluate((k) => { const e = document.querySelectorAll('.person-chat-choice-button')[k]; if (!e) return null; const c = getComputedStyle(e); return { color: c.color, border: c.borderTopColor }; }, i);
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vis: getComputedStyle(e).visibility }; }, sel);
async function glide(page, from, to, ms) {
  const n = Math.max(10, Math.round(ms / 25)); const t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const u = i / n, e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    const wait = t0 + (ms * i) / n - Date.now(); if (wait > 0) await sleep(wait);
  }
}

export async function run(page, bridge, mark) {
  await spriteCheck(page, mark);
  await setPlayerName(page, mark);
  const tw = watchTts2(page, mark); const vw = await watchVoice(page, mark);
  const stop = async () => { tw.stop(); await vw.stop().catch(() => {}); await page.evaluate(() => clearInterval(window.__chw)).catch(() => {}); };
  const fail = async (msg) => { await stop(); throw new Error(msg); };
  const globals = async () => (await bridge.getState()).globals || {};
  await openKiosk(page, bridge, mark);
  if (!(await waitSel(page, '.epr-look-up', 10000))) await fail('step-away panel never showed; buttons ' + JSON.stringify(await buttons(page)));
  await sleep(500);
  mark('look_up'); await pressSel(page, '.epr-look-up'); await sleep(1500);
  const r = await bridge.enterRoom('open_plan', { timeoutMs: 40000 });
  const tEnter = Date.now(); mark('entered', { ok: r && r.ok !== false });
  const mv = await bridge.moveToNear('ca16_op_cooler', { timeoutMs: 30000 }).catch(e => ({ err: String(e).slice(0, 120) }));
  mark('at-cooler', { mv: JSON.stringify(mv).slice(0, 120), player: (await bridge.getState()).player });
  // Exchange lines are chatter: npcWorldBubbles.chatterShown (npc -> line). Page clock, 30 ms.
  await page.evaluate(() => { window.__ch = []; const o = new Map(); window.__chw = setInterval(() => { const wb = window.npcWorldBubbles; if (!wb) return; const ep = performance.timeOrigin + performance.now(); for (const [id, l] of wb.chatterShown) if (o.get(id) !== l) { if (o.has(id)) window.__ch.push({ t: ep, type: 'end', id, l: o.get(id) }); o.set(id, l); window.__ch.push({ t: ep, type: 'start', id, l }); } for (const id of [...o.keys()]) if (!wb.chatterShown.has(id)) { window.__ch.push({ t: ep, type: 'end', id, l: o.get(id) }); o.delete(id); } }, 30); });
  const chat = () => page.evaluate(() => (window.__ch || []).slice()).catch(() => []);
  let l1 = null, l5 = null, fired = false;
  while (Date.now() - tEnter < 70000 && !fired) {
    if (!l1 && Date.now() - tEnter > 30000) await fail('exchange line 1 not shown within 30 s of entering (pre-exchange ask would fire); retake on a fresh game');
    const g = await globals();
    if (g.ca16_craig_asked_pre) await fail('ca16_craig_asked_pre: the exchange did not start in time (pre-exchange ask fired); retake on a fresh game');
    const evs = await chat();
    if (!l1) { const e = evs.find(x => x.type === 'start' && /Ross and Samira, both in with HR\./.test(x.l)); if (e) { l1 = e; mark('exchange_start', { id: e.id, plusEnterS: +((e.t - tEnter) / 1000).toFixed(2) }, e.t); } }
    if (!l5) { const e = evs.find(x => x.type === 'start' && /go reading anything into that/.test(x.l)); if (e) { l5 = e; mark('line5', { id: e.id, text: e.l }, e.t); } }
    if (g.ca16_craig_asked_l5) { fired = true; mark('ask_fired', { plusLine5S: l5 ? +((Date.now() - l5.t) / 1000).toFixed(2) : null }); }
    if (!fired) await sleep(40);
  }
  if (!fired) await fail('ca16_craig_asked_l5 never set within 70 s of entering; retake on a fresh game');
  if (!l1 || !l5) mark('warn', { note: 'ask fired but a chatter mark was missed', l1: !!l1, l5: !!l5 });
  // The ask cue opens the conversation by itself about 1 s after the bark fires (portrait up, voice starts). Wait for it; talk to Craig only if it did not open.
  let opened = false;
  for (let i = 0; i < 60 && !opened; i++) { opened = await page.evaluate(() => { const e = document.querySelector('.person-chat-dialogue-text'); return !!(e && e.offsetParent); }); if (!opened) await sleep(40); }
  mark('cue_opened', { opened });
  if (!opened) {
    const craig = (await bridge.getState({ radius: 14 * 32, limit: 40 })).nearby.filter(n => n.kind === 'npc' && /craig/i.test(n.id)).map(n => n.id)[0] || 'craig_pickering';
    await bridge.moveToNear(craig, { timeoutMs: 15000 }).catch(() => {});
    await talkTo(page, bridge, mark, craig, /Craig/i);
  }
  await page.addStyleTag({ content: COLUMN_CSS });
  // V: the question line is on screen; its voice start (if any) is the better anchor
  let tV = 0, line = '';
  for (let i = 0; i < 100 && !tV; i++) { line = await page.evaluate(() => (document.querySelector('.person-chat-dialogue-text') || {}).innerText || ''); if (ASK.test(line)) tV = Date.now(); else await sleep(30); }
  if (!tV) await fail('the question line never showed; got ' + JSON.stringify(line));
  const ve = await page.evaluate(() => (window.__voiceEvents || []).filter(e => e.type === 'start').slice(-1)[0] || null);
  const voiced = !!(ve && ASK.test(ve.text || ''));
  if (voiced) tV = Math.round(ve.start);
  mark('ask_line_shown', { text: line.trim(), voiced }, tV); mark('frame:question');
  const keepOut = () => page.evaluate(() => (document.body.innerText.match(/Break Escape|debrief|replay|score|verdict|tally|Correct|Wrong/i) || [null])[0]);
  { const k = await keepOut(); if (k) await fail('keep-out text on screen: ' + k); }
  mark('ask_audio', { voiced, text: voiced ? ve.text : null, note: voiced ? 'cached clip played on the keyless server; V is its start' : 'no voice event: edit lays aa13cbbb at ask_line_shown' }, tV);
  const at = (ms) => { const w = tV + ms - Date.now(); return w > 0 ? sleep(w) : null; };
  // replies on
  let shown = false, tR = 0;
  for (let i = 0; i < 150 && !shown; i++) { shown = await page.evaluate(() => document.querySelectorAll('.person-chat-choice-button').length >= 3); if (!shown) await sleep(30); else tR = Date.now(); }
  if (!shown) await fail('three replies never listed');
  mark('replies_on', { plusVS: +((tR - tV) / 1000).toFixed(2) });
  if (tR - tV > 3200) await fail('replies on screen ' + ((tR - tV) / 1000).toFixed(2) + ' s after the question starts (limit 3.2 s; hover is due at 3.3 s); machine too loaded, retake');
  const cb = await choiceBoxes(page);
  const texts = cb.map(c => c.text.replace(/^\d\.\s*/, ''));
  const g0 = await globals();
  if (texts.length !== 3 || texts.some((t, i) => t !== CHOICES[i]) || !g0.ca16_craig_asked_l5 || g0.ca16_craig_asked_pre) await fail('knot diverted: ' + JSON.stringify({ texts, l5: g0.ca16_craig_asked_l5, pre: g0.ca16_craig_asked_pre }));
  mark('choice-boxes', cb);
  mark('name-label-box', await box(page, '.person-chat-speaker-name')); mark('bar-box', await box(page, '.person-chat-caption-area')); mark('portrait-box', await box(page, '.person-chat-portrait-section'));
  const stack = { top: Math.min((await box(page, '.person-chat-speaker-name') || { y: 1e9 }).y, cb[0].y), bottom: Math.max(...cb.map(c => c.y + c.h)) };
  const out = cb.filter(c => c.x < 700 || c.x + c.w > 1220);
  mark('column-check', { stack, stackH: stack.bottom - stack.top, outside: out.map(c => c.text) });
  if (out.length || stack.bottom - stack.top > 400) await fail('column does not fit: ' + JSON.stringify({ stack, out }));
  const centre = (c) => ({ x: Math.round(c.x + c.w / 2), y: Math.round(c.y + c.h / 2) });
  const safe = cb[0], tempt = cb[2];
  const rest = { x: 1250, y: centre(tempt).y };
  await page.mouse.move(rest.x, rest.y, { steps: 4 });
  mark('pointer-rest', { rest, safe: centre(safe), tempt: centre(tempt) });
  mark('frame:replies');
  await at(Math.max(T_HOVER_TEMPT, tR - tV + 100));
  await page.mouse.move(centre(tempt).x, centre(tempt).y, { steps: 6 });
  mark('hover_tempting', { style: await hv(page, 2), plusVS: +((Date.now() - tV) / 1000).toFixed(2) }); mark('frame:hover_tempting');
  await at(T_ARRIVE_SAFE - GLIDE_BACK_MS);
  await glide(page, centre(tempt), centre(safe), GLIDE_BACK_MS);
  if (Date.now() - tV > T_ARRIVE_SAFE + 150) await fail('timeline slipped before hover_safe: ' + (Date.now() - tV) + ' ms'); mark('hover_safe', { style: await hv(page, 0), plusVS: +((Date.now() - tV) / 1000).toFixed(2) }); mark('frame:hover_safe');
  await at(T_CLICK);
  const tc = Date.now();
  await page.mouse.click(centre(safe).x, centre(safe).y); mark('click', { plusVS: +((tc - tV) / 1000).toFixed(2) }); mark('frame:click');
  let echo = false, nl = false, gap = null, endMarked = false;
  while (Date.now() - tV < T_END + 3000) {
    const s = await page.evaluate(() => ({ t: (document.querySelector('.person-chat-dialogue-text') || {}).innerText || '', sp: (document.querySelector('.person-chat-speaker-name') || {}).innerText || '' }));
    if (!echo && /take it to your manager/.test(s.t)) { echo = true; mark('player_echo', { ...s, plusClickS: +((Date.now() - tc) / 1000).toFixed(2) }); }
    if (!nl && /Fair enough/.test(s.t)) { nl = true; gap = (Date.now() - tc) / 1000; mark('next_line', { ...s, gapClickS: +gap.toFixed(2), ok: gap >= 0.9 }); }
    if (!endMarked && Date.now() - tV >= T_END) { endMarked = true; mark('frame:end'); mark('end', {}, tV + T_END); }
    await sleep(40);
  }
  if (!endMarked) { const w = tV + T_END - Date.now(); if (w > 0) await sleep(w); mark('frame:end'); mark('end', {}, tV + T_END); }
  const g1 = await globals();
  mark('keepout-end', { hit: await keepOut() });
  mark('globals-end', { choice: g1.ca16_craig_choice, asked_pre: g1.ca16_craig_asked_pre });
  if (nl && gap < 0.9) mark('warn', { note: 'Craig answer text showed ' + gap.toFixed(2) + ' s after click (under 0.9 s); the edit cuts at click + 0.905 so the answer text must stay out of frame' });
  mark('tts', { calls: tw.log.map(l => [l.status, l.bytes, l.text.slice(0, 40)]) });
  await stop();
}

export default (page, bridge, mark) => run(page, bridge, mark);
