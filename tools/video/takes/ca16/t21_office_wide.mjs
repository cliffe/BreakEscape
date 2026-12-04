// t21_office_wide (topic, 8.847 s): the open plan seen whole at zoom 1 (1920x1080), staff at their desks, someone crossing. No camera move, no kiosk, no panel, no bubble text meant to be read.
// Entry state: a fresh game, NO episode flags, no kiosk: the player walks out of the training room into open_plan and stands at the room's centre, so the camera frames the whole room.
// No Look-up press, so the corner beat is not live (no cooler exchange, no "Ross and Samira" line, no Ross costume).
//   BE_SPRITE=female_office_worker_v2 tools/video/takes/run-take.sh ca16_insider_risk t21_office_wide "" "--hide-hud --zoom-step 1"
// Samira is sent to the cooler by a thirst trigger (camlib triggerNeed) so someone crosses.
// Marks: entered, need-set, centred (player position and every NPC in the room, in screen px), npc-walk:<id> (an NPC that moved at least 40 px in the hold), bubbles-seen (any chatter/bark text; logged, not hidden),
//   frame:wide (a frame at the start of the hold), frame:wide-end, end. The hold is 12 s: the edit takes any steady 8.847 s of it; `crossing` marks when a walker is mid-room.
import { sleep, prepare, spriteCheck } from './_ca16.mjs';
import { triggerNeed } from '../lib/camlib.mjs';

export async function setup(page, bridge) { await prepare(page, bridge); }

const snap = (page) => page.evaluate(() => {
  const c = window.game.cameras.main; const toS = (x, y) => [Math.round((x - c.scrollX) * 3), Math.round((y - c.scrollY) * 3)];
  const out = { cam: [Math.round(c.scrollX), Math.round(c.scrollY), c.zoom], player: [Math.round(window.player.x), Math.round(window.player.y)], npcs: {} };
  for (const [id, n] of window.npcManager.npcs || []) { const s = n._sprite; if (s && s.visible && (n.roomId || n.room) === 'open_plan') out.npcs[id] = { w: [Math.round(s.x), Math.round(s.y)], s: toS(s.x, s.y) }; }
  return out;
}).catch(() => null);

export default async (page, bridge, mark) => {
  await spriteCheck(page, mark);
  const r = await bridge.enterRoom('open_plan', { timeoutMs: 40000 }); mark('entered', { ok: r && r.ok !== false });
  await sleep(300);
  const mv = await bridge.moveTo(648, 190, { timeoutMs: 20000 }).catch(e => ({ err: String(e).slice(0, 100) }));
  mark('moved', { mv: JSON.stringify(mv).slice(0, 140) });
  await sleep(800);
  const s0 = await snap(page); mark('centred', s0);
  mark('frame:wide');
  const seen = await page.evaluate(() => { window.__bub = []; const o = new Set(); window.__bubw = setInterval(() => { const wb = window.npcWorldBubbles; if (!wb) return; for (const [id, l] of wb.chatterShown) if (!o.has(id + l)) { o.add(id + l); window.__bub.push([id, l]); } const says = wb.says; if (says) for (const [id, st] of says) { const l = (st.pages || []).join(' '); if (l && !o.has(id + l)) { o.add(id + l); window.__bub.push([id, l]); } } }, 50); return true; });
  // Staff are all seated and idle, so one person crosses: Samira Nawaz (desk (683,115)) is sent for water (thirst 5, as t08 does); her walk to the cooler (656,224) crosses the room's middle.
  await triggerNeed(page, 'samira_nawaz', 'thirst', 5); mark('need-set', { npc: 'samira_nawaz', need: 'thirst', level: 5 });
  const t0 = Date.now(); let last = s0; const moved = {};
  while (Date.now() - t0 < 12000) {
    await sleep(500); const s = await snap(page); if (!s) continue;
    for (const [id, n] of Object.entries(s.npcs)) { const p = s0.npcs[id]; if (p) { const d = Math.round(Math.hypot(n.w[0] - p.w[0], n.w[1] - p.w[1])); if (d >= 40 && !moved[id]) { moved[id] = true; mark('npc-walk:' + id, { fromTo: [p.w, n.w], plusS: +((Date.now() - t0) / 1000).toFixed(1) }); } } }
    last = s;
  }
  mark('frame:wide-end', last);
  mark('bubbles-seen', await page.evaluate(() => window.__bub));
  await page.evaluate(() => clearInterval(window.__bubw));
  mark('end');
};
