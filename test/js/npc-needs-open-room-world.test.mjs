// Stage 2b: the engine world's knownRoomDoor, openRoomForNpc and gridSeq (plan 2.4), the open_room
// icon (2.9) and the debug label. Run with: bin/test-js test/js/npc-needs-open-room-world.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createEngineWorld } from '../../public/break_escape/js/systems/npc-needs.js';
import { pickIconEntry } from '../../public/break_escape/js/systems/npc-action-icons.js';
import { jobLabel } from '../../public/break_escape/js/systems/npc-needs-debug.js';

function fakeWindow({ door = {}, extraDoors = [], scenarioRooms = {}, opener, gate = false, cutOff = false } = {}) {
    const sprite = { x: 160, y: 32, doorProperties: { roomId: 'office', connectedRoom: 'kitchen', direction: 'north', worldX: 160, worldY: 32, open: false, locked: false, ...door } };
    const npc = { x: 160, y: 200, body: { center: { x: 160, y: 200 } } };
    const calls = { open: [], searches: [] };
    const win = {
        rooms: { office: { doorSprites: [sprite, ...extraDoors] } },
        gameScenario: { rooms: scenarioRooms },
        npcManager: { npcs: new Map([['ann', { _sprite: npc }]]) },
        npcBehaviorManager: { getBehavior: () => ({ roomId: 'office', sprite: npc }) },
        doorGates: { isGate: () => gate, groupAtPosition: () => null },
        pathfindingManager: {
            gridSeq: 3,
            worldPathfinder: { enableSync() {}, disableSync() {} },
            worldGridBounds: { minX: 0, minY: 0, cols: 64, rows: 32, step: 32 },
            findNearestWalkableWorldCell: (x, y) => ({ x, y }),
            findWorldPath: (sx, sy, ex, ey, cb) => { calls.searches.push({ ex, ey }); cb(cutOff ? null : [{ x: ex, y: ey }]); },
        },
        openRoomForNpc: opener || (async (sp, id) => { calls.open.push({ sp, id }); win.pathfindingManager.gridSeq = 4; return { ok: true, why: 'opened' }; }),
    };
    return { win, sprite, calls };
}
function withWindow(win, fn) {
    globalThis.window = win;
    let r;
    try { r = fn(); } catch (e) { delete globalThis.window; throw e; }
    if (r && typeof r.then === 'function') return r.finally(() => { delete globalThis.window; });
    delete globalThis.window;
    return r;
}

test('knownRoomDoor: a shut, unlocked, plain door to the room gives its descriptor and the cell one tile in', () => {
    const { win } = fakeWindow();
    const d = withWindow(win, () => createEngineWorld().knownRoomDoor('ann', 'kitchen'));
    assert.deepEqual(d, { fromRoom: 'office', roomId: 'kitchen', x: 160, y: 32, gate: false, lockedRoom: false, cell: { x: 160, y: 64 } });
});

test('knownRoomDoor: null for a locked, open, stepped, gated or unreachable door and for another room', () => {
    for (const opts of [{ door: { locked: true } }, { door: { open: true } }, { door: { secondStep: {} } }, { gate: true }, { cutOff: true },
        { scenarioRooms: { kitchen: { secondStep: {} } } }, { door: { gate: 'g1' } }]) {
        const { win } = fakeWindow(opts);
        assert.equal(withWindow(win, () => createEngineWorld().knownRoomDoor('ann', 'kitchen')), null, JSON.stringify(opts));
    }
    const { win } = fakeWindow();
    assert.equal(withWindow(win, () => createEngineWorld().knownRoomDoor('ann', 'pantry')), null);
});

test('knownRoomDoor: of two doors the nearer by path wins', () => {
    const far = { active: true, doorProperties: { roomId: 'office', connectedRoom: 'kitchen', direction: 'north', worldX: 600, worldY: 32, open: false, locked: false } };
    const { win } = fakeWindow({ extraDoors: [far] });
    assert.equal(withWindow(win, () => createEngineWorld().knownRoomDoor('ann', 'kitchen')).x, 160);
});

test('openRoomForNpc: pending, then opened with the grid counter sampled after the open and the needs clock', async () => {
    const { win, sprite, calls } = fakeWindow();
    win.npcNeedsSystem = { clockMs: 1234 };
    await withWindow(win, async () => {
        const w = createEngineWorld();
        const d = w.knownRoomDoor('ann', 'kitchen');
        const h = w.openRoomForNpc(d, 'ann');
        assert.equal(h.state, 'pending');
        await new Promise(r => setTimeout(r, 5));
        assert.equal(h.state, 'opened');
        assert.equal(h.why, 'opened');
        assert.equal(h.seqAtOpen, 4);
        assert.equal(h.openedAt, 1234);
        assert.equal(calls.open[0].sp, sprite);
        assert.equal(w.gridSeq(), 4);
    });
});

test('openRoomForNpc: a refusal settles refused with its why; a vanished door is already_open; an unloaded origin is no_door', async () => {
    const { win } = fakeWindow({ opener: async () => ({ ok: false, why: 'gate' }) });
    await withWindow(win, async () => {
        const w = createEngineWorld();
        const h = w.openRoomForNpc(w.knownRoomDoor('ann', 'kitchen'), 'ann');
        await new Promise(r => setTimeout(r, 5));
        assert.deepEqual([h.state, h.why], ['refused', 'gate']);
        win.rooms.office.doorSprites.length = 0;
        const h2 = w.openRoomForNpc({ fromRoom: 'office', roomId: 'kitchen', x: 160, y: 32 }, 'ann');
        assert.deepEqual([h2.state, h2.why], ['opened', 'already_open']);
        const h3 = w.openRoomForNpc({ fromRoom: 'nowhere', roomId: 'kitchen', x: 0, y: 0 }, 'ann');
        assert.deepEqual([h3.state, h3.why], ['refused', 'no_door']);
    });
});

test('gridSeq: 0 with no pathfinding manager', () => {
    assert.equal(withWindow({}, () => createEngineWorld().gridSeq()), 0);
});

test('pickIconEntry: an open_room visit shows the need icon, else work; any other visit stays work', () => {
    const icons = { hunger: 'H', work: 'W' };
    const open = { kind: 'visit', visitKind: 'open_room', need: 'hunger' };
    assert.deepEqual(pickIconEntry(open, icons, null), { key: 'hunger', value: 'H' });
    // a default icon exists for caffeine, so it beats the scenario's own work entry (review M1)
    assert.equal(pickIconEntry({ ...open, need: 'caffeine' }, { work: 'W' }, null).key, 'caffeine');
    // no default for the need: falls through to work
    assert.deepEqual(pickIconEntry({ ...open, need: 'xyz' }, { work: 'W' }, null), { key: 'work', value: 'W' });
    assert.equal(pickIconEntry({ kind: 'visit', need: 'hunger' }, icons, null).key, 'work');
    assert.equal(pickIconEntry({ ...open, phase: 'queued' }, { ...icons, queue: 'Q' }, null).key, 'queue');
});

test('jobLabel: an open_room job reads "open <room> (need)", with "waiting door" while pending, never Infinity', () => {
    const job = { kind: 'visit', targetId: 'open_room:kitchen', need: 'hunger', phase: 'using', useUntil: Infinity, visit: { kind: 'open_room', at: { room: 'kitchen' } }, openHandle: { state: 'pending' } };
    const st = { mode: 'working', clockMs: 5000 };
    assert.equal(jobLabel(st, job), 'open kitchen (hunger) waiting door');
    assert.equal(jobLabel(st, { ...job, openHandle: { state: 'opened' } }), 'open kitchen (hunger)');
    assert.equal(jobLabel(st, { ...job, openHandle: null, windupUntil: 9000 }), 'open kitchen (hunger)');
    assert.equal(jobLabel({ mode: 'frozen', clockMs: 0 }, job), 'frozen open_room:kitchen');
    for (const j of [job, { ...job, openHandle: { state: 'opened' } }]) assert.ok(!/Infinity/.test(jobLabel(st, j)));
});

test('openRoomForNpc: a rejection settles refused "error"; a throw too', async () => {
    for (const opener of [async () => { throw new Error('boom'); }, () => { throw new Error('sync boom'); }]) {
        const { win } = fakeWindow({ opener });
        await withWindow(win, async () => {
            const w = createEngineWorld();
            const h = w.openRoomForNpc(w.knownRoomDoor('ann', 'kitchen'), 'ann');
            await new Promise(r => setTimeout(r, 5));
            assert.deepEqual([h.state, h.why], ['refused', 'error']);
        });
    }
});

test('openRoomForNpc: a call that never answers is capped refused "timeout"; a late answer does not settle twice; a test hold lifts the cap', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        let release;
        const stuck = new Promise(r => { release = r; });
        const { win } = fakeWindow({ opener: () => stuck });
        await withWindow(win, async () => {
            const w = createEngineWorld();
            const h = w.openRoomForNpc(w.knownRoomDoor('ann', 'kitchen'), 'ann');
            mock.timers.tick(24000);
            assert.equal(h.state, 'pending', 'not capped before 25 s');
            mock.timers.tick(1500);
            assert.deepEqual([h.state, h.why], ['refused', 'timeout']);
            release({ ok: true, why: 'opened' });
            await Promise.resolve(); await Promise.resolve();
            assert.deepEqual([h.state, h.why], ['refused', 'timeout'], 'late answer ignored');
        });
        const held = fakeWindow({ opener: () => new Promise(() => {}) });
        held.win._npcOpenHolds = new Map([['kitchen', { waiting: true }]]);
        await withWindow(held.win, async () => {
            const w = createEngineWorld();
            const h = w.openRoomForNpc(w.knownRoomDoor('ann', 'kitchen'), 'ann');
            mock.timers.tick(60000);
            assert.equal(h.state, 'pending', 'a hold on the room: no cap');
            held.win._npcOpenHolds.clear();
            mock.timers.tick(1000);
            assert.deepEqual([h.state, h.why], ['refused', 'timeout']);
        });
    } finally { mock.timers.reset(); }
});

test('pickIconEntry: the lab shape (its own work icon, no hunger entry) shows the default hunger icon on an open_room trip', () => {
    const lab = { caffeine: '\u2615', work: '\ud83d\udda5', queue: '\u23f3', fallback: '\u2022' };
    const e = pickIconEntry({ kind: 'visit', visitKind: 'open_room', need: 'hunger' }, lab, null);
    assert.equal(e.key, 'hunger');
    assert.notEqual(e.value, lab.work);
    assert.equal(pickIconEntry({ kind: 'visit', visitKind: 'open_room', need: 'caffeine' }, lab, null).value, lab.caffeine, 'its own need entry still wins');
});

test('openRoomForNpc: the chosen door gone, another door into the room locked: already_open, the locked door is never tried (m1)', async () => {
    const other = { active: true, doorProperties: { roomId: 'office', connectedRoom: 'kitchen', direction: 'north', worldX: 600, worldY: 32, open: false, locked: true } };
    const { win, calls } = fakeWindow({ extraDoors: [other] });
    await withWindow(win, async () => {
        const w = createEngineWorld();
        const d = w.knownRoomDoor('ann', 'kitchen');
        assert.equal(d.x, 160);
        win.rooms.office.doorSprites.shift();   // the player opened it from the far side: the near twin is spliced out
        const h = w.openRoomForNpc(d, 'ann');
        await new Promise(r => setTimeout(r, 5));
        assert.deepEqual([h.state, h.why], ['opened', 'already_open']);
        assert.equal(calls.open.length, 0, 'doors.js was never asked about the other door');
    });
});

test('knownRoomDoor: honours avoidRooms (the door\'s own room and the route), so a door in a room the NPC may not enter is skipped (m2)', () => {
    const corridorDoor = { active: true, doorProperties: { roomId: 'corridor', connectedRoom: 'kitchen', direction: 'north', worldX: 160, worldY: 32, open: false, locked: false } };
    const officeFar = { active: true, doorProperties: { roomId: 'office', connectedRoom: 'kitchen', direction: 'north', worldX: 600, worldY: 32, open: false, locked: false } };
    const { win } = fakeWindow({ door: { worldX: 600, worldY: 32 }, extraDoors: [] });
    win.rooms.office.doorSprites = [officeFar];
    win.rooms.corridor = { doorSprites: [corridorDoor] };
    const routed = [];
    const orig = win.pathfindingManager.findWorldPath;
    win.pathfindingManager.findWorldPath = (sx, sy, ex, ey, cb, flag, opts) => { routed.push(opts?.avoidRooms || null); return orig(sx, sy, ex, ey, cb); };
    const k = opts => withWindow(win, () => createEngineWorld().knownRoomDoor('ann', 'kitchen', opts));
    assert.equal(k().fromRoom, 'corridor', 'unconstrained: the nearer corridor door');
    routed.length = 0;
    const d = k({ avoidRooms: ['corridor'] });
    assert.equal(d.fromRoom, 'office', 'the corridor is forbidden: the other door');
    assert.deepEqual(routed, [['corridor']], 'the route is planned round the forbidden room');
    win.rooms.office.doorSprites = [];
    assert.equal(k({ avoidRooms: ['corridor'] }), null, 'only a forbidden door: none');
});

test('openRoomForNpc: an open that lands after the 25 s cap leaves the handle refused but tells the needs system once (m3)', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        let release;
        const stuck = new Promise(r => { release = r; });
        const { win } = fakeWindow({ opener: () => stuck });
        const told = [];
        win.npcNeedsSystem = { clockMs: 777, onLateOpen: h => told.push(h) };
        win.pathfindingManager.gridSeq = 5;
        await withWindow(win, async () => {
            const w = createEngineWorld();
            const h = w.openRoomForNpc(w.knownRoomDoor('ann', 'kitchen'), 'ann');
            mock.timers.tick(25500);
            assert.deepEqual([h.state, h.why], ['refused', 'timeout']);
            win.pathfindingManager.gridSeq = 6;
            release({ ok: true, why: 'opened' });
            await Promise.resolve(); await Promise.resolve();
            assert.deepEqual([h.state, h.why], ['refused', 'timeout'], 'still refused');
            assert.deepEqual(h.lateOpen, { why: 'opened', openedAt: 777, seqAtOpen: 6 });
            assert.deepEqual(told, [h]);
        });
        // a late refusal tells nobody
        let rel2;
        const stuck2 = new Promise(r => { rel2 = r; });
        const f2 = fakeWindow({ opener: () => stuck2 });
        const told2 = [];
        f2.win.npcNeedsSystem = { clockMs: 1, onLateOpen: h => told2.push(h) };
        await withWindow(f2.win, async () => {
            const w = createEngineWorld();
            const h = w.openRoomForNpc(w.knownRoomDoor('ann', 'kitchen'), 'ann');
            mock.timers.tick(25500);
            rel2({ ok: false, why: 'server' });
            await Promise.resolve(); await Promise.resolve();
            assert.equal(told2.length, 0);
            assert.equal(h.lateOpen, undefined);
        });
    } finally { mock.timers.reset(); }
});
