// m10 KO checkpoint: after the power room has been entered, a KO wakes the player there, not at the forward post.
// Run with: node --test test/js/m10-ko-checkpoint.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ERB = readFileSync(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');

// The mapping lines of one NPC's eventMappings block, in order (one mapping per line).
function npcMappings(npcId) {
    const start = ERB.indexOf(`"id": "${npcId}",`);
    assert.ok(start >= 0, `npc ${npcId} found`);
    const open = ERB.indexOf('"eventMappings": [', start);
    const close = ERB.indexOf('\n          ]', open);
    return ERB.slice(open, close).split('\n').filter((l) => /^\s*\{ "eventPattern"/.test(l));
}

test('combat.respawnCheckpoint names the power room, gated by ko_power_passed', () => {
    assert.match(ERB, /"combat": \{ "respawnCheckpoint": \{ "room": "power_room", "x": 3.5, "y": 3, "whenGlobal": "ko_power_passed" \} \}/);
    assert.match(ERB, /"ko_power_passed": false,/);
});

test('the room_entered:power_room mapping is the tail of HaX\'s list (append-only), once only', () => {
    const maps = npcMappings('agent_0x99');
    const last = maps[maps.length - 1];
    assert.match(last, /"eventPattern": "room_entered:power_room"/);
    assert.match(last, /"onceOnly": true/);
    assert.match(last, /"setGlobal": \{ "ko_power_passed": true \}/);
    assert.equal(maps.filter((l) => /ko_power_passed/.test(l)).length, 1);
});
