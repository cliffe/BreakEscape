// loadRoom(roomId, { preview: true }) in core/rooms.js (room preload S2). loadRoom is sliced out of
// the source and run with stubbed collaborators (rooms.js needs Phaser), like load-room-idempotent.
// Run with: node test/js/rooms-preview-load.test.mjs
import { createRefusalMemo, isKnownLocked } from '../../public/break_escape/js/systems/room-load-refusals.js';
import { createRoomPreload } from '../../public/break_escape/js/systems/room-preload.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/core/rooms.js');
const src = readFileSync(file, 'utf8');
const start = src.indexOf('async function loadRoom(roomId, opts = {})');
const end = src.indexOf('export function initializeRooms');
assert.ok(start > 0 && end > start, 'could not find loadRoom');
const body = src.slice(start, end);

function build({ search = '?preload=1', status = 200, promoted = false } = {}) {
    const calls = { fetch: [], order: [], reveal: [] };
    const roomDataCache = new Map();
    const roomRefusals = createRefusalMemo();
    const roomLoadsInFlight = new Map();
    let currentRoom = 'hub';
    const win = {
        roomPositions: { kitchen: {}, vault: {}, porch: {} },
        rooms: { hub: { id: 'hub' } },
        breakEscapeConfig: { gameId: 9 },
        gameScenario: { rooms: {} },
        location: { search },
        npcLazyLoader: { loadNPCsForRoom: async (id) => { calls.order.push(`npcs:${id}:roomExists=${!!win.rooms[id]}`); } },
        roomDormancy: {
            beginBuild: (id) => calls.order.push(`beginBuild:${id}`),
            endBuild: (id) => calls.order.push(`endBuild:${id}`),
            wakeForPlayer: (id) => calls.order.push(`wake:${id}`)
        }
    };
    win.roomPreload = createRoomPreload({ win, pacerOptions: { schedule: (fn) => setTimeout(fn, 1) } });
    globalThis.window = win;
    globalThis.fetch = async (url) => {
        calls.fetch.push(url);
        if (status !== 200) return { ok: false, status, statusText: 'x' };
        return { ok: true, status: 200, json: async () => ({ room: { type: 'room_office', objects: [{}, {}], npcs: [{}] }, preview: true, promoted }) };
    };
    const createRoom = (id) => { calls.order.push(`create:${id}`); win.rooms[id] = { id }; };
    const revealRoom = (id, opts) => { calls.order.push(`reveal:${id}`); calls.reveal.push([id, opts]); if (!opts) currentRoom = id; else if (opts.setCurrent !== false) currentRoom = id; };
    const loadRoom = new Function('roomDataCache', 'createRoom', 'revealRoom', 'roomLoadsInFlight', 'roomRefusals', 'isKnownLocked',
        `${body}; return loadRoom;`)(roomDataCache, createRoom, revealRoom, roomLoadsInFlight, roomRefusals, isKnownLocked);
    return { loadRoom, calls, win, roomDataCache, roomLoadsInFlight, current: () => currentRoom };
}

const quiet = { log: console.log, error: console.error };
const silent = async (fn) => { console.log = () => {}; console.error = () => {}; try { return await fn(); } finally { Object.assign(console, quiet); } };

test('default off: a preview load makes no request and builds nothing', async () => {
    const h = build({ search: '' });
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.deepEqual(h.calls.fetch, []);
    assert.equal(h.win.rooms.kitchen, undefined);
});

test('?nopreload=1 beats ?preload=1: no request', async () => {
    const h = build({ search: '?preload=1&nopreload=1' });
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.deepEqual(h.calls.fetch, []);
});

test('a preview fetches ?preview=1 (with preload=1 when forced by the URL) and builds the room dormant', async () => {
    const h = build();
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.deepEqual(h.calls.fetch, ['/break_escape/games/9/room/kitchen?preview=1&preload=1']);
    assert.equal(h.win.rooms.kitchen.dormant, true);
    assert.equal(h.win.rooms.kitchen.unpromoted, true);
    assert.deepEqual(h.calls.reveal, [['kitchen', { setCurrent: false }]]);
    assert.equal(h.current(), 'hub', 'currentRoom untouched');
});

test('with the scenario flag alone the request carries no preload=1; a promoted room is not unpromoted', async () => {
    const h = build({ search: '', promoted: true });
    h.win.gameScenario.roomPreload = true;
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.deepEqual(h.calls.fetch, ['/break_escape/games/9/room/kitchen?preview=1']);
    assert.equal(h.win.rooms.kitchen.dormant, true);
    assert.equal(h.win.rooms.kitchen.unpromoted, undefined);
});

test('build order: beginBuild before the NPCs register, flags not on rooms[id] before createRoom, endBuild after the reveal', async () => {
    const h = build();
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.deepEqual(h.calls.order, ['beginBuild:kitchen', 'npcs:kitchen:roomExists=false', 'create:kitchen', 'reveal:kitchen', 'endBuild:kitchen']);
});

test('a refused preview is quiet, memoised, and asked again once the reach generation moves', async () => {
    const h = build({ status: 403 });
    await silent(() => h.loadRoom('porch', { preview: true }));
    await silent(() => h.loadRoom('porch', { preview: true }));
    assert.equal(h.calls.fetch.length, 1, 'second ask is skipped');
    assert.equal(h.win.rooms.porch, undefined);
    h.win.roomPreload.bumpReach();
    await silent(() => h.loadRoom('porch', { preview: true }));
    assert.equal(h.calls.fetch.length, 2);
});

test('a preview never uses the general refusal memo, and a general refusal does not block a preview', async () => {
    const h = build({ status: 403 });
    await silent(() => h.loadRoom('porch', { speculative: true }));
    assert.equal(h.calls.fetch.length, 1);
    await silent(() => h.loadRoom('porch', { preview: true }));
    assert.equal(h.calls.fetch.length, 2);
});

test('a preview of a room the unlock answer already cached is left to the player load', async () => {
    const h = build();
    h.roomDataCache.set('vault', { type: 'room_office' });
    await silent(() => h.loadRoom('vault', { preview: true }));
    assert.deepEqual(h.calls.fetch, []);
    assert.equal(h.roomDataCache.has('vault'), true);
});

test('previewing twice at once shares one fetch and one build', async () => {
    const h = build();
    await silent(() => Promise.all([h.loadRoom('kitchen', { preview: true }), h.loadRoom('kitchen', { preview: true })]));
    assert.equal(h.calls.fetch.length, 1);
    assert.equal(h.calls.order.filter(s => s.startsWith('create')).length, 1);
});

test('a player load that meets an in-flight preview joins it: no second fetch, the room wakes', async () => {
    const h = build();
    const preview = h.loadRoom('kitchen', { preview: true });
    const player = h.loadRoom('kitchen');
    await silent(() => Promise.all([preview, player]));
    assert.equal(h.calls.fetch.length, 1);
    assert.equal(h.calls.order.filter(s => s.startsWith('create')).length, 1);
    assert.ok(h.calls.order.includes('wake:kitchen'));
});

test('the paced build waits while a player load is in flight', async () => {
    const h = build();
    // a player load for another room is in flight (its fetch has not answered)
    let release;
    globalThis.fetch = (url) => { h.calls.fetch.push(url); return url.includes('vault') ? new Promise((r) => { release = () => r({ ok: true, status: 200, json: async () => ({ room: { objects: [] } }) }); }) : Promise.resolve({ ok: true, status: 200, json: async () => ({ room: { objects: [] }, promoted: false }) }); };
    const player = h.loadRoom('vault');
    const preview = h.loadRoom('kitchen', { preview: true });
    await new Promise(r => setTimeout(r, 20));
    assert.equal(h.win.rooms.kitchen, undefined, 'not built while the player load is in flight');
    release();
    await silent(() => Promise.all([player, preview]));
    assert.ok(h.win.rooms.kitchen && h.win.rooms.vault);
    assert.ok(h.calls.order.indexOf('create:vault') < h.calls.order.indexOf('create:kitchen'));
});

test('a normal load is unchanged: reveal is called with the room id only and no flags are set', async () => {
    const h = build();
    await silent(() => h.loadRoom('vault'));
    assert.deepEqual(h.calls.fetch, ['/break_escape/games/9/room/vault']);
    assert.deepEqual(h.calls.reveal, [['vault', undefined]]);
    assert.equal(h.win.rooms.vault.dormant, undefined);
    assert.ok(!h.calls.order.some(s => s.includes('Build')));
});

test('revealRoom takes setCurrent and only writes currentRoom when it is not false', () => {
    assert.match(src, /export function revealRoom\(roomId, \{ setCurrent = true \} = \{\}\)/);
    assert.match(src, /if \(setCurrent\) currentRoom = roomId;/);
});
