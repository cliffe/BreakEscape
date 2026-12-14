// t25_network_isolation: the network segmentation map (network_map_screen, IT Security office): the risk review before cutting the enterprise-to-clinical link.
// Entry state: tools/video/takes/run-take.sh sis01 t25_network_isolation "--start-room it_security_office --set briefing_played=true" "--hide-hud --zoom-step 1"
// Opens, holds, REAL clicks on the WARD 5 marker then the FLEET marker (the consequence panel updates, SEVER unlocks), hovers the SEVER button (never clicks it), closes.
// Marker centres from the probe: WARD 5 (799,547), FLEET (799,593), SEVER button (1383,914). Marks: open, click:ward5, click:fleet, hover:sever, closed, end.
import { sleep, prepare, sprite, interact } from './_sis01b.mjs';
export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }
export default async (page, bridge, mark) => {
  await sprite(page, mark);
  mark('start-hold'); await sleep(1200);
  await interact(bridge, mark, 'network_map_screen');
  let mg = null; for (let i = 0; i < 60 && !mg; i++) { mg = (await bridge.getState()).activeMinigame; if (!mg) await sleep(150); }
  if (!mg) throw new Error('map did not open');
  mark('open'); await sleep(2500);
  await page.mouse.move(799, 547, { steps: 14 }); await sleep(500); mark('click:ward5'); await page.mouse.click(799, 547); await sleep(3000);
  await page.mouse.move(799, 593, { steps: 8 }); await sleep(400); mark('click:fleet'); await page.mouse.click(799, 593); await sleep(2500);
  const sev = await page.evaluate(() => { const b = document.querySelector('.nsm-sever-btn'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, disabled: b.disabled }; });
  mark('sever-state', sev);
  if (sev) { await page.mouse.move(sev.x, sev.y, { steps: 20 }); mark('hover:sever'); await sleep(2200); }
  await bridge.minigame.close().catch(() => {}); await sleep(500); mark('closed');
  mark('end');
};
