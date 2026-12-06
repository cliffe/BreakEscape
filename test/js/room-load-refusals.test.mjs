// Console noise: a speculative room load (an NPC walking in from cafe_porch, a route pre-load) the
// server refuses with 403 is "not yet", not an error, and is not repeated until the room is unlocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const { isKnownLocked, createRefusalMemo, REFUSAL_TTL_MS } =
    await import(pathToFileURL(join(js, 'systems/room-load-refusals.js')));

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

test('isKnownLocked: scenario locked, no open door', () => {
    const scenario = { rooms: { vault: { locked: true }, hall: {}, porch: { locked: false } } };
    const door = (room, locked) => ({ doorProperties: { connectedRoom: room, locked } });
    const rooms = { lobby: { doorSprites: [door('vault', true)] } };
    assert.equal(isKnownLocked('vault', { scenario, rooms }), true);
    assert.equal(isKnownLocked('vault', { scenario, rooms: { lobby: { doorSprites: [door('vault', false)] } } }), false);
    assert.equal(isKnownLocked('hall', { scenario, rooms }), false, 'not locked in the scenario: the server decides');
    assert.equal(isKnownLocked('porch', { scenario, rooms }), false);
    assert.equal(isKnownLocked('nowhere', { scenario, rooms }), false);
    assert.equal(isKnownLocked('vault', {}), false);
});

test('a refusal noted with a stale generation is dropped (the room was unlocked while the request was in flight)', () => {
    const memo = createRefusalMemo();
    const gen = memo.generation('porch');
    memo.clear('porch');                       // the unlock lands before the server's 403 comes back
    assert.equal(memo.note('porch', gen), false);
    assert.equal(memo.has('porch'), false, 'the open room is not marked refused');
    assert.equal(memo.note('porch', memo.generation('porch')), true, 'a current generation is recorded');
    assert.equal(memo.has('porch'), true);
});
