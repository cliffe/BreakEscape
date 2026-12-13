// t06b_anjali_endline (r6 retake of t06: the old walk ended with the player's sprite overlapping Anjali; this one stops beside her, upper left, 36 px off, and talks through the bridge). Original header follows.
// t06_anjali_endline (r6, new): the office shot. Anjali's H2 first sentence "We've had a few callers pushing for password resets this week." (3c70d445, the ca03_helpdesk_reset/ render, 5.136 s;
// speech 0.29 to 3.32 s, sentence 2 "Worth a second look." never heard: the edit cuts at speech onset + 3.29). In the world view Anjali is in view for 1.5 to 2.0 s with Darren's bark audio muted and his bubble
// hidden (as t05), then the player walks to her and talks (as t01 with npc kit_anjali_rao). The chat runs past her second sentence, then closes before any menu.
// Take CSS: .pretext-tell, .ib-infl-change, .se-chat-header, #continue-button (the Skip [SPACE] button) and .person-chat-choice-button are visibility:hidden. Nothing sets a game global; BE_SPRITE=female_office_worker_v2 is set at the run (owner's own sprite never appears).
// Entry state (fresh game, kiosk never touched; kit_key_caught unset):
//   FOOTAGE_ROOT=~/video-takes-local BE_PORT=3456 BE_DISPLAY=<n> tools/video/takes/run-take.sh ca03_helpdesk_reset t06_anjali_endline "--set kit_defend_done=true --set kit_attack_done=true" "--hide-hud --zoom-step 1"
// Marks: cam-lift, world_view_start, player_sprite, walk-start, leg:*, walk_end, frame:npc-portrait-up (= portrait up), vs (= voice start), speech_start (= vs, the voice event), sentence1_end (est vs + 3.44), line2_start (est vs + 3.92),
//   bar-box / anjali-box / npc-icons (measured at the chat's first frames), tts-response, line_end, chat-closed, end; frame:* at world start, arrival, portrait up, +1.0, +3.4 and after the line.
import { sleep, prepare, spriteCheck, walkToNpc, keyLegs, talkTo, closeBeforeMenu, watchSubtitles, watchTts2 as watchTts, addCss } from './_ca03.mjs';
import { watchVoice, setPlayerName } from '../lib/lib.mjs';
import { stopFollow, camState } from '../lib/camlib.mjs';
import { waitVoiceStart } from '../ca16/_ca16.mjs';

const CSS = '.pretext-tell, .ib-infl-change, .se-chat-header, #continue-button, .person-chat-choice-button { visibility: hidden !important; }';
const MUTE_ID = 'darren_price';

export async function setup(page, bridge) {
  await prepare(page, bridge); await sleep(300);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_defend_done !== true || g.kit_caught === true || g.kit_key_caught === true) throw new Error('entry state wrong: ' + JSON.stringify({ d: g.kit_defend_done, c: g.kit_caught, k: g.kit_key_caught }));
}

// Silence Darren's bark and hide his bubble (output only; the game state is untouched), as t05 does.
async function muteDarren(page) {
  await page.evaluate((id) => {
    if (window.__muteDarren) return;
    window.__muteDarren = setInterval(() => {
      try {
        const m = window.barkSystem && window.barkSystem.ttsManagers; const mgr = m && m.get(id);
        if (mgr && mgr.audio) { mgr.audio.muted = true; mgr.audio.volume = 0; }
        const bb = window.npcWorldBubbles && window.npcWorldBubbles.bubbles && window.npcWorldBubbles.bubbles.get(id);
        if (bb && bb.box && !bb.box.__hid) { bb.box.__hid = true; const orig = bb.box.setVisible.bind(bb.box); bb.box.setVisible = () => orig(false); bb.box.setVisible(false); }
      } catch (_) {}
    }, 5);
  }, MUTE_ID);
}

const boxes = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { cls: String(e.className).slice(0, 60), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: cs.visibility, fs: cs.fontSize, text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 120) }; }), sel);

export default async (page, bridge, mark) => {
  await setPlayerName(page, mark);
  await muteDarren(page); mark('darren-muted-on');
  const vw = await watchVoice(page, mark); const tw = watchTts(page, mark);
  const sw = await watchSubtitles(page, mark, [{ name: 'sub-start', re: /callers pushing/i }, { name: 'sub-any', re: /./ }]);
  await spriteCheck(page, mark);
  // Framing: the room's top wall decor was cut off at y0. Freeze the camera and lift it (BE_CAM_UP px, default 40) so the whole room shows; the walk stays inside the room.
  const camUp = Number(process.env.BE_CAM_UP || 40);
  await stopFollow(page);
  const cam0 = await camState(page);
  const cam1 = await page.evaluate((up) => { const g = window.game; const sc = (g && g.cameras && g.cameras.main) ? g : g.scene.scenes[0]; const c = sc.cameras.main; if (c.removeBounds) c.removeBounds(); c.scrollY -= up; return { scrollX: c.scrollX, scrollY: c.scrollY }; }, camUp);
  mark('cam-lift', { camUp, before: cam0 && { x: cam0.scrollX, y: cam0.scrollY }, after: cam1 });
  mark('world_view_start'); mark('frame:world_start');
  mark('player_sprite'); await sleep(1700); // Anjali in view for 1.5 to 2.0 s before the walk
  mark('frame:world_pre_walk', { npcIcons: await boxes(page, '[class*=ambient], [class*=thought], [class*=bubble]') });
  { // stop beside her (upper left) instead of walking through her to the tile below
    const find = async () => (await bridge.getState({ radius: 14 * 32, limit: 40 })).nearby.find(n => n.kind === 'npc' && n.id === 'kit_anjali_rao');
    const n = await find(); if (!n) throw new Error('anjali not found');
    mark('walk-start', { npc: 'kit_anjali_rao', x: Math.round(n.x), y: Math.round(n.y), player: (await bridge.getState()).player });
    await keyLegs(bridge, [['right', n.x - Number(process.env.BE_STOP_DX || 40)], ['down', n.y - Number(process.env.BE_STOP_DY || 12)]], 150, mark);
    const m = await find(); mark('walk-end', { inRange: m && m.inRange, distance: m && Math.round(m.distance), player: (await bridge.getState()).player });
  }
  mark('walk_end'); mark('frame:world_arrived');
  await addCss(page, CSS); // before the chat opens, so no Skip or choice button shows in any frame
  await talkTo(page, bridge, mark, 'kit_anjali_rao', /Anjali/i);
  // portrait_up = the 'frame:npc-portrait-up' mark talkTo already made (the portrait replacing the player's), not a later call.
  const l = await waitVoiceStart(page, /./, 20000);
  if (!l) throw new Error('no line voiced');
  if (!/callers pushing/i.test(l.text)) throw new Error('wrong first line: ' + l.text);
  mark('vs', { text: l.text.slice(0, 80) }, l.start); mark('speech_start', { note: 'voice event; real onset from silencedetect' }, l.start);
  mark('sentence1_end', { est: true }, l.start + 3440); mark('line2_start', { est: true }, l.start + 3920);
  await sleep(200);
  mark('bar-box', await boxes(page, '.person-chat-dialogue-text, .person-chat-dialogue, #continue-button, .person-chat-choice-button'));
  mark('anjali-box', await boxes(page, '.person-chat-portrait, .person-chat-speaker, .person-chat-npc, [class*=portrait]'));
  await sleep(1000); mark('frame:vs_p1');
  await sleep(2400); mark('frame:vs_p3_4');
  if (!tw.log.some(x => x.status === 200 && /audio/.test(x.ct) && /callers pushing/.test(x.text))) throw new Error('H2 not voiced by /tts: ' + JSON.stringify(tw.log));
  await sleep(Math.max(0, l.start + 5136 + 600 - Date.now())); mark('line_end'); mark('frame:line_end');
  await vw.stop(); await sw.stop(); tw.stop();
  await closeBeforeMenu(page, bridge, mark);
  await sleep(800); mark('frame:after_close'); mark('end');
};
