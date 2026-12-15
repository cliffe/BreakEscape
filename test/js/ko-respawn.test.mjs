// KO respawn boot: the pure module (core/ko-respawn.js, no imports).
// Run with: node --test test/js/ko-respawn.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const M = await import(pathToFileURL(join(here, '../../public/break_escape/js/core/ko-respawn.js')).href);

// chooseBootRoom: checkpoint, then a resumeSpawn room, then the start room (never a nearby room)
const positions = { lobby: 1, hall: 1, arena: 1, annex: 1, vault: 1 };
const ok = (id) => ({ ok: true, status: 200, id });
const refuse = { ok: false, status: 403 };
function fetcher(plan, calls = []) {
    return async (id) => {
        calls.push(id);
        const v = plan[id];
        if (v === 'throw') throw new Error('network');
        return v || refuse;
    };
}
const args = (over = {}) => ({ checkpoint: null, resumeAt: null, startRoom: 'lobby', roomPositions: positions, ...over });

test('the default boot is the start room: no checkpoint, no resume room', async () => {
    const calls = [];
    const r = await M.chooseBootRoom(args({ fetchRoom: fetcher({ lobby: ok('l') }, calls) }));
    assert.equal(r.mode, 'start'); assert.equal(r.roomId, 'lobby'); assert.equal(r.loadFollowsRespawn, false);
    assert.deepEqual(calls, ['lobby']);
});

test('chooseBootRoom: a room missing from roomPositions is skipped with no fetch', async () => {
    const calls = [];
    const r = await M.chooseBootRoom(args({ checkpoint: { room: 'ghost2', x: 1, y: 1 }, resumeAt: { room: 'ghost3', x: 1, y: 1 }, fetchRoom: fetcher({ lobby: ok('lobby') }, calls) }));
    assert.equal(r.mode, 'start');
    assert.deepEqual(calls, ['lobby']);
});

test('chooseBootRoom: a checkpoint wins and follows the respawn; a refused or throwing one falls to the start room', async () => {
    const cp = { room: 'vault', x: 2, y: 3 };
    let r = await M.chooseBootRoom(args({ checkpoint: cp, fetchRoom: fetcher({ vault: ok('v'), lobby: ok('l') }) }));
    assert.equal(r.mode, 'checkpoint'); assert.equal(r.roomId, 'vault'); assert.equal(r.loadFollowsRespawn, true); assert.equal(r.resumeAt, null);
    r = await M.chooseBootRoom(args({ checkpoint: cp, fetchRoom: fetcher({ vault: refuse, lobby: ok('l') }) }));
    assert.equal(r.mode, 'start'); assert.equal(r.roomId, 'lobby');
    r = await M.chooseBootRoom(args({ checkpoint: cp, fetchRoom: fetcher({ vault: 'throw', lobby: ok('l') }) }));
    assert.equal(r.mode, 'start'); assert.equal(r.roomId, 'lobby');
});

test('chooseBootRoom: a resumeSpawn room is used when there is no checkpoint, dropped when refused', async () => {
    const resumeAt = { room: 'annex', x: 4, y: 4 };
    let r = await M.chooseBootRoom(args({ resumeAt, fetchRoom: fetcher({ annex: ok('x') }) }));
    assert.equal(r.mode, 'resume'); assert.equal(r.roomId, 'annex'); assert.equal(r.resumeAt, resumeAt); assert.equal(r.loadFollowsRespawn, false);
    r = await M.chooseBootRoom(args({ resumeAt, fetchRoom: fetcher({ lobby: ok('l') }) }));
    assert.equal(r.mode, 'start'); assert.equal(r.roomId, 'lobby'); assert.equal(r.resumeAt, null, 'a refused resume room is dropped');
});

test('chooseBootRoom: a room-less resumeAt stays on the start room', async () => {
    const roomless = { x: 5, y: 6 };
    const r = await M.chooseBootRoom(args({ resumeAt: roomless, fetchRoom: fetcher({ lobby: ok('l') }) }));
    assert.equal(r.mode, 'start'); assert.equal(r.resumeAt, roomless);
});

test('chooseBootRoom: a rejecting start-room fetch rethrows; a failed one returns the failing response', async () => {
    await assert.rejects(M.chooseBootRoom(args({ fetchRoom: fetcher({ lobby: 'throw' }) })), /network/);
    const r = await M.chooseBootRoom(args({ fetchRoom: fetcher({}) }));
    assert.equal(r.mode, 'start'); assert.equal(r.response.ok, false);
});

test('no nearby-wake exports remain (removed 16 Dec)', () => {
    for (const name of ['wakeCandidates', 'usableWakeRooms', 'takeKoSpot', 'saveKoSpot', 'createKoTrail', 'createKoWake', 'koWakeSpot']) {
        assert.equal(M[name], undefined, name);
    }
});

// visitedRoomsForBoot: what goes back into window.discoveredRooms after a respawn boot
test('visitedRoomsForBoot: the start room and every locked:false room, never the boot room', () => {
    const rooms = { lobby: { type: 'x' }, hall: { locked: false }, arena: { locked: true }, vault: {}, annex: { locked: false } };
    assert.deepEqual(M.visitedRoomsForBoot(rooms, 'lobby', 'annex'), ['lobby', 'hall']);
    assert.deepEqual(M.visitedRoomsForBoot(rooms, 'lobby', 'lobby'), ['hall', 'annex'], 'a start-room boot leaves the start room a first visit');
});

test('visitedRoomsForBoot: a room still locked is not revealed; junk input gives just the start room', () => {
    assert.deepEqual(M.visitedRoomsForBoot({ a: { locked: true }, b: { locked: 'false' }, c: null }, 'a', 'z'), ['a']);
    assert.deepEqual(M.visitedRoomsForBoot(null, 'a', 'b'), ['a']);
    assert.deepEqual(M.visitedRoomsForBoot(undefined, undefined, 'b'), []);
});
