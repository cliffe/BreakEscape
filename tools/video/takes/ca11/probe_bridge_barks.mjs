// probe_bridge_barks: DRY PROBE (not a take) for the ca11 r2 script's t01b and t09. Sets Yusuf's trigger globals from the page through
// window.stateSync.writeGlobal (the engine's own writer; the bridge has no setGlobal) with the kiosk closed, and logs bubble, bark audio, /tts and framing.
//   PROBE=state  sets episode_e11_misdirected_data_state={"done":["brief","play","flip"],"stage":"defend"}   (hook bark)
//   PROBE=done   sets kit_defend_done=true                                                                    (end bark)
import { sleep, prepare, spriteCheck, watchBubbles, watchBarkAudio, watchTts2 } from './_ca11.mjs';
import { npcPos, camState } from '../lib/camlib.mjs';
const NPC = 'kit_yusuf_demir';
export async function setup(page, bridge) { await prepare(page, bridge); }
export default async (page, bridge, mark) => {
  const mode = process.env.PROBE || 'state';
  const bw = await watchBubbles(page, mark); const aw = await watchBarkAudio(page, mark); const tw = watchTts2(page, mark);
  mark('yusuf-pos', await npcPos(page, NPC)); mark('cam', await camState(page));
  mark('player-room', await page.evaluate(() => window.currentPlayerRoom));
  mark('frame:before-set'); await sleep(700);
  const t = Date.now();
  await page.evaluate((mode) => {
    const w = window.stateSync.writeGlobal;
    if (mode === 'state') w('episode_e11_misdirected_data_state', { done: ['brief', 'play', 'flip'], stage: 'defend' });
    else w('kit_defend_done', true);
  }, mode);
  mark('global-set', { mode });
  for (let i = 1; i <= 14; i++) {
    await sleep(500);
    const bub = await page.evaluate(() => { const s = window.npcWorldBubbles && window.npcWorldBubbles.says; return s ? [...s.entries()].map(([k, v]) => [k, (v.pages || []).join(' ')]) : null; }).catch(() => null);
    mark('poll', { bub, yusuf: await npcPos(page, NPC) });
    if (i === 2 || i === 4 || i === 6) mark('frame:after-set-' + i);
  }
  mark('yusuf-pos-end', await npcPos(page, NPC)); mark('cam-end', await camState(page));
  await bw.stop(); await aw.stop(); tw.stop();
  mark('tts-log', tw.log.map(l => [l.status, l.ct, l.bytes, l.text.slice(0, 50)]));
  mark('end');
};
