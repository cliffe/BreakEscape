// t01b_gwen_caught (N2 wide, trailer shot): Gwen Pritchard in person-chat view, the caught branch: "Good spot on that bank-details email. That one would've
// sailed straight through." (gwen_pritchard_ambient.ink:28, cached). Same walk and chat as t01_gwen_hook, with kit_key_caught set, so the line is G3.
// The chat closes after the line (plus 1 s), so no choice shows. Marks: g2-audio-start/end (the line: start and end of the TTS clip), chat-closed, end.
// Entry state (fresh game): kit_key_caught true (the learner has caught the bank-change email), kit_attack_done and kit_defend_done set as in t01.
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca01 t01b_gwen_caught "--set kit_defend_done=true --set kit_attack_done=true --set kit_key_caught=true" "--hide-hud --zoom-step 1"
import { sleep, prepare, checkSprite, walkToNpc, talkTo, closeBeforeMenu, watchSubtitles } from './_ca01.mjs';
import { watchVoice } from '../lib/lib.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); await sleep(300); }

export default async (page, bridge, mark) => {
  const vw = await watchVoice(page, mark);
  const sw = await watchSubtitles(page, mark, [{ name: 'g3-subtitle-start', re: /Good spot on that bank/i }]);
  await checkSprite(page, mark);
  mark('start-hold'); await sleep(600);
  await walkToNpc(bridge, 'kit_gwen_pritchard', mark);
  await talkTo(page, bridge, mark, 'kit_gwen_pritchard', /Gwen/i);
  const g3 = await vw.waitForLine(/Good spot on that bank|Heard you.ve been through|Hello there/i, 30000);
  if (!g3) throw new Error('no line voiced; heard: ' + JSON.stringify(vw.lines.map(l => l.text)));
  if (!/Good spot on that bank/i.test(g3.text)) throw new Error('wrong line (not G3, check kit_key_caught): ' + g3.text);
  mark('g2-audio-start', null, g3.start); mark('g2-audio-end', { durMs: g3.durMs }, g3.end);
  await sleep(120);
  await vw.stop(); await sw.stop();
  await closeBeforeMenu(page, bridge, mark);
  await sleep(1000); mark('end');
};
