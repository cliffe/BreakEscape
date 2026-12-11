// Dagon slice B3: the probe's pure parts (tools/playtest/combat-probe-helpers.mjs) and pins on how
// tools/playtest/combat-live-probe.mjs uses them. Run with: bin/test-js test/js/combat-live-probe-helpers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const tools = join(dirname(fileURLToPath(import.meta.url)), '../../tools/playtest');
const H = await import(join(tools, 'combat-probe-helpers.mjs'));
const probe = readFileSync(join(tools, 'combat-live-probe.mjs'), 'utf8');

test('walkOutMs: from the centre of a 2-tile ring to just outside it', () => {
  // 64 px radius + 24 px pad = 88 px at 150 px/s = 587 ms
  assert.equal(H.walkOutMs(64, 0), 587);
  assert.equal(H.walkOutMs(64, 40), 320);
  assert.equal(H.walkOutMs(64, 90), 0);
});

// live P0 run: 9 rings, the one hit stopped 62 px out of a 64 px ring and the misses at 65-66 px (bare edge)
test('step-out target: radius plus a clearance of at least 20 px, not the bare edge', () => {
  assert.ok(H.RING_PAD_PX >= 20);
  const r = 64;
  // at 70 px (past the edge, inside the clearance) the player still has to walk out
  assert.ok(H.walkOutMs(r, r + 6) > 0, 'a player 6 px outside the edge is not yet clear');
  assert.equal(H.walkOutMs(r, r + 20), Math.ceil(((H.RING_PAD_PX - 20) / 150) * 1000));
  const plan = H.ringPlan({ windUpMs: 2000, radiusTiles: 2, player: { x: r + 6, y: 0 }, centre: { x: 0, y: 0 } });
  assert.equal(plan.needed, true, 'a ring step-out is planned from 6 px outside the edge');
  assert.equal(H.ringPlan({ windUpMs: 2000, radiusTiles: 2, player: { x: r + 30, y: 0 }, centre: { x: 0, y: 0 } }).needed, false);
});

test('ringPlan: step out at windUpMs - walk-out time - 800 ms, away from the centre', () => {
  const plan = H.ringPlan({ windUpMs: 2000, radiusTiles: 2, player: { x: 100, y: 100 }, centre: { x: 100, y: 100 } });
  assert.equal(plan.needed, true);
  assert.equal(plan.walkMs, 587);
  assert.equal(plan.startAfterMs, 2000 - 587 - 800);
  assert.equal(plan.landsAfterMs, 2000);
  const east = H.ringPlan({ windUpMs: 2000, radiusTiles: 2, player: { x: 130, y: 100 }, centre: { x: 100, y: 100 } });
  assert.deepEqual(east.keys, ['ArrowRight']);
  const far = H.ringPlan({ windUpMs: 2000, radiusTiles: 2, player: { x: 400, y: 100 }, centre: { x: 100, y: 100 } });
  assert.equal(far.needed, false);
  assert.equal(far.startAfterMs, null);
  assert.deepEqual(far.keys, []);
});

test('ringPlan: a short wind-up starts the step-out at once, never in the past', () => {
  const plan = H.ringPlan({ windUpMs: 600, radiusTiles: 2, player: { x: 0, y: 0 }, centre: { x: 0, y: 0 } });
  assert.equal(plan.startAfterMs, 0);
});

test('awayKeys: the dominant axes, a dead zone, and a fallback axis', () => {
  assert.deepEqual(H.awayKeys({ x: 0, y: 50 }, { x: 40, y: 0 }), ['ArrowLeft', 'ArrowDown']);
  assert.deepEqual(H.awayKeys({ x: 3, y: -50 }, { x: 0, y: 0 }), ['ArrowUp']);
  assert.deepEqual(H.awayKeys({ x: 0, y: 0 }, { x: 0, y: 0 }), ['ArrowDown']);
});

test('ringPhase: punch, then step, then done after the wave and the grace', () => {
  const plan = H.ringPlan({ windUpMs: 2000, radiusTiles: 2, player: { x: 0, y: 0 }, centre: { x: 0, y: 0 } });
  assert.equal(H.ringPhase(plan, 0), 'punch');
  assert.equal(H.ringPhase(plan, plan.startAfterMs - 1), 'punch');
  assert.equal(H.ringPhase(plan, plan.startAfterMs), 'step');
  assert.equal(H.ringPhase(plan, 2000), 'step');
  assert.equal(H.ringPhase(plan, 2250), 'done');
  const out = H.ringPlan({ windUpMs: 2000, radiusTiles: 2, player: { x: 900, y: 0 }, centre: { x: 0, y: 0 } });
  assert.equal(H.ringPhase(out, 1000), 'hold', 'a ring that is not needed holds still');
  assert.equal(H.ringPhase(out, 2000), 'hold');
  assert.equal(H.ringPhase(out, 2250), 'done', 'done once the wave has landed, needed or not');
});

test('nearestTarget: nearest live, visible, hostile, not KO; ties to the first; null when none', () => {
  const me = { x: 0, y: 0 };
  const c = [
    { id: 'boss', x: 300, y: 0, hostile: true, ko: false, visible: true },
    { id: 'add', x: 100, y: 0, hostile: true, ko: false, visible: true },
    { id: 'dead', x: 10, y: 0, hostile: true, ko: true, visible: true },
    { id: 'calm', x: 20, y: 0, hostile: false, ko: false, visible: true },
    { id: 'hidden', x: 30, y: 0, hostile: true, ko: false, visible: false }
  ];
  assert.equal(H.nearestTarget(c, me), 'add');
  assert.equal(H.nearestTarget(c.filter((x) => x.id !== 'add'), me), 'boss');
  assert.equal(H.nearestTarget([{ id: 'a', x: 5, y: 0, hostile: true }, { id: 'b', x: 0, y: 5, hostile: true }], me), 'a');
  assert.equal(H.nearestTarget(c.filter((x) => ['dead', 'calm', 'hidden'].includes(x.id)), me), null);
  assert.equal(H.nearestTarget([], me), null);
});

test('shouldRestart: only after a player KO and below the limit', () => {
  assert.equal(H.shouldRestart({ playerKo: true, restarts: 0, max: 2 }), true);
  assert.equal(H.shouldRestart({ playerKo: true, restarts: 1, max: 2 }), true);
  assert.equal(H.shouldRestart({ playerKo: true, restarts: 2, max: 2 }), false);
  assert.equal(H.shouldRestart({ playerKo: false, restarts: 0, max: 2 }), false);
  assert.equal(H.shouldRestart({ playerKo: true, restarts: 0, max: 0 }), false);
});

test('hpDamageTo: down to the target, never to 0 and never a heal', () => {
  assert.equal(H.hpDamageTo(100, 10), 90);
  assert.equal(H.hpDamageTo(100, 0), 99);
  assert.equal(H.hpDamageTo(8, 10), 0);
  assert.equal(H.hpDamageTo(100, 'x'), 0);
});

test('addTargetSlice keeps time and damage per target', () => {
  const t = {};
  H.addTargetSlice(t, 'boss', 100.4, 3);
  H.addTargetSlice(t, 'add', 50, 0);
  H.addTargetSlice(t, 'boss', 20, -5);
  assert.deepEqual(t, { boss: { ms: 120, damage: 3 }, add: { ms: 50, damage: 0 } });
});

test('tallyRings: waves pair to wind-ups; hits and blocks are taken, stepped misses avoided', () => {
  const windups = [{ npcId: 'b', ring: 1, stepped: true }, { npcId: 'b', ring: 1, stepped: false }, { npcId: 'b', ring: 1, stepped: true }];
  const waves = [{ npcId: 'b', ring: 1, outcome: 'miss' }, { npcId: 'b', ring: 1, outcome: 'hit' }, { npcId: 'b', ring: 1, outcome: 'miss' }];
  assert.deepEqual(H.tallyRings(windups, waves), { ringsSeen: 3, ringsTaken: 1, ringsAvoided: 2, windups: 3 });
  assert.deepEqual(H.tallyRings([{ npcId: 'b', ring: 1, stepped: false }], [{ npcId: 'b', ring: 1, outcome: 'miss' }]), { ringsSeen: 1, ringsTaken: 0, ringsAvoided: 0, windups: 1 });
  assert.equal(H.tallyRings([{ npcId: 'b', ring: 1, stepped: true }], [{ npcId: 'b', ring: 1, outcome: 'blocked' }]).ringsTaken, 1);
});

test('ring-avoiding policies: read styles step out, mash styles stay in', () => {
  for (const p of ['read', 'read-human', 'guess-early', 'read-punch']) assert.equal(H.ringAvoiding(p), true, p);
  for (const p of ['mash', 'mash-approach', 'stand']) assert.equal(H.ringAvoiding(p), false, p);
});

test('the probe takes the five options and uses the helpers', () => {
  for (const flag of ['--player-hp', '--restart-on-ko', '--retarget', '--max-ms']) assert.ok(probe.includes(`'${flag.slice(2)}'`), flag);
  assert.match(probe, /from '\.\/combat-probe-helpers\.mjs'/);
  assert.match(probe, /shouldRestart\(\{ playerKo: true/);
  assert.match(probe, /if \(ringAvoiding\(policy\)\)/);
  assert.match(probe, /nearestTarget\(cands/);
  assert.match(probe, /playerHealth\.damage\(d\)/);
  assert.match(probe, /#game-over-respawn-btn/);
  assert.match(probe, /hostile_area_windup/);
  assert.match(probe, /arg\('max-ms', '60000'\)/);
});

test('the step-out holds real arrow keys; no bridge shortcut moves the player there', () => {
  const block = probe.slice(probe.indexOf('Ring step-out (read-style policies)'), probe.indexOf('// walking: toward the NPC'));
  assert.ok(block.includes('setHeld(new Set(ringAct.plan.keys))'));
  assert.ok(!/moveTo|teleport|player\.setPosition|\.x = /.test(block));
});

test('markEngaged keeps the first engagement; fightTimeMs counts from it and not from the walk in', () => {
  assert.equal(H.markEngaged(null, 5000, false), null);
  assert.equal(H.markEngaged(null, 5000, true), 5000);
  assert.equal(H.markEngaged(5000, 9000, true), 5000);
  assert.equal(H.fightTimeMs(5000, 65000), 60000);
  assert.equal(H.fightTimeMs(null, 65000), null);
  assert.equal(H.fightTimeMs(70000, 65000), 0);
});

test('the probe records the fight time from first engagement beside the walk-in-inclusive time', () => {
  assert.match(probe, /res\.elapsedMs = Date\.now\(\) - t0/);
  assert.match(probe, /res\.fightMs = fightTimeMs\(engagedAtMs, Date\.now\(\)\)/);
  assert.match(probe, /res\.engagedAtMs = /);
  assert.match(probe, /res\.fightToKoMs = /);
  // all three engagement points mark it: a punch press, a landed hit on the target, a hit taken
  assert.match(probe, /async function pressF\(\) \{\n  if \(fDown\) return; fDown = true;\n  engagedAtMs = markEngaged\(engagedAtMs, Date\.now\(\), true\);/);
  assert.match(probe, /s\.nHp < lastNpcHp\) \{ res\.punchesLanded\+\+; lastLandedAt = now; engagedAtMs = markEngaged/);
  assert.match(probe, /s\.pHp < lastPHp\) engagedAtMs = markEngaged/);
});

test('revealPlan reveals on a first load and after a Respawn reload, not on a reused game, and never an empty list', () => {
  assert.deepEqual(H.revealPlan({ ids: ['a', 'b'], reuseGame: null, afterRespawn: false }), ['a', 'b']);
  assert.deepEqual(H.revealPlan({ ids: ['a'], reuseGame: 'g1', afterRespawn: false }), []);
  assert.deepEqual(H.revealPlan({ ids: ['a'], reuseGame: 'g1', afterRespawn: true }), ['a']);
  assert.deepEqual(H.revealPlan({ ids: ['a'], reuseGame: null, afterRespawn: true }), ['a']);
  assert.deepEqual(H.revealPlan({ ids: [], reuseGame: null, afterRespawn: true }), []);
  assert.deepEqual(H.revealPlan({ ids: ['', 'a'], reuseGame: null, afterRespawn: false }), ['a']);
});

test('the probe re-applies --reveal after the Respawn reload, before it re-enters the room', () => {
  const i = probe.indexOf('afterRespawn: true');
  assert.ok(i > 0, 'revealPlan afterRespawn call');
  const block = probe.slice(probe.lastIndexOf('await afterLoad();', i), i + 400);
  assert.match(block, /await revealHidden\(revealPlan\(\{ ids: revealIds, reuseGame, afterRespawn: true \}\)\);\n\s+if \(enterRoom\)/);
  assert.match(probe, /await revealHidden\(revealPlan\(\{ ids: revealIds, reuseGame, afterRespawn: false \}\)\);/);
  assert.match(probe, /type: 'reveal_hostiles', npcs: list/);
});
