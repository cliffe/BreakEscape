// m10 KO checkpoint: after the power room has been entered, a KO wakes the player there, not at the forward post.
// Run with: node --test test/js/m10-ko-checkpoint.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { respawnCheckpointFor } from '../../public/break_escape/js/core/respawn-checkpoint.js';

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

test('combat.respawnCheckpoint is a list: the power room gated by ko_power_passed, then the core gated by wren_fight_lost (last wins)', () => {
    assert.match(ERB, /"combat": \{ "respawnCheckpoint": \[ \{ "room": "power_room", "x": 3.5, "y": 3, "whenGlobal": "ko_power_passed" \}, \{ "room": "core", "x": 3.5, "y": 3.5, "whenGlobal": "wren_fight_lost" \} \] \}/);
    assert.match(ERB, /"ko_power_passed": false,/);
    assert.match(ERB, /"wren_fight_lost": false,/);
    // The engine picks the last entry whose global holds, so a KO after the WREN loss wakes in the core.
    const spec = [{ room: 'power_room', x: 3.5, y: 3, whenGlobal: 'ko_power_passed' }, { room: 'core', x: 3.5, y: 3.5, whenGlobal: 'wren_fight_lost' }];
    const scenario = { combat: { respawnCheckpoint: spec }, rooms: { power_room: {}, core: {} } };
    assert.equal(respawnCheckpointFor(scenario, { ko_power_passed: true, wren_fight_lost: false }, true).room, 'power_room');
    assert.equal(respawnCheckpointFor(scenario, { ko_power_passed: true, wren_fight_lost: true }, true).room, 'core');
    assert.equal(respawnCheckpointFor(scenario, { ko_power_passed: false, wren_fight_lost: false }, true), null);
});

test('the room_entered:power_room mapping sits before the office-delta rows in HaX\'s list (append-only), once only', () => {
    const maps = npcMappings('agent_0x99');
    // Found by content: later deltas append after it (office-life delta 4.1 adds six rows).
    const idx = maps.findIndex((l) => /"eventPattern": "room_entered:power_room"/.test(l) && /ko_power_passed/.test(l));
    assert.ok(idx >= 0, 'ko_power_passed row present');
    const row = maps[idx];
    assert.match(row, /"onceOnly": true/);
    assert.match(row, /"setGlobal": \{ "ko_power_passed": true \}/);
    assert.equal(maps.filter((l) => /ko_power_passed/.test(l)).length, 1);
    // Append order: the six office-delta rows (struck setters, texts, clearers) come after it.
    const firstDelta = maps.findIndex((l) => /fp_darren_struck|fp_sofia_struck/.test(l));
    assert.ok(firstDelta > idx, 'office-delta rows are appended after the ko_power_passed row');
});
