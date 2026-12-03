// t05r_lorna_question: the lorna shot (script r2). As t05_lorna_reset (open the kiosk on "Before the debrief", hold 0.8 s, press Look up; L1 "Fenlow have made me reset my password after this morning."),
// but her world bubble stays ON and the take keeps recording through the :1065 bark "Kept my old one, changed the season. One less thing to remember. That'll do, won't it?" (fired 5.5 s after
// kit_ca18_there; whenPerceivable, so the player stays in Lorna's room, the kiosk closed by Look up) plus 2.0 s. The same delay fires the ask cue: the pixel-art "!" over her head and the toast
// "Lorna Easton is asking you something" (6 s). Both are kept. Her bubble is never clicked (targetKnot ca18_reset). Entry state as t05 (kit_quiet seeded; reset_choice '' and done unset are asserted):
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca18 t05r_lorna_question --set 'episode_e18_credential_attacks_at_scale_state={"done":["brief","osint","guess","flip","defend"]}' \
//     --set episode_e18_credential_attacks_at_scale_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e18_credential_attacks_at_scale_defend_percent=60 --set kit_quiet=true "" "--hide-hud --zoom-step 1"
// Marks: player-sprite, kiosk-open, panel-hold, press, bubble-start/end (text), l1_bubble, l1_audio_start/end, l2_bubble (full text, pages), l2_audio_start/end (the game's audio edge), toast-seen (text), marker-check,
//   bubble-pages (whether the bubble text shows the whole line at once), tts, globals-end, end; frame:* stills (l2 bubble, ask cue, toast).
import { sleep, prepare, openKiosk, pressButton, waitButton, buttons, watchBubbles, checkSprite, watchTts, watchBarkAudio, addCss } from './_ca18.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';

export const makeSetup = (narrow) => async (page, bridge) => {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_defend_done !== true || g.kit_quiet !== true) throw new Error('entry state wrong: ' + JSON.stringify({ d: g.kit_defend_done, q: g.kit_quiet }));
  if ((g.kit_ca18_reset_choice ?? '') !== '' || g.kit_ca18_done || g.kit_ca18_asked) throw new Error('entry state wrong for :1065: ' + JSON.stringify({ rc: g.kit_ca18_reset_choice, done: g.kit_ca18_done, asked: g.kit_ca18_asked }));
  if (narrow) await addCss(page, `.epr-kiosk-bezel { max-width: 560px !important; }`);
  await sleep(300);
};
export const makeRun = (narrow) => async (page, bridge, mark) => {
  const bw = await watchBubbles(page, mark); const aw = await watchBarkAudio(page, mark); const tw = await watchTts(page, mark);
  await checkSprite(page, mark);
  await openKiosk(page, bridge, mark); mark('kiosk-open');
  if (!(await waitSel(page, '.epr-look-up', 10000))) throw new Error('step-away panel never showed; buttons: ' + JSON.stringify(await buttons(page)));
  mark('panel-hold', { buttons: await buttons(page) }); mark('frame:panel'); await sleep(800);
  mark('press'); await pressSel(page, '.epr-look-up');
  const t0 = Date.now(); let l1b = null, l2b = null, l2s = null, l2e = null, toast = null, stopAt = null, shots = {};
  const isL2 = (t) => /Kept my old one|changed the season|That'll do/i.test(t.replace(/\s+/g, ' '));
  while (Date.now() - t0 < 40000) {
    await bw.drain();
    if (!l1b) { const e = bw.seen.find(e => /reset my password/i.test(e.text.replace(/\s+/g, ' '))); if (e) { l1b = e.t; mark('l1_bubble', { text: e.text }, e.t); } }
    if (!l2b) { const e = bw.seen.find(e => isL2(e.text)); if (e) { l2b = e.t; mark('l2_bubble', { text: e.text }, e.t); mark('frame:l2-bubble'); } }
    const evs = await page.evaluate(() => (window.__audioEvents || []).filter(e => e.npc === 'kit_lorna_easton')).catch(() => []);
    const starts = evs.filter(e => e.type === 'start'), ends = evs.filter(e => e.type === 'end');
    if (starts[0] && !shots.l1s) { shots.l1s = 1; mark('l1_audio_start', { dur: starts[0].dur }, starts[0].t); }
    if (ends[0] && !shots.l1e) { shots.l1e = 1; mark('l1_audio_end', { cur: ends[0].cur }, ends[0].t); }
    if (starts[1] && !l2s) { l2s = starts[1].t; mark('l2_audio_start', { dur: starts[1].dur }, l2s); mark('frame:l2-audio'); }
    if (ends[1] && !l2e) { l2e = ends[1].t; mark('l2_audio_end', { cur: ends[1].cur, dur: ends[1].dur }, l2e); stopAt = Date.now(); }
    if (!toast) { const tx = await page.evaluate(() => { const m = document.body.innerText.match(/[A-Za-z ]+ is asking you something/); return m ? m[0].trim() : null; }).catch(() => null); if (tx) { toast = tx; mark('toast-seen', { text: tx }); mark('frame:toast'); } }
    if (l2s && !shots.cue) { shots.cue = 1; mark('frame:ask-cue'); }
    if (stopAt && Date.now() - stopAt > 2300) break;
    await sleep(40);
  }
  await bw.drain(); await aw.drain();
  if (!l1b || !l2b || !l2s || !l2e) { await bw.stop(); await aw.stop(); await tw.stop(); throw new Error('bark chain incomplete: ' + JSON.stringify({ l1b: !!l1b, l2b: !!l2b, l2s: !!l2s, l2e: !!l2e })); }
  const l2 = bw.seen.filter(e => isL2(e.text));
  mark('bubble-pages', { variants: l2.map(e => e.text), whole: l2.some(e => /That'll do, won't it/.test(e.text) && /Kept my old one/.test(e.text)) });
  mark('lead', { l2BubbleToAudio: +((l2s - l2b) / 1000).toFixed(2), l2Dur: +((l2e - l2s) / 1000).toFixed(2) });
  await aw.stop(); await bw.stop(); await tw.stop();
  mark('tts', { all: tw.all.map(l => ({ text: String(l.text).slice(0, 60), status: l.status, bytes: l.bytes })) });
  const g1 = (await bridge.getState()).globals || {};
  mark('globals-end', { kit_quiet: g1.kit_quiet, out: g1.kit_ca18_out, there: g1.kit_ca18_there, asked: g1.kit_ca18_asked, choice: g1.kit_ca18_reset_choice });
  mark('end');
};
export const setup = makeSetup(false);
export default makeRun(false);
