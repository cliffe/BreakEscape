// Shared body of t01b_yusuf_monday_bark and t09_yusuf_finished (ca11 script r5): camera static on the room, Yusuf's world bubble hidden,
// one bridge write (window.stateSync.writeGlobal, the engine's own writer) that fires his bark, then a hold. No click, no kiosk, no BE_SPRITE.
import { sleep, prepare, watchBubbles, watchBarkAudio, watchTts2 } from './_ca11.mjs';
import { checkSprite } from '../ca15/_ca15.mjs';
import { HIDE_BUBBLES } from '../ca17/_ca17.mjs';
import { npcPos, camState } from '../lib/camlib.mjs';
export const NPC = 'kit_yusuf_demir';
export async function setup(page, bridge) {
  await prepare(page, bridge);
  const g = (await bridge.getState()).globals || {};
  if (g.kit_key_caught === true || g.kit_quiet === true || g.kit_defend_done === true) throw new Error('entry state wrong (fresh game needed): ' + JSON.stringify({ kc: g.kit_key_caught, q: g.kit_quiet, dd: g.kit_defend_done }));
}
/** cfg: { write(page) -> evaluates the write, holdMs (after write), offsets: [[name, ms after bark_start]], posAt: [ms after write] , preHold } */
export async function room(page, mark, cfg) {
  const t0 = Date.now();
  await page.evaluate(HIDE_BUBBLES); mark('bubble_hidden_on');
  const bw = await watchBubbles(page, mark); const aw = await watchBarkAudio(page, mark); const tw = watchTts2(page, mark);
  await checkSprite(page, mark);
  mark('yusuf_pos_start', await npcPos(page, NPC)); mark('cam', await camState(page));
  mark('frame:before-write');
  await sleep(cfg.preHold ?? 1500);
  const tW = Date.now();
  await page.evaluate(cfg.write);
  mark(cfg.writeMark, { since_load_s: +((tW - t0) / 1000).toFixed(2) }, tW);
  let bark = null; const posDone = new Set(); let nextF = 1;
  while (Date.now() - tW < cfg.holdMs) {
    const el = Date.now() - tW;
    await bw.drain(); await aw.drain();
    if (!bark) {
      const ev = (await page.evaluate(() => window.__audioEvents || [])).find(e => e.type === 'start' && e.npc === NPC);
      if (ev) { bark = ev.t; mark(cfg.startMark, { dur: ev.dur, after_write_s: +((ev.t - tW) / 1000).toFixed(2) }, ev.t); mark('frame:bark-start');
        for (const [n, ms] of cfg.offsets) mark(n, null, ev.t + ms); }
    }
    for (const ms of cfg.posAt || []) if (!posDone.has(ms) && el >= ms) { posDone.add(ms); mark('yusuf_pos', { at_write_s: ms / 1000, pos: await npcPos(page, NPC) }); mark('frame:pos+' + ms / 1000); }
    if (el >= nextF * 2000) { mark('frame:t+' + nextF * 2); nextF++; }
    await sleep(50);
  }
  await bw.drain(); await aw.drain();
  mark('audio_log', await page.evaluate(() => window.__audioEvents || []));
  mark('tts_log', tw.log.map(l => [l.status, l.ct, l.cl, l.bytes, l.text.slice(0, 50)]));
  await bw.stop(); await aw.stop(); tw.stop();
  if (!bark) throw new Error('no Yusuf bark audio started after the write');
  mark('end');
}
