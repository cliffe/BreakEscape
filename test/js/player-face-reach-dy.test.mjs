// faceNearestHostile turns the player toward the hostile's reach point (sprite.y + _reachDy), the same point the range test
// and the punch cone use. Against a tall NPC (dagon, _reachDy 25) the player standing at his feet used to face up and miss.
// Run with: bin/test-js test/js/player-face-reach-dy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD } from './helpers/engine-module-url.mjs';

globalThis.window = globalThis;
const stubs = {
  'systems/interaction-walls.js': 'export const wallClearFrom = () => true; export const playerFeet = (p) => ({ x: p.x, y: p.y + 31 }); export const feetClear = () => true; export const doorGapRects = () => [];',
  'utils/constants.js': STUB_OVERHEAD,
  'utils/knockback.js': STUB_KNOCKBACK
};
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs }));

function setup(reachDy, playerY) {
  const sprite = { npcId: 'boss', x: 100, y: 100, visible: true, active: true };
  if (reachDy) sprite._reachDy = reachDy;
  window.player = { x: 100, y: playerY, lastDirection: 'left', direction: 'left' };
  window.rooms = { r: { npcSprites: [sprite] } };
  window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false, getState: () => ({ bystander: false }) };
  return { pc: Object.create(PlayerCombat.prototype), sprite };
}

test('a tall hostile (_reachDy 25), player level with his feet: faces down and the cone lands', () => {
  const { pc, sprite } = setup(25, 113); // 13 px below the sprite centre, 12 px above the reach point
  assert.equal(pc.faceNearestHostile(64), true);
  assert.equal(window.player.direction, 'down');
  assert.equal(window.player.lastDirection, 'down');
  assert.equal(pc.isInCone(window.player.x, window.player.y, sprite.x, sprite.y + sprite._reachDy, window.player.direction, 32), true);
});

test('_reachDy 0: behaviour unchanged, faces the sprite centre', () => {
  const { pc } = setup(0, 113);
  assert.equal(pc.faceNearestHostile(64), true);
  assert.equal(window.player.direction, 'up');
  const s2 = setup(0, 80);
  assert.equal(s2.pc.faceNearestHostile(64), true);
  assert.equal(window.player.direction, 'down');
});

test('interactions.js aims its hostile-NPC punches at the reach point', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../public/break_escape/js/systems/interactions.js', import.meta.url), 'utf8');
  assert.match(src, /attack\(\{ x: sprite\.x, y: sprite\.y \+ \(sprite\._reachDy \|\| 0\) \}\)/);
  assert.match(src, /attack\(\{ x: npcSprite\.x, y: npcSprite\.y \+ \(npcSprite\._reachDy \|\| 0\) \}\)/);
});
