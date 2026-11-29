// probe_anjali: DRY PROBE (not a take) for the ca08 r2 script's t06_anjali_inside. PROBE_MODE=set (default): game created with --set kit_defend_done=true; walk to Anjali, talk,
// watch the two not-caught lines (2211702f "Left to run...", then eaef20ca "To whoever's inside..."), subtitle and audio edges, tts answers, a frame at the eaef onset.
// PROBE_MODE=write: fresh game with no flags; with the kiosk closed, window.stateSync.writeGlobal('kit_defend_done', true) from page.evaluate, watch 6 s for any bark/bubble/TTS
// (the claim to test: the line is ink-driven on talk, so nothing fires), then talk as in set mode.
import { sleep, prepare, walkToNpc, talkTo, closeBeforeMenu, watchSubtitles, watchTts, watchBubbles, watchBarkAudio } from './_ca08.mjs';
import { watchVoice } from '../lib/lib.mjs';
const MODE = process.env.PROBE_MODE || 'set';
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark); const tw = watchTts(page, mark); const bw = await watchBubbles(page, mark); const aw = await watchBarkAudio(page, mark);
  const sw = await watchSubtitles(page, mark, [{ name: 'left-to-run-subtitle', re: /Left to run/i }, { name: 'inside-subtitle', re: /To whoever.s inside/i }]);
  const g0 = (await bridge.getState()).globals || {};
  mark('globals-start', { kit_defend_done: g0.kit_defend_done, kit_caught: g0.kit_caught, kit_key_caught: g0.kit_key_caught, kit_ca08_host_said: g0.kit_ca08_host_said });
  if (MODE === 'write') {
    mark('write-global-start');
    const r = await page.evaluate(() => { try { window.stateSync.writeGlobal('kit_defend_done', true); return 'ok'; } catch (e) { return String(e); } });
    mark('write-global-done', { r });
    for (let i = 0; i < 40; i++) { await bw.drain(); await aw.drain(); await sleep(150); }
    mark('after-write-6s', { tts: tw.log, bubbles: bw.seen, globals: { kit_defend_done: ((await bridge.getState()).globals || {}).kit_defend_done } });
    mark('frame:after-write');
  }
  await walkToNpc(bridge, 'anjali_rao', mark);
  await talkTo(page, bridge, mark, 'anjali_rao', /Anjali/i);
  const l1 = await vw.waitForLine(/Left to run|trusted account|Welcome|You reported|faster someone|That's both/i, 30000);
  mark('first-line-heard', { text: l1 && l1.text, start: l1 && l1.start, durMs: l1 && l1.durMs });
  const l2 = await vw.waitForLine(/trusted account/i, 40000);
  if (l2) { mark('frame:eaef-playing'); }
  mark('second-line-heard', { text: l2 && l2.text, durMs: l2 && l2.durMs });
  await sleep(300);
  mark('subtitle-box', await page.evaluate(() => { const e = document.querySelector('.person-chat-dialogue-text'); const r = e && e.getBoundingClientRect(); return { text: e && e.innerText, box: r && [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], portrait: !!document.querySelector('.person-chat-portrait, .person-chat-npc-portrait, [class*=portrait]') }; }));
  await vw.drain(); await sw.stop(); tw.stop(); await bw.stop(); await aw.stop(); vw.stop && await vw.stop();
  mark('tts-voiced', tw.log);
  await closeBeforeMenu(page, bridge, mark);
  await sleep(500); mark('end');
};
