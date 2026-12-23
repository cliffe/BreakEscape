// A punch thrown beside a calm NPC the scenario wrote as a possible foe turns to them (m04 Relay: 175 presses, no sign why
// nothing happened). It must not turn to staff, to a second person after a knockout, or away from something already in front.
// The press that turns throws nothing; the next one does.
// Run with: bin/test-js test/js/player-face-calm-foe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD } from './helpers/engine-module-url.mjs';

globalThis.window = globalThis;
const stubs = {
  'systems/interaction-walls.js': 'export const wallClearFrom = (a, s) => !s.walled; export const playerFeet = (p) => ({ x: p.x, y: p.y + 31 }); export const feetClear = () => true; export const doorGapRects = () => [];',
  'utils/constants.js': STUB_OVERHEAD,
  'utils/knockback.js': STUB_KNOCKBACK
};
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));

const body = (x, y) => ({ left: x - 9, right: x + 9, top: y - 5, bottom: y + 5, width: 18, height: 10 });
// An atlas sprite: its feet (the punch origin, and its body) are 31 px below its centre
const npc = (id, x, y, over = {}) => ({ npcId: id, x, y, visible: true, active: true, body: body(x, y + 31), ...over });
const FOE = { behavior: { hostile: { leash: true } } };

function setup({ sprites, records = {}, hostile = [], ko = [], immune = [], held = [], nonCombatant = [], chairs = [], leaving = [], working, facing = 'left' }) {
  window.player = { x: 100, y: 100, isAtlas: true, lastDirection: facing, direction: facing, shown: [], anims: { play: (k) => window.player.shown.push(k) } };
  window.rooms = { r: { npcSprites: sprites } };
  window.chairs = chairs;
  window.roomDormancy = undefined;
  window.npcManager = { getNPC: (id) => records[id] || null };
  window.npcHostileSystem = {
    isNPCHostile: (id) => hostile.includes(id), isNPCKO: (id) => ko.includes(id), isNPCKOImmune: (id) => immune.includes(id),
    isNPCWakeHeld: (id) => held.includes(id), isNPCNonCombatant: (id) => nonCombatant.includes(id), getState: () => ({})
  };
  window.npcBehaviorManager = { isWalkingOut: (id) => leaving.includes(id), getBehavior: () => (working ? { config: { hostile: working } } : null) };
  const pc = Object.create(PlayerCombat.prototype);
  pc.lastHitLandedAt = 0;
  pc.scene = { anims: { exists: () => true } };
  return pc;
}
const facing = () => window.player.lastDirection;

test('facing away from a calm foe in reach: turns, and the swing then reaches them', () => {
  const s = npc('relay', 128, 100);
  const pc = setup({ sprites: [s], records: { relay: FOE } });
  assert.equal(pc.swingHasTarget(), false);
  assert.equal(pc.faceCalmFoe(64), true);
  assert.equal(facing(), 'right');
  assert.equal(pc.swingHasTarget(), true);
});

test('leaves the facing alone for anyone who is not a standing, fightable, authored foe', () => {
  const s = () => [npc('n', 128, 100)];
  const cases = {
    'no hostile block': { sprites: s(), records: { n: { behavior: {} } } },
    'no record': { sprites: s() },
    'cowers': { sprites: s(), records: { n: { behavior: { hostile: { fightStyle: 'cower' } } } } },
    'bystander with only a leash': { sprites: s(), records: { n: { behavior: { hostile: { leash: true, bystander: true } } } } },
    'knocked out': { sprites: s(), records: { n: FOE }, ko: ['n'] },
    'koImmune': { sprites: s(), records: { n: FOE }, immune: ['n'] },
    'nonCombatant': { sprites: s(), records: { n: FOE }, nonCombatant: ['n'] },
    'wake held': { sprites: s(), records: { n: FOE }, held: ['n'] },
    'static sprite': { sprites: [npc('n', 128, 100, { _staticNpc: true })], records: { n: FOE } },
    'walking out': { sprites: s(), records: { n: FOE }, leaving: ['n'] },
    'set to cower by difficulty': { sprites: s(), records: { n: FOE }, working: { fightStyle: 'cower' } },
    'in arm range of the turn but not of the punch': { sprites: [npc('n', 155, 100)], records: { n: FOE } },
    'hidden': { sprites: [npc('n', 128, 100, { visible: false })], records: { n: FOE } },
    'behind a wall': { sprites: [npc('n', 128, 100, { walled: true })], records: { n: FOE } },
    'out of reach': { sprites: [npc('n', 180, 100)], records: { n: FOE } }
  };
  for (const [name, c] of Object.entries(cases)) {
    const pc = setup(c);
    assert.equal(pc.faceCalmFoe(64), false, name);
    assert.equal(facing(), 'left', name);
  }
});

test('something already in front keeps the swing: another NPC, a chair, a clicked chair', () => {
  const foe = () => npc('relay', 128, 100);
  const records = { relay: FOE };
  assert.equal(setup({ sprites: [foe(), npc('clerk', 72, 100)], records }).faceCalmFoe(64), false);
  const chair = { isSwivelChair: true, x: 72, y: 100, body: body(72, 131) };
  assert.equal(setup({ sprites: [foe()], records, chairs: [chair] }).faceCalmFoe(64), false);
  assert.equal(setup({ sprites: [foe()], records, chairs: [{ ...chair, fixedChair: true }] }).faceCalmFoe(64), true);
  const pc = setup({ sprites: [foe()], records });
  pc.clickedChair = {}; pc.clickedChairUntil = Date.now() + 500;
  assert.equal(pc.faceCalmFoe(64), false);
});

test('presses left over from a fight never turn to a calm foe', () => {
  const pc = setup({ sprites: [npc('relay', 128, 100)], records: { relay: FOE } });
  pc.lastHitLandedAt = Date.now() - 500;
  assert.equal(pc.faceCalmFoe(64), false);
  pc.lastHitLandedAt = Date.now() - 2500;
  assert.equal(pc.faceCalmFoe(64), true);
  const fight = setup({ sprites: [npc('relay', 128, 100), npc('thug', 300, 100)], records: { relay: FOE, thug: FOE }, hostile: ['thug'] });
  assert.equal(fight.faceCalmFoe(64), false);
});

test('a clerk standing between the player and the foe keeps the facing: the turned swing would hit them', () => {
  const records = { relay: FOE, clerk: { behavior: {} } };
  assert.equal(setup({ sprites: [npc('relay', 130, 100), npc('clerk', 122, 100)], records }).faceCalmFoe(64), false);
  assert.equal(setup({ sprites: [npc('relay', 130, 100), npc('clerk', 122, 100)], records, ko: ['clerk'] }).faceCalmFoe(64), true);
});

// attack() with everything but the facing stubbed; `thrown` counts real throws
function thrower(opts) {
  const pc = setup(opts);
  pc.thrown = 0;
  Object.assign(pc, { comboStep: -1, lastPunchEndedAt: 0, pressLog: [], pressSeq: 0, thrownSeq: 0, canPunch: () => true, isStunned: () => false, fightingPaused: () => false, makeThrow: () => ({}), punch: () => { pc.thrown++; return true; }, sceneNow: () => 0 });
  return pc;
}
const relay = () => ({ sprites: [npc('relay', 128, 100)], records: { relay: FOE } });

test('the first press turns and throws nothing; the second throws', () => {
  const pc = thrower(relay());
  assert.equal(pc.attack(), false);
  assert.equal(facing(), 'right');
  assert.equal(pc.thrown, 0);
  assert.deepEqual(window.player.shown, ['idle-right']);
  assert.deepEqual(pc.pressLog, [], 'the turning press is not counted against a later lone press');
  assert.equal(pc.attack(), false, 'a double tap throws nothing');
  assert.equal(pc.thrown, 0);
  pc.calmTurnAt -= 400;
  assert.equal(pc.attack(), true);
  assert.equal(pc.thrown, 1);
});

test('right after a turn, a hostile in reach is still hit at once, and so is a right-click', () => {
  let pc = thrower({ ...relay(), hostile: ['relay'] });
  pc.calmTurnAt = Date.now();
  assert.equal(pc.attack(), true);
  pc = thrower(relay());
  pc.calmTurnAt = Date.now();
  assert.equal(pc.attack({ x: 200, y: 100 }), true);
});

test('a press while walking throws at once and turns nobody', () => {
  const pc = thrower(relay());
  window.player.isMoving = true;
  assert.equal(pc.attack(), true);
  assert.equal(facing(), 'left');
});

test('a foe in a previewed (dormant) room is not turned to', () => {
  const pc = setup(relay());
  window.roomDormancy = { isDormant: () => true };
  assert.equal(pc.faceCalmFoe(64), false);
});

test('a legacy sprite turns left with the flipped right pose', () => {
  const pc = setup({ sprites: [npc('relay', 72, 100)], records: { relay: FOE }, facing: 'right' });
  pc.scene = { anims: { exists: (k) => !k.includes('left') } };
  window.player.setFlipX = (f) => { window.player.flipX = f; };
  assert.equal(pc.faceCalmFoe(64), true);
  assert.deepEqual(window.player.shown, ['idle-right']);
  assert.equal(window.player.flipX, true);
  window.player.lastDirection = 'left';
  window.rooms.r.npcSprites = [npc('relay', 128, 100)];
  assert.equal(pc.faceCalmFoe(64), true);
  assert.equal(window.player.flipX, false, 'a flip left over from the walk is cleared');
});

test('a right-click aims where it was pointed, a queued press never turns, and a hostile comes first and is hit at once', () => {
  let pc = thrower(relay());
  pc.attack({ x: 0, y: 100 });
  assert.equal(facing(), 'left');
  assert.equal(pc.thrown, 1);
  pc = thrower(relay());
  pc.attack(null, { queued: true });
  assert.equal(facing(), 'left');
  pc = thrower({ ...relay(), hostile: ['relay'] });
  pc.attack();
  assert.equal(facing(), 'right');
  assert.equal(pc.thrown, 1);
});

test('a landed hit or a kicked chair starts the pause; a miss does not', () => {
  const swing = (chairs) => {
    const pc = setup({ ...relay(), facing: 'left', chairs });
    pc.kickChair = () => {};
    pc.classifyHits = () => new Map();
    pc.checkForHits();
    return pc.lastHitLandedAt;
  };
  assert.equal(swing([]), 0);
  assert.ok(swing([{ isSwivelChair: true, x: 72, y: 100, body: body(72, 131) }]) > 0);
});
