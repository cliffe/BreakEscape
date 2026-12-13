// t26_backup_console: the Backup Recovery Console (backup_console, Major Incident Room). Opens, holds, REAL clicks on the Vendor Cloud tile then the Tape tile (the consequence panel updates), never confirms.
// Entry state: tools/video/takes/run-take.sh sis01 t26_backup_console "--start-room major_incident_room --set briefing_played=true" "--hide-hud --zoom-step 1"
// Tile centres from the probe: CLOUD (960,442), TAPE (1368,442). Marks: open, click:cloud, click:tape, closed, end.
import { sleep, prepare, sprite, interact } from './_sis01b.mjs';
export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }
export default async (page, bridge, mark) => {
  await sprite(page, mark);
  mark('start-hold'); await sleep(1200);
  await interact(bridge, mark, 'backup_console');
  let mg = null; for (let i = 0; i < 60 && !mg; i++) { mg = (await bridge.getState()).activeMinigame; if (!mg) await sleep(150); }
  if (!mg) throw new Error('console did not open');
  mark('open'); await sleep(2500);
  await page.mouse.move(960, 442, { steps: 14 }); await sleep(500); mark('click:cloud'); await page.mouse.click(960, 442); await sleep(3200);
  await page.mouse.move(1368, 442, { steps: 14 }); await sleep(500); mark('click:tape'); await page.mouse.click(1368, 442); await sleep(3200);
  await bridge.minigame.close().catch(() => {}); await sleep(500); mark('closed');
  mark('end');
};
