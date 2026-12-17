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

function build({ search = '?preload=1', status = 200, promoted = false, createRoomImpl, npcLoad, beginBuild, schedule = (fn) => setTimeout(fn, 1) } = {}) {
    const calls = { fetch: [], order: [], reveal: [] };
    const roomDataCache = new Map();
    const roomRefusals = createRefusalMemo();
    const roomLoadsInFlight = new Map();
    const building = new Set();
    let currentRoom = 'hub';
    const win = {
        roomPositions: { kitchen: {}, vault: {}, porch: {} },
        rooms: { hub: { id: 'hub' } },
        breakEscapeConfig: { gameId: 9, testBridge: true },
        gameScenario: { rooms: {} },
        location: { search },
        npcLazyLoader: {
            prefetchForRoom: async (id) => { calls.order.push(`prefetch:${id}:slotHeld=${win.roomPreload.slotHeld()}`); },
            loadNPCsForRoom: async (id) => { calls.order.push(`npcs:${id}:roomExists=${!!win.rooms[id]}`); if (npcLoad) await npcLoad(id); }
        },
        roomDormancy: {
            beginBuild: (id) => { calls.order.push(`beginBuild:${id}`); building.add(id); if (beginBuild) beginBuild(id); },
            endBuild: (id) => { calls.order.push(`endBuild:${id}`); building.delete(id); },
            isBuilding: (id) => building.has(id),
            abort: (id) => { calls.order.push(`abort:${id}`); building.delete(id); },
            wakeOnLoad: (id) => calls.order.push(`wake:${id}`)
        }
    };
    win.roomPreload = createRoomPreload({ win, pacerOptions: { schedule } });
    globalThis.window = win;
    globalThis.fetch = async (url) => {
        calls.fetch.push(url);
        if (status !== 200) return { ok: false, status, statusText: 'x' };
        return { ok: true, status: 200, json: async () => ({ room: { type: 'room_office', objects: [{}, {}], npcs: [{}] }, preview: true, promoted }) };
    };
    const createRoom = (id, ...rest) => { calls.order.push(`create:${id}`); if (createRoomImpl) return createRoomImpl(id, win, calls); win.rooms[id] = { id }; };
    const revealRoom = (id, opts) => { calls.order.push(`reveal:${id}`); calls.reveal.push([id, opts]); if (!opts) currentRoom = id; else if (opts.setCurrent !== false) currentRoom = id; };
    const loadRoom = new Function('roomDataCache', 'createRoom', 'revealRoom', 'roomLoadsInFlight', 'roomRefusals', 'isKnownLocked',
        `${body}; return loadRoom;`)(roomDataCache, createRoom, revealRoom, roomLoadsInFlight, roomRefusals, isKnownLocked);
    return { loadRoom, calls, win, roomDataCache, roomLoadsInFlight, current: () => currentRoom, createRoom };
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
});

test('with the scenario flag alone the request carries no preload=1; a promoted room is not unpromoted', async () => {
    const h = build({ search: '', promoted: true });
    h.win.gameScenario.roomPreload = true;
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.deepEqual(h.calls.fetch, ['/break_escape/games/9/room/kitchen?preview=1']);
    assert.equal(h.win.rooms.kitchen.dormant, true);
    assert.equal(h.win.rooms.kitchen.unpromoted, undefined);
});

test('build order: NPC assets fetched outside the slot, then beginBuild, register, create, reveal, endBuild (M1)', async () => {
    const h = build();
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.deepEqual(h.calls.order, ['prefetch:kitchen:slotHeld=false', 'beginBuild:kitchen', 'npcs:kitchen:roomExists=false', 'create:kitchen', 'reveal:kitchen', 'endBuild:kitchen']);
});

test('M1: in-slot time and fetch time are recorded per room, and the slot is free afterwards', async () => {
    const h = build();
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    const st = h.win.roomPreload.pacerStats();
    assert.equal(typeof st.byRoom.kitchen, 'number');
    assert.equal(typeof st.fetchMs.kitchen, 'number');
    assert.equal(h.win.roomPreload.slotHeld(), false);
});

test('M1: a player load that starts after the slot is granted makes the build give it back before createRoom', async () => {
    let startPlayer;
    const gate = new Promise((r) => { startPlayer = r; });
    const h = build({ npcLoad: async () => { await gate; } });
    let releaseVault;
    const baseFetch = globalThis.fetch;
    globalThis.fetch = (url) => url.includes('vault')
        ? new Promise((r) => { releaseVault = () => r({ ok: true, status: 200, json: async () => ({ room: { objects: [] } }) }); })
        : baseFetch(url);
    const preview = h.loadRoom('kitchen', { preview: true });
    await new Promise(r => setTimeout(r, 20));
    assert.ok(h.calls.order.includes('npcs:kitchen:roomExists=false'), 'build is inside the slot, registering NPCs');
    const player = h.loadRoom('vault');          // the player opens a door now
    startPlayer();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(h.win.rooms.kitchen, undefined, 'createRoom did not run in the middle of the player load');
    assert.equal(h.win.roomPreload.slotHeld(), false, 'the slot was given back');
    releaseVault();
    await silent(() => Promise.all([player, preview]));
    assert.ok(h.calls.order.indexOf('create:vault') < h.calls.order.indexOf('create:kitchen'));
});

test('m1: a throw in beginBuild releases the slot, so the next preview is not stuck', async () => {
    let boom = true;
    const h = build({ beginBuild: () => { if (boom) { boom = false; throw new Error('x'); } } });
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.equal(h.win.roomPreload.slotHeld(), false);
    assert.equal(h.win.rooms.kitchen, undefined);
    await silent(() => h.loadRoom('vault', { preview: true }));
    assert.ok(h.win.rooms.vault, 'the next preview builds');
});

test('m2: a throw in createRoom marks the half-built room, ends the build, releases the slot and rejects nothing', async () => {
    const h = build({ createRoomImpl: (id, win) => { win.rooms[id] = { id }; throw new Error('half'); } });
    await silent(() => h.loadRoom('kitchen', { preview: true }));   // resolves: no unhandled rejection
    assert.equal(h.win.rooms.kitchen.buildFailed, true);
    assert.ok(h.calls.order.includes('endBuild:kitchen'));
    assert.equal(h.calls.reveal.length, 0, 'never revealed');
    assert.equal(h.win.roomPreload.slotHeld(), false);
    assert.equal(h.win.roomPreload.isFailed('kitchen'), true);
    assert.equal(h.win.roomPreload.isPreviewing('kitchen'), false);
});

test('S3a R2 N4: a throw in createRoom (build still open) aborts; a throw in endPreview after endBuild does not un-park the room', async () => {
    const early = build({ createRoomImpl: (id, win) => { win.rooms[id] = { id }; throw new Error('half'); } });
    await silent(() => early.loadRoom('kitchen', { preview: true }));
    assert.ok(early.calls.order.includes('abort:kitchen'), 'a build that never finished is aborted as before');
    const late = build();
    const realEnd = late.win.roomPreload.endPreview;
    late.win.roomPreload.endPreview = (id) => { realEnd(id); throw new Error('after endBuild'); };
    await silent(() => late.loadRoom('kitchen', { preview: true }));
    assert.ok(late.calls.order.includes('endBuild:kitchen'), 'endBuild had run');
    assert.ok(!late.calls.order.includes('abort:kitchen'), 'abort would un-park the finished room, so it is not called');
    assert.equal(late.win.rooms.kitchen.buildFailed, true, 'still marked, so a joining player loads it again');
    assert.equal(late.win.roomPreload.slotHeld(), false);
});

test('m2: a throw before the room exists abandons the flags', async () => {
    const h = build({ createRoomImpl: () => { throw new Error('early'); } });
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    assert.equal(h.win.rooms.kitchen, undefined);
    assert.equal(h.win.roomPreload.isDormant('kitchen'), false);
    assert.equal(h.win.roomPreload.slotHeld(), false);
});

test('m2: a player who joins a failed preview gets a normal load, not the half-built room', async () => {
    let first = true;
    const h = build({ createRoomImpl: (id, win) => {
        if (first) { first = false; win.rooms[id] = { id, half: true }; throw new Error('half'); }
        win.rooms[id] = { id, whole: true };
    } });
    const preview = h.loadRoom('kitchen', { preview: true });
    const player = h.loadRoom('kitchen');
    await silent(() => Promise.all([preview, player]));
    assert.equal(h.win.rooms.kitchen.whole, true);
    assert.equal(h.win.rooms.kitchen.buildFailed, undefined);
    assert.ok(!h.calls.order.includes('wake:kitchen'), 'a half-built room is never woken');
    assert.equal(h.calls.fetch.length, 2, 'the player fetched its own copy');
});

test('m2: a normal load of a room a failed preview left behind starts again', async () => {
    let first = true;
    const h = build({ createRoomImpl: (id, win) => {
        if (first) { first = false; win.rooms[id] = { id, half: true }; throw new Error('half'); }
        win.rooms[id] = { id, whole: true };
    } });
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    await silent(() => h.loadRoom('kitchen'));
    assert.equal(h.win.rooms.kitchen.whole, true);
});

test('a preview refused with a 403 and joined by a player: the player falls back to its own request', async () => {
    const h = build({ status: 403 });
    const preview = h.loadRoom('porch', { preview: true });
    const player = h.loadRoom('porch');
    // the player's own request is allowed through (the unlock handshake would have run first)
    globalThis.fetch = async (url) => { h.calls.fetch.push(url); return url.includes('preview=1')
        ? { ok: false, status: 403, statusText: 'x' }
        : { ok: true, status: 200, json: async () => ({ room: { objects: [] }, promoted: true }) }; };
    await silent(() => Promise.all([preview, player]));
    assert.equal(h.calls.fetch.length, 2);
    assert.ok(h.calls.fetch[0].includes('preview=1'));
    assert.equal(h.calls.fetch[1], '/break_escape/games/9/room/porch');
    assert.ok(h.win.rooms.porch);
    assert.equal(h.win.rooms.porch.dormant, undefined, 'the player load built it normally');
    assert.ok(!h.calls.order.includes('wake:porch'));
});

test('m3: a player who joins a preview still waiting for its slot is not held for an idle callback', async () => {
    const h = build({ schedule: () => {} });   // no idle callback ever fires
    const preview = h.loadRoom('kitchen', { preview: true });
    await new Promise(r => setTimeout(r, 5));  // the preview is now queued for the slot
    assert.equal(h.win.roomPreload.pacerStats().builds, 0);
    const player = h.loadRoom('kitchen');
    await silent(() => Promise.race([Promise.all([preview, player]), new Promise((_, rej) => setTimeout(() => rej(new Error('player held for an idle callback')), 500))]));
    assert.ok(h.win.rooms.kitchen);
    assert.ok(h.calls.order.includes('wake:kitchen'));
});

test('a preview that meets an in-flight player load of the same room joins it and builds nothing dormant', async () => {
    const h = build();
    const player = h.loadRoom('kitchen');
    const preview = h.loadRoom('kitchen', { preview: true });
    await silent(() => Promise.all([player, preview]));
    assert.equal(h.calls.fetch.length, 1);
    assert.equal(h.win.rooms.kitchen.dormant, undefined);
    assert.ok(!h.calls.order.some(s => s.includes('Build')));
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

test('S5: a preview that joined a plain speculative load which ended 403 retries once as a preview', async () => {
    const h = build();
    const baseFetch = globalThis.fetch;
    let releasePlain;
    globalThis.fetch = (url) => {
        if (url.includes('preview=1')) return baseFetch(url);
        h.calls.fetch.push(url);
        return new Promise((r) => { releasePlain = () => r({ ok: false, status: 403, statusText: 'Forbidden' }); });
    };
    const plain = h.loadRoom('kitchen', { speculative: true });          // the route NPC's early fetch
    await new Promise(r => setTimeout(r, 5));
    const preview = h.loadRoom('kitchen', { preview: true });           // the planner meets it in flight
    await new Promise(r => setTimeout(r, 5));
    releasePlain();
    await silent(() => Promise.all([plain, preview]));
    assert.deepEqual(h.calls.fetch, ['/break_escape/games/9/room/kitchen', '/break_escape/games/9/room/kitchen?preview=1&preload=1']);
    assert.equal(h.win.rooms.kitchen.dormant, true, 'built as a dormant preview');
    assert.equal(h.roomLoadsInFlight.size, 0);
});

test('S5: the retry happens once; a preview that is refused too ends quietly with nothing built', async () => {
    const h = build();
    let fetches = 0;
    globalThis.fetch = async () => { fetches++; return { ok: false, status: 403, statusText: 'Forbidden' }; };
    const plain = h.loadRoom('kitchen', { speculative: true });
    const preview = h.loadRoom('kitchen', { preview: true });
    await silent(() => Promise.all([plain, preview]));
    assert.equal(fetches, 2, 'one plain, one preview retry, no more');
    assert.equal(h.win.rooms.kitchen, undefined);
});

test('S5: a preview that joins a plain load which built the room leaves it alone (no second fetch)', async () => {
    const h = build();
    const plain = h.loadRoom('kitchen', { speculative: true });
    const preview = h.loadRoom('kitchen', { preview: true });
    await silent(() => Promise.all([plain, preview]));
    assert.equal(h.calls.fetch.length, 1);
    assert.ok(h.win.rooms.kitchen);
});

test('S5: with preload off a speculative load makes one plain request and no preview request', async () => {
    const h = build({ search: '' });
    await silent(() => h.loadRoom('kitchen', { speculative: true }));
    await silent(() => h.loadRoom('vault', { preview: true }));
    assert.deepEqual(h.calls.fetch, ['/break_escape/games/9/room/kitchen']);
});

test('S5 R2 m5: a room built by a route NPC ask ({ preview: true }) stays dormant and unpromoted, off the player\'s current room, until the first-entry handshake', async () => {
    const h = build();
    await silent(() => h.loadRoom('kitchen', { preview: true }));
    const rp = h.win.roomPreload;
    assert.equal(rp.isDormant('kitchen'), true, 'parked dormant');
    assert.equal(rp.isUnpromoted('kitchen'), true, 'the server has not promoted it');
    assert.equal(h.win.rooms.kitchen.dormant, true);
    assert.equal(h.win.rooms.kitchen.unpromoted, true);
    assert.equal(h.win.rooms.kitchen.routeRoom, undefined, 'an open room is not a route room');
    assert.equal(h.current(), 'hub', 'the player\'s room is untouched');
    assert.deepEqual(h.calls.reveal, [['kitchen', { setCurrent: false }]]);
    // The player's first entry: the server promotes it and the room is confirmed
    rp.noteHandshake('kitchen', { success: true });
    assert.equal(rp.isUnpromoted('kitchen'), false);
    assert.equal(h.win.rooms.kitchen.unpromoted, undefined);
});
