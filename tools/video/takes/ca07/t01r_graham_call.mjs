// t01r_graham_call (retake of t01, r10 beats 1 and 10): the step-away call, one take for TWO shots. The hook is Graham's bark G1 "Ravinder's on the line, from his mobile."
// and the office shot is G2 "Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today. Go ahead?". Graham's world speech bubble is the game's own
// subtitle and stays ON (M11, M12): no stylesheet hides it. Kiosk opens on "Before the debrief", Look up, Graham speaks on his own beside his PC. NEVER click in the room, never
// open the chat, never examine the PC (the choice menu after G2 and a 45 s timer would answer). Recording stops at G2's audio end + 1.0 s (before the "!" ask cue, if it shows).
// Windows (set from silencedetect after the take): hook in = G1 speech start - 0.3 s, 2.949 s; office in = G2 speech start - 0.3 s, 7.163 s.
// Entry state (kit_quiet=true IS needed: G1's mapping is gated on it and --set does not fire the mapping that sets it; keep the percent under 85):
//   tools/video/takes/run-take.sh ca07_voice_ceo t01r_graham_call "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\",\"defend\"]} --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true" "--hide-hud --zoom-step 1"
// (the spec's BE_SPRITE is not set on this run: the player shows the default avatar)
// Marks: player-sprite, kiosk-open, look_up, bubble-start/end:kit_graham_whitfield (text), bark1_start, bark2_start, audio-start/end:kit_graham_whitfield (G1, G2), tts, bubble-geom (selector, box, pages),
//   bubble-check:g1 / g2 (the bubble visible at every 100 ms sample from audio start - 0.1 s to the window's out, one page, line in full), frame:g1, frame:g2, bubble-samples, end.
import { sleep, prepare, openKiosk, pressButton, waitButton, watchBubbles, checkSprite, watchTts, watchBarkAudio } from './_ca07.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_defend_done !== true) throw new Error('entry state wrong: kit_defend_done is not true');
  if (g.kit_quiet !== true) throw new Error('entry state wrong: kit_quiet is not true (G1 will not play); seed it with --set kit_quiet=true');
}

const GID = 'kit_graham_whitfield';
/** Samples Graham's bubble every 50 ms on the page's clock: the container's visibility, alpha, the say state's page, pages and shown text, and the container's screen bounds. */
const startSampler = (page) => page.evaluate((id) => {
  if (window.__bsample) return; const out = window.__bsamples = [];
  window.__bsample = setInterval(() => {
    try {
      const w = window.npcWorldBubbles; const bb = w && w.bubbles && w.bubbles.get(id); const st = w && w.says && w.says.get(id);
      const t = performance.timeOrigin + performance.now();
      if (!bb || !bb.box) { out.push({ t, has: false }); return; }
      const cam = bb.box.scene && bb.box.scene.cameras && bb.box.scene.cameras.main; let b = null;
      try { const g = bb.box.getBounds(); b = cam ? [Math.round((g.x - cam.worldView.x) * cam.zoom), Math.round((g.y - cam.worldView.y) * cam.zoom), Math.round(g.width * cam.zoom), Math.round(g.height * cam.zoom)] : [g.x, g.y, g.width, g.height]; } catch (_) {}
      out.push({ t, has: true, vis: !!bb.box.visible, a: bb.box.alpha, says: !!st, page: st ? st.page : null, pages: st ? (st.pages || []).length : null, text: st ? (st.pages || [])[st.page] : null, b });
    } catch (_) {}
  }, 50);
}, GID);

export default async (page, bridge, mark) => {
  const bw = await watchBubbles(page, mark);
  const aw = await watchBarkAudio(page, mark);
  const tw = watchTts(page, mark);
  await checkSprite(page, mark);
  await startSampler(page);
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitSel(page, '.epr-look-up', 10000))) throw new Error('step-away panel never showed');
  await sleep(1000);
  const g0 = (await bridge.getState()).globals || {};
  mark('globals-before-look-up', { kit_quiet: g0.kit_quiet, kit_ca07_out: g0.kit_ca07_out, kit_ca07_there: g0.kit_ca07_there });
  mark('look_up'); await pressSel(page, '.epr-look-up');
  const t0 = Date.now(); let b1 = false, b2 = false, chat = false, next = 2, geom = false, g2end = 0;
  const audio = () => page.evaluate((id) => (window.__audioEvents || []).filter(e => e.npc === id), GID);
  while (Date.now() - t0 < 45000) {
    const el = (Date.now() - t0) / 1000;
    await bw.drain();
    if (!b1 && bw.seen.some(e => /on the line/i.test(e.text))) { b1 = true; mark('bark1_start'); }
    if (!b2 && bw.seen.some(e => /Ashcarr|Go ahead\?/i.test(e.text))) { b2 = true; mark('bark2_start'); }
    const ev = await audio(); const ends = ev.filter(e => e.type === 'end').length, starts = ev.filter(e => e.type === 'start').length;
    if (!geom && b1) { geom = true; mark('bubble-geom', { selector: 'Phaser container npcWorldBubbles.bubbles.get(kit_graham_whitfield).box (world speech bubble, canvas)', last: (await page.evaluate(() => (window.__bsamples || []).filter(s => s.has && s.vis).slice(-1)[0] || null)) }); }
    if (starts >= 2 && ends >= 2) { g2end = Date.now(); break; }
    const st = await bridge.getState();
    if (!chat && (st.dialogue || st.interactionMenu || st.activeMinigame)) { chat = true; mark('person-chat-opened', { dialogue: !!st.dialogue, menu: !!st.interactionMenu, minigame: !!st.activeMinigame }); }
    if (el >= next) { mark('frame:t+' + next); next += 2; }
    await sleep(100);
  }
  if (!b1 || !b2 || !g2end) { await bw.stop(); await aw.stop(); tw.stop(); throw new Error('barks missing: bark1 ' + b1 + ' bark2 ' + b2 + ' g2 audio end ' + !!g2end); }
  await sleep(1000); mark('frame:end'); mark('end');
  await bw.drain(); await aw.drain();
  const ev = await audio();
  const starts = ev.filter(e => e.type === 'start'), ends = ev.filter(e => e.type === 'end');
  const S = await page.evaluate(() => window.__bsamples || []);
  mark('bubble-samples', { n: S.length, sample: S.filter((s, i) => i % 10 === 0).map(s => [Math.round(s.t % 1e6), s.has ? (s.vis ? 1 : 0) : -1, s.page, s.pages]) });
  const check = (name, st, outAfter, re) => {
    const lo = st.t - 100, hi = st.t + outAfter;
    const win = S.filter(s => s.t >= lo && s.t <= hi);
    const bad = win.filter(s => !(s.has && s.vis && s.a > 0.9 && s.says && re.test(s.text || '') && s.pages === 1));
    const first = win.find(s => s.has && s.vis);
    mark('bubble-check:' + name, { audioStart: st.t, from: lo, to: hi, samples: win.length, bad: bad.length, badSample: bad[0] || null, pages: first && first.pages, text: first && first.text, box: first && first.b });
    if (bad.length || win.length < 5) mark('bubble-check-FAIL:' + name, { bad: bad.length, n: win.length });   // recorded, not thrown: the take survives and the in-point is judged from the marks
  };
  try {
    if (starts.length < 2) throw new Error('audio starts: ' + starts.length);
    mark('audio-lens', { g1: [starts[0].dur, ends[0] && ends[0].cur], g2: [starts[1].dur, ends[1] && ends[1].cur] });
    check('g1', starts[0], 3000, /on the line/i);
    check('g2', starts[1], 7200, /Ashcarr|Go ahead\?/i);
  } finally { await aw.stop(); await bw.stop(); tw.stop(); }
  const g1 = (await bridge.getState()).globals || {};
  mark('globals-end', { kit_quiet: g1.kit_quiet, kit_ca07_out: g1.kit_ca07_out, kit_ca07_there: g1.kit_ca07_there, asked: g1.kit_ca07_asked, call_choice: g1.kit_ca07_call_choice });
  await page.evaluate(() => { clearInterval(window.__bsample); }).catch(() => {});
};
