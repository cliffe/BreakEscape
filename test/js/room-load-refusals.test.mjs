// Console noise: a speculative room load (an NPC walking in from cafe_porch, a route pre-load) the
// server refuses with 403 is "not yet", not an error, and is not repeated until the room is unlocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const { isKnownLocked, createRefusalMemo, REFUSAL_TTL_MS } =
    await import(pathToFileURL(join(js, 'systems/room-load-refusals.js')));
const src = (rel) => readFileSync(join(js, rel), 'utf8');

test('a refusal is remembered once and asked for again only after unlock or the TTL', () => {
    let t = 1000;
    const memo = createRefusalMemo(() => t);
    assert.equal(memo.has('cafe_porch'), false);
    assert.equal(memo.note('cafe_porch'), true, 'first refusal is new (logged once)');
    assert.equal(memo.note('cafe_porch'), false, 'the repeat is not new');
    assert.equal(memo.has('cafe_porch'), true);
    memo.clear('cafe_porch');
    assert.equal(memo.has('cafe_porch'), false, 'unlock clears it');
    memo.note('cafe_porch');
    t += REFUSAL_TTL_MS - 1;
    assert.equal(memo.has('cafe_porch'), true);
    t += 1;
    assert.equal(memo.has('cafe_porch'), false, 'expires: the server can open a room to an NPC route silently');
});

test('isKnownLocked: scenario locked, not unlocked, no open door', () => {
    const scenario = { rooms: { vault: { locked: true }, hall: {}, porch: { locked: false } } };
    const door = (room, locked) => ({ doorProperties: { connectedRoom: room, locked } });
    const rooms = { lobby: { doorSprites: [door('vault', true)] } };
    assert.equal(isKnownLocked('vault', { scenario, unlockedRooms: [], rooms }), true);
    assert.equal(isKnownLocked('vault', { scenario, unlockedRooms: ['vault'], rooms }), false);
    assert.equal(isKnownLocked('vault', { scenario, unlockedRooms: [], rooms: { lobby: { doorSprites: [door('vault', false)] } } }), false);
    assert.equal(isKnownLocked('hall', { scenario, rooms }), false, 'not locked in the scenario: the server decides');
    assert.equal(isKnownLocked('porch', { scenario, rooms }), false);
    assert.equal(isKnownLocked('nowhere', { scenario, rooms }), false);
    assert.equal(isKnownLocked('vault', {}), false);
});

test('rooms.js: only a speculative 403 is quiet; any other failure is still console.error', () => {
    const s = src('core/rooms.js');
    assert.match(s, /async function loadRoomOnce\(roomId, \{ speculative = false \} = \{\}\)/);
    assert.match(s, /if \(speculative && response\.status === 403\) \{[\s\S]*?roomRefusals\.note\(roomId\)[\s\S]*?return;\s*\}\s*console\.error\(`Failed to load room \$\{roomId\}: \$\{response\.status\}/);
    assert.match(s, /if \(speculative\) \{[\s\S]*?isKnownLocked\([\s\S]*?roomRefusals\.has\(roomId\)[\s\S]*?return;/);
    // the unlock answer's roomData and window.clearRoomRefusal both lift the memo
    assert.match(s, /roomDataCache\.set = \(roomId, data\) => \{ roomRefusals\.clear\(roomId\)/);
    assert.match(s, /window\.clearRoomRefusal = /);
});

test('speculative callers pass the flag; the player entering a room does not', () => {
    assert.match(src('systems/npc-walk.js'), /E\.loadRoom\(roomId, \{ speculative: true \}\)/);
    assert.match(src('systems/npc-behavior.js'), /window\.loadRoom\(roomId, \{ speculative: true \}\)\.catch/);
    const doors = src('systems/doors.js');
    assert.doesNotMatch(doors, /speculative/, 'doors.js loads after the handshake: a 403 there is a real error');
    assert.match(src('api-client.js'), /targetType === 'door'[\s\S]{0,120}clearRoomRefusal\?\.\(targetId\)/);
});
