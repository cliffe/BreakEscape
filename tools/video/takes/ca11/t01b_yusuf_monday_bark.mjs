// t01b_yusuf_monday_bark (ca11 hook, script r5): Yusuf seated, camera static; the page writes episode_e11_misdirected_data_state = defend stage and his Monday bark fires.
// Entry: fresh game, no flags, no BE_SPRITE. Must run within 15 s of load (his thirst trip is about 30 s in).
//   tools/video/takes/run-take.sh ca11 t01b_yusuf_monday_bark "" "--hide-hud --zoom-step 1"
// Marks: bubble_hidden_on, state_set, bark_start, s1_end (+1.79), s2_start (+2.50), audio_log, yusuf_pos, end (write + 7 s).
import { setup as s, room } from './_yusuf_room.mjs';
export const setup = s;
export default (page, bridge, mark) => room(page, mark, {
  write: () => window.stateSync.writeGlobal('episode_e11_misdirected_data_state', { done: ['brief', 'play', 'flip'], stage: 'defend' }),
  writeMark: 'state_set', startMark: 'bark_start', holdMs: 7000,
  offsets: [['s1_end', 1790], ['s2_start', 2500]], posAt: [3500, 7000],
});
