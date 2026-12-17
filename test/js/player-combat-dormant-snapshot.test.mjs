// Room preload S3b R1 m5: the punch snapshot (PlayerCombat.makeThrow) skips every NPC of a dormant room,
// whose sprites stay `visible` behind a camera filter. makeThrow is sliced out of the source and run with
// stubbed collaborators, because player-combat.js needs Phaser.
// Run with: node --test test/js/player-combat-dormant-snapshot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/systems/player-combat.js');
const src = readFileSync(file, 'utf8');
const a = src.indexOf('  makeThrow(step, fresh) {');
const b = src.indexOf('\n  }\n', a);
assert.ok(a > 0 && b > a, 'could not slice makeThrow');
const body = src.slice(a, b + 4).replace('makeThrow(step, fresh) {', 'function makeThrow(step, fresh) {');
const makeThrow = new Function('COMBAT_CONFIG', 'isGone', 'nextCarry', 'PUNCH_COMBO', `${body}; return makeThrow;`)(
    { player: { punchRange: 40 } }, () => false, () => ({ carry: null, carryOpen: [] }), { length: 3 });

function run(dormantRooms) {
    const sprite = (id, x) => ({ npcId: id, visible: true, x, y: 0 });
    globalThis.window = {
        player: { x: 0, y: 0 },
        npcCombat: { isOpenNow: () => false },
        npcHostileSystem: { getState: () => ({ bystander: false }), isNPCHostile: () => true, isNPCKO: () => false },
        rooms: { here: { npcSprites: [sprite('near_a', 10)] }, there: { npcSprites: [sprite('near_b', 12)] } },
        roomDormancy: { isDormant: (id) => dormantRooms.includes(id) }
    };
    const self = { comboCarry: null, sceneNow: () => 0 };
    return [...makeThrow.call(self, 0, true).snapshot].sort();
}

test('a hostile NPC in a dormant room within punch radius is not in the snapshot', () => {
    assert.deepEqual(run(['there']), ['near_a']);
});

test('with no dormant room (preload off) both rooms count, as before', () => {
    assert.deepEqual(run([]), ['near_a', 'near_b']);
});
