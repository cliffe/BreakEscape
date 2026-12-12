// t06c_graham_pick (wide, trailer): t06_graham_pick run from the step-away flags. Marks: bark1_start and bark2_start ("on the line", Graham's "Go ahead?"),
// g2-audio-end (both barks finished), pick (the ring-back choice clicked), reply-bar, audio-start/audio-end (Graham: "You're right. I'll hang up and ring them both myself.").
// Entry state as t06_graham_pick: the same --set flags (step-away done, kit_quiet true).
//   tools/video/takes/run-take.sh ca07_voice_ceo t06c_graham_pick "--set episode_e7_voice_ceo_state={\"done\":[\"brief\",\"osint\",\"write\",\"flip\",\"defend\"]} --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true" "--hide-hud --zoom-step 1"
import { setup, body } from './t06_graham_pick.mjs';
export { setup };
export default (page, bridge, mark) => body(page, bridge, mark, false);
