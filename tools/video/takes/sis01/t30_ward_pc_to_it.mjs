// t30_ward_pc_to_it: conference cut v2. From the Ward 7 start: walk to the central monitoring station PC and open the ransom note, close it, then walk across the whole ward to the IT Security office door and through it.
// Entry state: tools/video/takes/run-take.sh sis01 t30_ward_pc_to_it "--unlock it_security_office --set briefing_played=true" "--hide-hud --zoom-step 1"   (fresh game; --unlock stands in for the visitor card)
// The Wallet and Support lines of the ransom note are removed from the DOM (as t02). Nothing is typed. Marks: start, interact:ward_monitoring_station (approach walk), panel-open, mask-applied, frame:ransom_t+N, ransom-closed,
// door-pos, walk-start, walk-arrived, interact:door..., room-after, frame:cross_t+N, end.
import { sleep, prepare, sprite, interact, frame, HIDE_BUBBLES, MUTE_BARKS, watchSays } from './_sis01.mjs';
import { MASK } from './t02_ransom_station.mjs';

export default async (page, bridge, mark) => {
  await sprite(page, mark);
  await prepare(page, bridge, mark);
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
  mark('door-pos', door ? { id: door.id, x: door.x | 0, y: door.y | 0 } : null);
  if (!door) throw new Error('IT door not found');
  mark('walk2-start');
  const t2 = Date.now(); const F = [0.8, 1.8, 2.8, 3.8, 4.8, 5.8, 6.8]; let fi = 0;
  const w = bridge.moveTo(Math.round(door.x), Math.round(door.y + 55), { timeoutMs: 25000 }).catch(() => ({ ok: false }));
  let done = false; w.then(() => { done = true; });
  while (!done) { while (fi < F.length && (Date.now() - t2) / 1000 >= F[fi]) { frame(mark, 'cross_t+' + F[fi]); fi++; } await sleep(100); }
  mark('walk-arrived', (await w) || null); await sleep(300);
  await interact(bridge, mark, door.id);
  const t3 = Date.now(); await sleep(300);
  const w3 = bridge.moveTo(48, -40, { timeoutMs: 15000 }).catch(() => ({ ok: false }));
  let done3 = false; w3.then(() => { done3 = true; }); const G = [0.4, 1.0, 1.8, 2.6, 3.4, 4.2, 5.0]; let gi = 0, ch = false;
  while (!(done3 && gi >= G.length) && Date.now() - t3 < 12000) { while (gi < G.length && (Date.now() - t3) / 1000 >= G[gi]) { frame(mark, 'through_t+' + G[gi]); gi++; } const sx = await bridge.getState(); if (!ch && sx.room !== 'ward_7') { ch = true; mark('room-changed', { room: sx.room }); } await sleep(100); }
  mark('walk3-result', (await w3) || null); await sleep(500);
  const s2 = await bridge.getState(); mark('room-after', { room: s2.room, pl: [s2.player.x | 0, s2.player.y | 0] });
  await says.drain(); await sleep(800); mark('end');
};
