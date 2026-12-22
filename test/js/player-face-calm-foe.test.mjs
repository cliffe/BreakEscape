// A punch thrown beside a calm NPC the scenario wrote as a possible foe turns to them (m04 Relay: 175 presses, no sign why
// nothing happened). It must not turn to staff, to a second person after a knockout, or away from something already in front.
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

function setup({ sprites, records = {}, hostile = [], ko = [], immune = [], held = [], nonCombatant = [], chairs = [], facing = 'left' }) {
  window.player = { x: 100, y: 100, isAtlas: true, lastDirection: facing, direction: facing };
  window.rooms = { r: { npcSprites: sprites } };
  window.chairs = chairs;
  window.roomDormancy = undefined;
  window.npcManager = { getNPC: (id) => records[id] || null };
  window.npcHostileSystem = {
    isNPCHostile: (id) => hostile.includes(id), isNPCKO: (id) => ko.includes(id), isNPCKOImmune: (id) => immune.includes(id),
    isNPCWakeHeld: (id) => held.includes(id), isNPCNonCombatant: (id) => nonCombatant.includes(id), getState: () => ({})
  };
  const pc = Object.create(PlayerCombat.prototype);
  pc.lastHitLandedAt = 0;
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
    'knocked out': { sprites: s(), records: { n: FOE }, ko: ['n'] },
    'koImmune': { sprites: s(), records: { n: FOE }, immune: ['n'] },
    'nonCombatant': { sprites: s(), records: { n: FOE }, nonCombatant: ['n'] },
    'wake held': { sprites: s(), records: { n: FOE }, held: ['n'] },
    'static sprite': { sprites: [npc('n', 128, 100, { _staticNpc: true })], records: { n: FOE } },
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

test('attack() turns to a calm foe; a right-click aims where it was pointed', () => {
  const throwOne = (toward) => {
    const pc = setup({ sprites: [npc('relay', 128, 100)], records: { relay: FOE } });
    Object.assign(pc, { comboStep: -1, lastPunchEndedAt: 0, pressLog: [], pressSeq: 0, canPunch: () => true, isStunned: () => false, notePress() {}, makeThrow: () => ({}), punch: () => true });
    pc.attack(toward);
    return facing();
  };
  assert.equal(throwOne(null), 'right');
  assert.equal(throwOne({ x: 0, y: 100 }), 'left');
});

test('a punch that lands is what starts the pause', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../public/break_escape/js/systems/player-combat.js', import.meta.url), 'utf8');
  assert.match(src, /if \(hitCount > 0\) \{\s*this\.lastHitLandedAt = Date\.now\(\);/);
});
