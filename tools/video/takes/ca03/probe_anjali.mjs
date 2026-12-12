// probe_anjali: DRY PROBE for the Anjali H2 end line "We've had a few callers pushing for password resets this week. Worth a second look." (clip 3c70d4455381b63926dc8f9a7c6bf2f9).
// Entry: --set kit_defend_done=true --set kit_attack_done=true (kit_key_caught unset). Walk to kit_anjali_rao, talk, log which /tts clip plays, line onset, bar geometry, world view.
import { sleep, prepare, walkToNpc, talkTo, closeBeforeMenu, watchSubtitles, watchTts2 as watchTts } from './_ca03.mjs';
import { watchVoice } from '../lib/lib.mjs';
const box = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { sel: s, cls: String(e.className).slice(0, 50), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 200) }; }), sel);
export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }
export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark); const tw = watchTts(page, mark);
  const sw = await watchSubtitles(page, mark, [{ name: 'a-sub-start', re: /callers pushing|second look/i }, { name: 'a-sub-any', re: /./ }]);
  const g = (await bridge.getState()).globals || {};
  mark('globals', { d: g.kit_defend_done, a: g.kit_attack_done, kc: g.kit_key_caught, ep: g.kit_ep });
  mark('frame:world_start'); await sleep(400);
  await walkToNpc(bridge, 'kit_anjali_rao', mark);
  mark('frame:world_arrived', { bubbles: await box(page, '.bark-bubble, [class*=bubble]') }); await sleep(300);
  await talkTo(page, bridge, mark, 'kit_anjali_rao', /Anjali/i);
  const l = await vw.waitForLine(/./, 20000);
  mark('voice-line', l ? { text: l.text, durMs: l.durMs } : null, l && l.start); if (l) { mark('audio-end', null, l.end); }
  await sleep(500); mark('frame:chat_a', { bar: await box(page, '.person-chat-dialogue-text, .person-chat-dialogue, .person-chat-speaker') });
  await sleep(2000); mark('frame:chat_b'); await sleep(2500); mark('frame:chat_c', { bar: await box(page, '.person-chat-dialogue-text'), btn: await box(page, 'button') });
  for (let i = 0; i < 10; i++) { const m = await vw.waitForLine(/./, 100).catch(() => null); if (m) mark('voice-more', { text: m.text }, m.start); await sleep(100); }
  mark('tts-log', { log: tw.log });
  await vw.stop(); await sw.stop(); tw.stop(); await closeBeforeMenu(page, bridge, mark); await sleep(800); mark('frame:world_after'); mark('end');
};
