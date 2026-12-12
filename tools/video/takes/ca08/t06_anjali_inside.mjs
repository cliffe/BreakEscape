// t06_anjali_inside: Anjali's not-caught branch. Script ca08_trailer_script_r6.md (FINAL), take t06_anjali_inside, feeds anjali_inside.
// Two ink lines play in a row: 2211702f "Left to run..." (8.05 s cached), then 477bf065 (reworded 12 Dec, was eaef20ca) "Whoever's got in knows colleagues won't question a trusted account. They keep using it until someone reports the click."
// (7.22 s, sentence pause at about 3.94 s). The shot uses that line only; the take sits through 2211702f first.
// Entry state (kit_key_caught and kit_caught stay unset: the not-caught branch; the line is ink-driven on talk, so --set is enough):
//   tools/video/takes/run-take.sh ca08_after_the_click t06_anjali_inside "--set kit_defend_done=true" "--hide-hud --zoom-step 1"
// Timeline: walk to Anjali (key legs), talk (the interact may need a retry), watch both lines. NO input from the chat opening until the eaef20ca audio start + 10.5 s, then close the chat
// (before the choice menu would be used; a menu-up mark shows if it appeared). The shot ends at audio start + 9.91 s, so the menu's first frames are outside it.
// Marks: player-sprite, walk-*, talk, frame:npc-portrait-up, a-left-start / a-left-end (2211702f), a-inside-audio-start / a-inside-audio-end (eaef20ca, the TTS manager's playing edges;
//   silencedetect on the trimmed audio gives the speech onsets: do that afterwards), tts-response, bar-geometry (at audio start + 0.19 s = in + 0.1 s, the shot's in is clip 0.085) with frame:bar-top,
//   menu-up (if shown), chat-closed, end.
import { sleep, prepare, walkToNpc, talkTo, closeBeforeMenu, watchSubtitles, watchTts, spriteCheck } from './_ca08.mjs';
import { watchVoice } from '../lib/lib.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }

export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark); const tw = watchTts(page, mark);
  const sw = await watchSubtitles(page, mark, [{ name: 'left-to-run-subtitle', re: /Left to run/i }, { name: 'inside-subtitle', re: /To whoever.s inside/i }]);
  await spriteCheck(page, mark);
  const g = (await bridge.getState()).globals || {};
  mark('globals-start', { kit_defend_done: g.kit_defend_done, kit_caught: g.kit_caught, kit_key_caught: g.kit_key_caught, kit_ca08_host_said: g.kit_ca08_host_said });
  if (!g.kit_defend_done || g.kit_caught || g.kit_key_caught) throw new Error('entry state is not the not-caught branch: ' + JSON.stringify(g));
  await sleep(800);
  await walkToNpc(bridge, 'anjali_rao', mark);
  await talkTo(page, bridge, mark, 'anjali_rao', /Anjali/i);
  // the voice watcher's start/end edges: poll the raw events so the start of eaef20ca is known at once (waitForLine resolves at the end)
  const evs = () => page.evaluate(() => (window.__voiceEvents || []).slice()).catch(() => []);
  const waitEv = async (type, re, timeoutMs) => { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { const e = (await evs()).find(x => x.type === type && re.test(x.text)); if (e) return e; await sleep(25); } return null; };
  const l1s = await waitEv('start', /Left to run|trusted account|Welcome|You reported|faster someone|That's both/i, 30000);
  if (!l1s) throw new Error('no line voiced; heard: ' + JSON.stringify((await evs()).map(e => e.text)));
  if (!/Left to run/i.test(l1s.text)) throw new Error('first line is not 2211702f "Left to run": ' + l1s.text);
  mark('a-left-start', { text: l1s.text.slice(0, 70) }, l1s.start);
  const l1e = await waitEv('end', /Left to run/i, 20000); if (l1e) mark('a-left-end', { durMs: l1e.durMs }, l1e.end);
  const l2s = await waitEv('start', /trusted account/i, 20000);
  if (!l2s) throw new Error('eaef20ca never started; heard: ' + JSON.stringify((await evs()).map(e => e.text)));
  mark('a-inside-audio-start', { text: l2s.text.slice(0, 70) }, l2s.start);
  // bar geometry at in + 0.1 s (in is clip 0.085, so audio start + 0.185)
  const wait = async (t) => { const w = t - Date.now(); if (w > 0) await sleep(w); };
  await wait(l2s.start + 190);
  const geo = await page.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { cls: String(e.className).slice(0, 60), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, bgImage: cs.backgroundImage.slice(0, 120), op: cs.opacity }; };
    const t = document.querySelector('.person-chat-dialogue-text'); const chain = []; for (let e = t; e && e !== document.body && chain.length < 7; e = e.parentElement) chain.push(box(e));
    const skip = [...document.querySelectorAll('button')].filter(b => b.offsetParent && /skip/i.test(b.innerText)).map(box);
    const spk = document.querySelector('.person-chat-speaker, .person-chat-name');
    return { text: t && (t.innerText || '').replace(/\s+/g, ' ').slice(0, 160), chain, skip, speaker: box(spk), speakerText: spk && spk.innerText };
  });
  mark('bar-geometry', geo); mark('frame:bar-top');
  const l2e = await waitEv('end', /trusted account/i, 20000);
  if (!l2e) throw new Error('eaef20ca never ended');
  mark('a-inside-audio-end', { durMs: l2e.durMs }, l2e.end);
  mark('subtitle-text-at-end', await page.evaluate(() => { const e = document.querySelector('.person-chat-dialogue-text'); return e && (e.innerText || '').replace(/\s+/g, ' '); }));
  // no input until audio start + 10.5 s, then close
  await wait(l2s.start + 10500);
  await sw.stop(); tw.stop();
  await vw.stop();
  await closeBeforeMenu(page, bridge, mark, 100);
  await sleep(1000); mark('end');
};
