// t33_ward_clicks: conference cut v5. Same start as t30 (walk to the monitoring station PC, ransom note with wallet lines masked, close it), then the owner's
// "few real clicks" walk: a real mouse click (page.mouse, world-to-client at the game canvas) to the centre of the ward, then a real click on the IT Security office door.
// The door walk, the door opening and the step through are all the game's own click path (no bridge.moveTo after the PC).
// Entry state: tools/video/takes/run-take.sh sis01 t33_ward_clicks "--unlock it_security_office --set briefing_played=true" "--hide-hud --zoom-step 1"
// Env C1="x,y" overrides the first click (world px). Marks: start, interact:ward_monitoring_station, panel-open, mask-applied, ransom-closed, door-pos, click1, click1-arrived, click2, door-open?, room-changed, room-after, end.
import { sleep, prepare, sprite, interact, frame, HIDE_BUBBLES, MUTE_BARKS, watchSays } from './_sis01.mjs';
import { MASK } from './t02_ransom_station.mjs';

const worldToClient = (page, x, y) => page.evaluate(([x, y]) => {
  const g = window.game, sc = (g.cameras && g.cameras.main) ? g : g.scene.scenes[0]; const cam = sc.cameras.main;
  const cv = (g.sys && g.sys.game ? g.sys.game : g).canvas || document.querySelector('#game-container canvas'); const r = cv.getBoundingClientRect();
  return { cx: r.left + (x - cam.scrollX) * (r.width / cam.width), cy: r.top + (y - cam.scrollY) * (r.height / cam.height), zoom: cam.zoom, scroll: [cam.scrollX | 0, cam.scrollY | 0], cw: cam.width, rw: r.width };
}, [x, y]);

async function realClick(page, mark, label, x, y) {
  const p = await worldToClient(page, x, y);
  await page.mouse.move(p.cx, p.cy); await sleep(120);
  mark(label, { world: [x | 0, y | 0], client: [p.cx | 0, p.cy | 0], zoom: p.zoom, scroll: p.scroll });
  await page.mouse.down(); await sleep(70); await page.mouse.up();
}

async function trackUntilStill(page, bridge, mark, tag, maxMs, frameTimes, stopOnRoom, stillN = 8) {
  const trk = []; const t0 = Date.now(); let fi = 0, still = 0, last = null, room0 = (await bridge.getState()).room, ch = false;
  while (Date.now() - t0 < maxMs) {
    while (fi < frameTimes.length && (Date.now() - t0) / 1000 >= frameTimes[fi]) { frame(mark, tag + '_t+' + frameTimes[fi]); fi++; }
    const s = await bridge.getState(); const p = [s.player.x | 0, s.player.y | 0]; trk.push([Date.now() - t0, p[0], p[1]]);
    try { const nn = await page.evaluate(() => { const m = window.npcBehaviorManager, o = []; if (m) for (const [id, b] of m.behaviors) if (b.sprite && b.sprite.visible) o.push([id, Math.round(b.sprite.x), Math.round(b.sprite.y)]); return o; });
      let mn = 1e9, who = ''; for (const [id, x, y] of nn) { const d = Math.hypot(x - p[0], y - p[1]); if (d < mn) { mn = d; who = id; } } (globalThis.__minD = globalThis.__minD || []).push([tag, Date.now() - t0, p, who, Math.round(mn)]);
      if (mn < 44) mark('NEAR-NPC', { tag, p, who, d: Math.round(mn) }); } catch (_) {}
    if (s.room !== room0 && !ch) { ch = true; mark('room-changed', { room: s.room }); if (stopOnRoom) break; }
    if (last && Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 2) still++; else still = 0;
    last = p; if (still >= stillN && (Date.now() - t0) > 800) break;
    await sleep(100);
  }
  mark(tag + '-track', trk.filter((_, i) => i % 3 === 0)); return last;
}

export default async (page, bridge, mark) => {
  await sprite(page, mark);
  await prepare(page, bridge, mark);
  // Hide the proximity "talk" icon (interactionIndicator) over every NPC, existing and created later (re-applied every 10 ms).
  await page.evaluate(() => { if (window.__hideTalk) return; window.__hideTalk = setInterval(() => { try { const m = window.npcBehaviorManager; const sp = []; if (m && m.behaviors) for (const [, b] of m.behaviors) if (b.sprite) sp.push(b.sprite);
    for (const r of Object.values(window.rooms || {})) if (r.npcs) for (const n of Object.values(r.npcs)) if (n && n.interactionIndicator) sp.push(n);
    for (const x of sp) { const ic = x.interactionIndicator; if (ic) { ic.setVisible(false); ic.alpha = 0; } } } catch (_) {} }, 10); }).catch(() => {});
  await page.evaluate(HIDE_BUBBLES).catch(() => {}); await page.evaluate(MUTE_BARKS).catch(() => {});
  const says = await watchSays(page, mark);
  const s0 = await bridge.getState(); mark('start', { room: s0.room, x: s0.player.x | 0, y: s0.player.y | 0 });
  await sleep(500); mark('walk1-start');
  const r = await interact(bridge, mark, 'ward_monitoring_station');
  if (!r || !r.ok) throw new Error('station interact failed');
  for (let i = 0; i < 60; i++) { if (await page.evaluate(() => !!document.querySelector('.ransomware-display-body'))) break; await sleep(100); }
  mark('panel-open'); await sleep(250);
  mark('mask-applied', await page.evaluate(MASK));
  const t1 = Date.now();
  for (const t of [0.5, 1.5, 2.5, 3.2]) { await sleep(Math.max(0, t * 1000 - (Date.now() - t1))); frame(mark, 'ransom_t+' + t); }
  mark('text-check', await page.evaluate(() => { const t = document.body.innerText; return { wallet: /wallet|bc1q/i.test(t), onion: /onion/i.test(t), darkvault: /darkvault/i.test(t) }; }));
  await bridge.minigame.close().catch(() => {}); await sleep(900);
  mark('ransom-closed', { active: (await bridge.getState()).activeMinigame || null });
  const s1 = await bridge.getState({ radius: 2000, limit: 200 });
  const door = (s1.nearby || []).find(n => /^door:ward_7->it_security_office/.test(n.id));
  mark('door-pos', door ? { id: door.id, x: door.x | 0, y: door.y | 0, player: [s1.player.x | 0, s1.player.y | 0] } : null);
  if (!door) throw new Error('IT door not found');
  mark('room-bounds', await page.evaluate(() => { const g = window.game, sc = (g.cameras && g.cameras.main) ? g : g.scene.scenes[0]; const b = sc.physics && sc.physics.world && sc.physics.world.bounds; const cam = sc.cameras.main; return { world: b ? [b.x | 0, b.y | 0, b.width | 0, b.height | 0] : null, cam: [cam.scrollX | 0, cam.scrollY | 0, cam.width, cam.height, cam.zoom] }; }));
  // Hold the ambient nurses still (patrol off, walk cancelled) so the player cannot walk into one, then choose click 1 clear of every NPC (>= 56 px from the path legs).
  mark('npc-freeze', await page.evaluate(() => { const m = window.npcBehaviorManager, out = {}; if (!m || !m.behaviors) return null;
    for (const [id, b] of m.behaviors) { try { if (b.config && b.config.patrol) b.config.patrol.enabled = false; if (b.config && b.config.personalSpace) b.config.personalSpace.enabled = false; if (m.walks && m.walks.delete) m.walks.delete(id);
      if (b.sprite && b.sprite.body) b.sprite.body.setVelocity(0, 0); out[id] = [Math.round(b.sprite.x), Math.round(b.sprite.y), !!b.sprite.visible, b.sprite.roomId || null]; } catch (e) { out[id] = 'err ' + e.message; } } return out; }));
  // Park Amy beside Bed 4 (out of the centre and the door run); the ransom panel is still dimming the ward in the cut when this happens.
  mark('amy-park', await page.evaluate(() => { const m = window.npcBehaviorManager, b = m.behaviors.get('patrol_nurse'), r = m.behaviors.get('bed4_patient'); if (!b || !b.sprite || !r || !r.sprite) return null;
    const x = r.sprite.x + (window.__AMY_DX || 36), y = r.sprite.y + (window.__AMY_DY || 6); b.sprite.setPosition(x, y); if (b.sprite.body) { b.sprite.body.reset(x, y); b.sprite.body.setVelocity(0, 0); } try { b.sprite.anims.stop(); } catch (_) {} return [Math.round(x), Math.round(y)]; }));
  mark('sarah-park', await page.evaluate(() => { const b = window.npcBehaviorManager.behaviors.get('sarah_mitchell'); if (!b || !b.sprite) return null; const x = b.sprite.x + 62, y = b.sprite.y; b.sprite.setPosition(x, y); if (b.sprite.body) { b.sprite.body.reset(x, y); b.sprite.body.setVelocity(0, 0); } return [Math.round(x), Math.round(y)]; }));
  // Pin both parked NPCs every 15 ms so no residual walk, needs job or collision push moves them during the clicks.
  await page.evaluate(() => { const m = window.npcBehaviorManager; window.__pins = ['patrol_nurse', 'sarah_mitchell'].map(id => { const b = m.behaviors.get(id); return b && b.sprite ? { b, x: b.sprite.x, y: b.sprite.y } : null; }).filter(Boolean);
    window.__pinT = setInterval(() => { for (const p of window.__pins) { const sp = p.b.sprite; sp.x = p.x; sp.y = p.y; if (sp.body) { sp.body.reset(p.x, p.y); sp.body.setVelocity(0, 0); } } }, 15); });
  await sleep(500);
  const npcs = await page.evaluate(() => { const m = window.npcBehaviorManager, out = [], seen = new Set(); for (const [id, b] of m.behaviors) if (b.sprite && b.sprite.visible) { out.push([id, b.sprite.x, b.sprite.y]); seen.add(b.sprite); } for (const r of Object.values(window.rooms || {})) if (r.npcs) for (const [k, n] of Object.entries(r.npcs)) if (n && n.visible && !seen.has(n)) out.push([k, n.x, n.y]); return out; });
  mark('npc-after-freeze', npcs);
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1; let t = ((px - ax) * dx + (py - ay) * dy) / l2; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)); };
  const clear = (ax, ay, bx, by) => npcs.filter(([id]) => id !== 'sarah_mitchell').every(([, nx, ny]) => segD(nx, ny, ax, ay, bx, by) >= 40);
  // Recorded click 1 is world (232,150): the leftmost point on screen at the desk, which the game walks to the aisle (239,119); the door leg then stays >= 42 px from every NPC. C1 overrides; C1=auto picks by the straight-line check below.
  let c1 = process.env.C1 === 'auto' ? null : (process.env.C1 || '232,150').split(',').map(Number);
  if (!c1) { const cands = []; for (let x = 70; x <= 420; x += 10) for (let y = 110; y <= 160; y += 10) cands.push([x, y]);
    cands.sort((a, b) => Math.hypot(a[0] - 295, a[1] - 152) - Math.hypot(b[0] - 295, b[1] - 152));
    c1 = cands.find(([x, y]) => clear(s1.player.x, s1.player.y, x, y) && clear(x, y, door.x, door.y + 20)) || [295, 152]; mark('c1-chosen', c1); }
  await sleep(200);
  // Click 1: the centre of the ward (C1 overrides)
  await realClick(page, mark, 'click1', c1[0], c1[1]);
  const a1 = await trackUntilStill(page, bridge, mark, 'c1', 9000, [0.6, 1.2, 1.8, 2.4, 3.0, 3.6, 4.2, 4.8], false, 3);
  mark('click1-arrived', { at: a1 }); await sleep(300);
  // Click 2: the door itself
  await realClick(page, mark, 'click2', Math.round(door.x), Math.round(door.y));
  const a2 = await trackUntilStill(page, bridge, mark, 'c2', 14000, [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 7.0, 8.0], false, 3);
  mark('click2-end', { at: a2 }); await sleep(500);
  // Click 3: into the IT Security office, through the open door (C3 overrides)
  const c3 = process.env.C3 ? process.env.C3.split(',').map(Number) : [48, -50];
  await realClick(page, mark, 'click3', c3[0], c3[1]);
  const a3 = await trackUntilStill(page, bridge, mark, 'c3', 9000, [0.4, 0.8, 1.2, 1.6, 2.0, 2.6, 3.2, 4.0], false);
  mark('click3-end', { at: a3 }); await sleep(1200);
  const s2 = await bridge.getState(); mark('room-after', { room: s2.room, pl: [s2.player.x | 0, s2.player.y | 0] });
  mark('min-dist', (globalThis.__minD || []).reduce((a, r) => (!a || r[4] < a[4]) ? r : a, null));
  await says.drain(); await sleep(800); mark('end');
};
