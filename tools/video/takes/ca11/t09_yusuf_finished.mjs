// t09_yusuf_finished (ca11 end + principle, script r5): Yusuf seated, camera static; the page writes kit_defend_done = true within 10 s of load, his not-reported bark fires.
// Entry: fresh game, no flags (kit_key_caught and kit_quiet false), no BE_SPRITE. Hold 14 s after the write (the one clip needs him seated to write + 12.7 s).
//   tools/video/takes/run-take.sh ca11 t09_yusuf_finished "" "--hide-hud --zoom-step 1"
// Marks: bubble_hidden_on, global_set, audio_start, s1_end (+3.17), s2_start (+3.97), speech_end (+4.35), yusuf_pos at write +8, +10, +12.7, audio_log, end.
import { setup as s, room } from './_yusuf_room.mjs';
export const setup = s;
export default (page, bridge, mark) => room(page, mark, {
  write: () => window.stateSync.writeGlobal('kit_defend_done', true),
  writeMark: 'global_set', startMark: 'audio_start', holdMs: 14000, preHold: 1500,
  offsets: [['s1_end', 3170], ['s2_start', 3970], ['speech_end', 4350]], posAt: [8000, 10000, 12700],
});
