// t24_probe_panel: opens one object's minigame, holds 6 s, logs the panel text and every visible button/clickable (text + rect) so the next take can click real controls.
// Object id and room via env: PANEL_ID (network_map_screen | backup_console), PANEL_ROOM (it_security_office | major_incident_room) are read from the take id's flags, see the run line.
// Entry state: run-take.sh sis01 t24_probe_panel "--start-room it_security_office --set briefing_played=true" "--hide-hud --zoom-step 1"   (PANEL_ID=network_map_screen in the environment)
import { sleep, prepare, sprite, interact } from './_sis01b.mjs';
export async function setup(page, bridge) { await prepare(page, bridge, () => {}); }
export default async (page, bridge, mark) => {
  await sprite(page, mark);
  const id = process.env.PANEL_ID || 'network_map_screen';
  mark('start-hold'); await sleep(1200);
  await interact(bridge, mark, id);
  let mg = null; for (let i = 0; i < 60 && !mg; i++) { mg = (await bridge.getState()).activeMinigame; if (!mg) await sleep(150); }
  mark('minigame', { mg: JSON.stringify(mg).slice(0, 200) });
  await sleep(800);
  const info = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };
    const els = [...document.querySelectorAll('button, [role=button], .clickable, [class*=btn], [class*=option], [class*=source], [class*=toggle], [class*=rule], [onclick], canvas')].filter(vis).slice(0, 60)
      .map(e => { const r = e.getBoundingClientRect(); return { tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 50), text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
    return { text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 1200), els };
  });
  mark('panel', info);
  await sleep(6000); mark('hold-end');
  await bridge.minigame.close().catch(() => {}); await sleep(500); mark('end');
};
