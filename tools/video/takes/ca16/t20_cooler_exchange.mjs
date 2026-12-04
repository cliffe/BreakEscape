// t20_cooler_exchange (hook, 3.370 s): Craig and Sofia at the open-plan water cooler, Craig speaking "Ross and Samira, both in with HR." (cooler exchange line 1, ink craig_pickering ca16_cooler_talk).
// The edit cuts before Sofia answers. Craig's bubble is left visible (the edit burns no caption over it). Never opens a panel on screen after the Look-up press; the kiosk closes with it.
// Entry state (the corner world beat): seed the episode after `play`, then press "Go out to the office" (.epr-look-up), enterRoom open_plan:
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t20_cooler_exchange \
//     "--set episode_e16_insider_risk_state={\"done\":[\"brief\",\"mistake\",\"flip\",\"play\"]}" "--hide-hud --zoom-step 1"
// The keyless dev server has no TTS: audio marks come only on a keyed server. The edit lays in the cached clip 4473d0ff*.mp3; sit it at `exchange_start` (bubble start) and trim to `line1_end`.
// The exchange must start within 30 s of entering open_plan (else Craig's pre-exchange ask fires first): the take throws if it does not.
// Marks: look_up, entered, player-pos, scene (screen px of Craig, Sofia, cooler, bubble), exchange_start, line1_audio (keyed only), line1_end, frame:hook, frame:hold, end.
import { sleep, prepare, openKiosk, buttons, watchBarkAudio, watchTts2, spriteCheck } from './_ca16.mjs';
import { waitSel, pressSel } from '../_stepaway.mjs';

export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.ca16_w2_live === true) throw new Error('entry state wrong: ca16_w2_live already set; retake on a fresh game');
}

/** Screen px (1920x1080 frame) of the main-camera world point (wx, wy). */
export const scene = (page, ids) => page.evaluate((ids) => {
  const c = window.game.cameras.main; const z = c.zoom; const k = 1920 / c.width;
  const toS = (x, y) => [Math.round((x - c.scrollX) * z * (c.width * 0 + 1) * (1920 / (c.width * z))), Math.round((y - c.scrollY) * z * (1080 / (c.height * z)))];
  const out = { cam: { sx: Math.round(c.scrollX), sy: Math.round(c.scrollY), z, w: c.width, h: c.height }, player: [Math.round(window.player.x), Math.round(window.player.y)] };
  out.playerScr = toS(window.player.x, window.player.y);
  for (const id of ids) { const n = window.npcManager && window.npcManager.getNPC(id); if (n && n._sprite) out[id] = { w: [Math.round(n._sprite.x), Math.round(n._sprite.y)], s: toS(n._sprite.x, n._sprite.y) }; }
  const o = window.rooms && window.rooms.open_plan && window.rooms.open_plan.objects && window.rooms.open_plan.objects.ca16_op_cooler; if (o) out.cooler = { w: [Math.round(o.x), Math.round(o.y)], s: toS(o.x, o.y) };
  return out;
}, ids).catch(() => null);

export default async (page, bridge, mark) => {
  await spriteCheck(page, mark);
  const aw = await watchBarkAudio(page, mark); const tw = watchTts2(page, mark);
  await openKiosk(page, bridge, mark);
  if (!(await waitSel(page, '.epr-look-up', 10000))) throw new Error('step-away panel never showed; buttons ' + JSON.stringify(await buttons(page)));
  await sleep(500);
  mark('look_up'); await pressSel(page, '.epr-look-up'); await sleep(1500);
  const r = await bridge.enterRoom('open_plan', { timeoutMs: 40000 });
  const tEnter = Date.now(); mark('entered', { ok: r && r.ok !== false });
  mark('player-pos', await scene(page, ['craig_pickering', 'sofia_marchetti']));
  // Stand by the cooler so the chat is in earshot (the exchange starts only when its first speaker is heard) and the camera frames the cooler.
  const mv = await bridge.moveToNear('ca16_op_cooler', { timeoutMs: 30000 }).catch(e => ({ err: String(e).slice(0, 120) }));
  mark('at-cooler', { mv: JSON.stringify(mv).slice(0, 160), scene: await scene(page, ['craig_pickering', 'sofia_marchetti']) });
  const norm = (s) => s.replace(/\s+/g, ' ');
  // Exchange lines are "chatter": npcWorldBubbles.chatterShown (npc -> line) holds the one on screen. Watched from the page clock (performance.now) at 30 ms.
  await page.evaluate(() => { window.__ch = []; const o = new Map(); window.__chw = setInterval(() => { const wb = window.npcWorldBubbles; if (!wb) return; const ep = performance.timeOrigin + performance.now(); for (const [id, l] of wb.chatterShown) if (o.get(id) !== l) { if (o.has(id)) window.__ch.push({ t: ep, type: 'end', id, l: o.get(id) }); o.set(id, l); window.__ch.push({ t: ep, type: 'start', id, l }); } for (const id of [...o.keys()]) if (!wb.chatterShown.has(id)) { window.__ch.push({ t: ep, type: 'end', id, l: o.get(id) }); o.delete(id); } }, 30); });
  const chat = () => page.evaluate(() => (window.__ch || []).slice()).catch(() => []);
  let start = null;
  while (Date.now() - tEnter < 32000) {
    const e = (await chat()).find(x => x.type === 'start' && /Ross and Samira, both in with HR\./.test(x.l));
    if (e) { start = e; break; }
    await sleep(40);
  }
  if (!start) throw new Error('cooler exchange line 1 never shown within 32 s of entering (pre-exchange ask would fire at 30 s); retake on a fresh game');
  mark('exchange_start', { id: start.id, text: start.l, plusEnterS: +((Date.now() - tEnter) / 1000).toFixed(2) }, start.t);
  await sleep(600); mark('frame:hook');
  mark('scene', await scene(page, ['craig_pickering', 'sofia_marchetti']));
  let end = null; const t1 = Date.now();
  while (Date.now() - t1 < 12000) {
    await aw.drain();
    const evs = await chat();
    const ended = evs.find(x => x.type === 'end' && x.id === start.id && x.t >= start.t);
    if (ended) { end = ended; break; }
    await sleep(40);
  }
  if (!end) throw new Error('line 1 bubble never cleared');
  const evs2 = await chat(); const next = evs2.find(x => x.type === 'start' && x.t > start.t && x.l !== start.l);
  mark('line1_end', { durS: +((end.t - start.t) / 1000).toFixed(2), next: next && { id: next.id, l: next.l, gapS: +((next.t - end.t) / 1000).toFixed(2) } }, end.t);
  const au = await page.evaluate(() => (window.__audioEvents || []).slice()).catch(() => []);
  mark('line1_audio', { barkAudioEvents: au.length, ttsCalls: tw.log.map(l => [l.status, l.bytes, l.text.slice(0, 40)]), note: 'keyless server: no TTS; the edit lays in the cached clip 4473d0ff*.mp3 at exchange_start (bubble start)' });
  await sleep(1200); mark('frame:hold');
  await aw.stop(); tw.stop(); await page.evaluate(() => clearInterval(window.__chw)); mark('end');
};
