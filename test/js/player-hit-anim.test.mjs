import test from 'node:test';
import assert from 'node:assert/strict';
import { playerHitAnimKey, playerResumeAnimKey } from '../../public/break_escape/js/systems/npc-combat.js';

// player.js registers the atlas 'taking-punch' as 'hit_<compass>'.
test('playerHitAnimKey maps all 8 facings to the registered hit_ keys', () => {
  const expected = {
    down: 'hit_south', up: 'hit_north', left: 'hit_west', right: 'hit_east',
    'down-left': 'hit_south-west', 'down-right': 'hit_south-east',
    'up-left': 'hit_north-west', 'up-right': 'hit_north-east'
  };
  for (const [dir, key] of Object.entries(expected)) assert.equal(playerHitAnimKey(dir), key);
  assert.equal(playerHitAnimKey(undefined), 'hit_south');
});

test('playerResumeAnimKey returns walk when moving, idle otherwise', () => {
  const all = new Set(['idle-down', 'walk-down', 'walk-right']);
  const has = (k) => all.has(k);
  assert.equal(playerResumeAnimKey(false, 'down', has), 'idle-down');
  assert.equal(playerResumeAnimKey(true, 'down', has), 'walk-down');
  assert.equal(playerResumeAnimKey(true, 'left', has), 'walk-right');
  assert.equal(playerResumeAnimKey(false, 'up', has), null);
});

test('player.js gives the mapped "hit" type a non-looping config', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../public/break_escape/js/core/player.js', import.meta.url), 'utf8');
  assert.match(src, /'hit':\s*\{\s*frameRate:\s*12,\s*repeat:\s*0/);
});
