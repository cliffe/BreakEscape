// t22b_ops_faces (m08): the t22 face flashes re-shot with the new ops floor background (Junior Analyst, Julian Sallow, Agnieszka Duda; no choice picked).
// Setup (off camera) reads the badge audit printout in the archives so the pair appear, then walks back.
// Entry: --imports=none --unlock security_archives --start-room operations_floor --set briefing_played=true --set brief_taken=true
// Record: BE_SPRITE=mei_lin_chow tools/video/takes/run-take.sh m08 t22b_ops_faces "<flags>" "--hide-hud --zoom-step 1"
// Marks: <id>-open / <id>-closed for the three.
import { sleep, clearScreen, setPlayerName } from '../lib/lib.mjs';
import { goRoom, closeAll, faceFlash } from './_c8.mjs';
export async function setup(page, bridge) {
  await clearScreen(page, bridge, () => {}); await goRoom(page, bridge, ['security_archives']);
  await bridge.moveToNear('badge_audit_printout', { timeoutMs: 25000 }); await bridge.interact('badge_audit_printout', { timeoutMs: 15000, approach: false }); await sleep(1500); await closeAll(page, bridge);
  await goRoom(page, bridge, ['operations_floor']); await setPlayerName(page); await sleep(2500);
}
export default async (page, bridge, mark) => {
  await sleep(900);
  for (const id of ['background_analyst', 'julian_sallow', 'agnieszka_duda']) await faceFlash(page, bridge, mark, id, 2400);
  await sleep(500);
};
