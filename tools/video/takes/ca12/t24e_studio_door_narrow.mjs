// t24e_studio_door_narrow (ca12 r11b): t24d recorded at the game's 2x pixel scale (--zoom-step 0, game view 960x540) instead of 3x (--zoom-step 1, view 640x360).
//   Why: Camila's world bubble wraps at 144 font px (npc-world-bubbles.js WRAP_MAX_PX), three lines, 450 px wide on the 1920 capture at 3x. That is wider than the 360 px 9:16 window, and a narrower wrap
//   splits the sentence over two pages. At 2x the same three-line bubble is about 300 px wide, so it fits whole in a 9:16 window with Camila under it. Same entry state, beats, marks and assertions as t24d (see there).
//   BE_SPRITE=female_office_worker_v2 TAKE=t24e_studio_door_narrow  (flags as t24d, but record flags "--hide-hud --zoom-step 0 --music 0")
import { setup as setupD, default as runD } from './t24d_studio_door.mjs';
export const setup = setupD;
export default runD;
