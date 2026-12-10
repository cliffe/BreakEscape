// E-Gate items 1 and 4 below the needs core: door-gates shutGatesFor, findWorldPath passGatesFor
// (carve the shut gate's doorway for one search, restore it after), and the engine world's
// knownRoomDoor / reachable / routeLength / npcMayUnlock / unlockRoomForNpc.
// Run with: bin/test-js test/js/npc-gate-pass.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
globalThis.window = globalThis.window || {};
const dataUrl = src => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const { DoorGates } = await import(dataUrl(readFileSync(join(js, 'systems/door-gates.js'), 'utf8')));
const { NPCPathfindingManager, nsDoorOpeningRange, nsDoorCornerCells, applyNSDoorCornerBlocks } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');
const { createEngineWorld } = await import('../../public/break_escape/js/systems/npc-needs.js');

// ---- door-gates.shutGatesFor ------------------------------------------------------------------

function gatesWith(gate) {
    const events = [];
    window.npcManager = { npcs: new Map() };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.player = { x: 400, y: 400 };
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { emit: (n, d) => events.push([n, d]) };
    window.pathfindingManager = { markDoorWalkable() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    const mk = (roomId, connectedRoom, direction) => ({
        x: 100, y: 100, active: true, body: { enable: true },
        doorProperties: { roomId, connectedRoom, direction, worldX: 100, worldY: 100, open: false }
    });
    const gates = new DoorGates();
    gates.register(mk('lobby', 'vault', 'north'), gate);
    gates.register(mk('vault', 'lobby', 'south'), null);
    return gates;
}

test('shutGatesFor lists the shut gate for an openFor NPC and for no one else', () => {
    const gates = gatesWith({ openFor: ['clerk'], openRadius: 56, holdMs: 2500 });
    const mine = gates.shutGatesFor('clerk');
    assert.equal(mine.length, 1);
    assert.deepEqual([mine[0].roomId, mine[0].connectedRoom, mine[0].direction, mine[0].side, mine[0].x, mine[0].y],
        ['lobby', 'vault', 'north', false, 100, 100]);
    assert.deepEqual(gates.shutGatesFor('intern'), [], 'a second NPC not on openFor');
    assert.deepEqual(gates.shutGatesFor('nobody'), []);
});

test('shutGatesFor drops a gate that is open', () => {
    const gates = gatesWith({ openFor: ['clerk'], openRadius: 56, holdMs: 2500 });
    for (const g of gates.groups.values()) g.open = true;
    assert.deepEqual(gates.shutGatesFor('clerk'), []);
});

// ---- findWorldPath with passGatesFor ----------------------------------------------------------

// 40x40 cells of 8 px. A wall of blocked rows 20..24 across the whole grid; the only opening is the
// gate's doorway (the door tile x 3 at world (96,160), one tile wide) -- blocked until carved.
function wallManager() {
    globalThis.window = globalThis.window || {};
    const pm = new NPCPathfindingManager({ time: { delayedCall() {} } });
    pm.roomBounds.set('lobby', { x: 0, y: 0, width: 10, height: 10, mapWidth: 10, mapHeight: 10, worldX: 0, worldY: 0 });
    const cols = 40, rows = 40;
    pm.worldGrid = Array.from({ length: rows }, (_, cy) => Array.from({ length: cols }, () => (cy >= 20 && cy <= 24 ? 1 : 0)));
    pm.worldGridBounds = { minX: 0, minY: 0, cols, rows, step: 8 };
    // a breadth-first stand-in for EasyStar: reads this.worldGrid live at calculate() time
    let pending = null;
    pm.worldPathfinder = {
        findPath: (sx, sy, ex, ey, cb) => { pending = { sx, sy, ex, ey, cb }; },
        calculate: () => {
            const { sx, sy, ex, ey, cb } = pending;
            const seen = new Set([sx + ',' + sy]);
            const q = [[sx, sy]];
            let found = false;
            while (q.length && !found) {
                const [x, y] = q.shift();
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const nx = x + dx, ny = y + dy;
                    if (pm.worldGrid[ny]?.[nx] !== 0 || seen.has(nx + ',' + ny)) continue;
                    seen.add(nx + ',' + ny);
                    if (nx === ex && ny === ey) found = true;
                    q.push([nx, ny]);
                }
            }
            cb(found ? [{ x: ex * 8, y: ey * 8 }] : null);
        },
        avoidAdditionalPoint() {}, stopAvoidingAdditionalPoint() {}, stopAvoidingAllAdditionalPoints() {},
        removeAllAdditionalPointCosts() {}, removeAllDirectionalConditions() {}
    };
    window.rooms = {};
    return pm;
}
const GATE = { roomId: 'lobby', connectedRoom: 'vault', direction: 'north', side: false, x: 100, y: 164 };
const search = (pm, opts) => { let got; pm.findWorldPath(100, 100, 100, 260, p => { got = p; }, false, opts); return got; };

test('findWorldPath: no route through the wall without passGatesFor, a route with it for the openFor NPC only', () => {
    const pm = wallManager();
    window.doorGates = { shutGatesFor: id => (id === 'clerk' ? [GATE] : []) };
    assert.equal(search(pm, null), null, 'plain search: the gate is a wall');
    assert.ok(search(pm, { passGatesFor: 'clerk' }), 'the clerk plans through her gate');
    assert.equal(search(pm, { passGatesFor: 'intern' }), null, 'a second NPC does not');
});

test('findWorldPath: the carved cells are restored afterwards, also when calculate() throws', () => {
    const pm = wallManager();
    window.doorGates = { shutGatesFor: () => [GATE] };
    const before = JSON.stringify(pm.worldGrid);
    assert.ok(search(pm, { passGatesFor: 'clerk' }));
    assert.equal(JSON.stringify(pm.worldGrid), before, 'grid restored');
    const calc = pm.worldPathfinder.calculate;
    pm.worldPathfinder.calculate = () => { throw new Error('boom'); };
    assert.throws(() => search(pm, { passGatesFor: 'clerk' }));
    assert.equal(JSON.stringify(pm.worldGrid), before, 'restored after a throw');
    pm.worldPathfinder.calculate = calc;
});

test('_gateOpeningCells: an N/S gate covers its one door tile (interior cells only); a side gate only the middle rows', () => {
    const pm = wallManager();
    const ns = pm._gateOpeningCells(GATE);   // door tile x 96..128, y 160..192 -> cells 12..15, rows 20..24
    const xs = [...new Set(ns.map(c => c.cx))].sort((a, b) => a - b), ys = [...new Set(ns.map(c => c.cy))].sort((a, b) => a - b);
    assert.deepEqual(xs, [13, 14], 'the door tile interior: one padding cell each side stays wall');
    assert.deepEqual(ys, [20, 21, 22, 23, 24], 'the door tile rows plus one cell');
    assert.deepEqual(nsDoorOpeningRange(pm.worldGridBounds, 96, 160), { cx1: 13, cx2: 14, cy1: 20, cy2: 24 }, 'the shared range');
    const side = pm._gateOpeningCells({ roomId: 'lobby', connectedRoom: 'hall', direction: 'east', side: true, x: 200, y: 100 });
    const rows = new Set(side.map(c => c.cy));
    assert.ok(side.length > 0);
    // the door tile spans cell rows 10..14 (top 84 px); only the middle rows 11..13 are cleared
    assert.deepEqual([...rows].sort((a, b) => a - b), [11, 12, 13], 'top and bottom rows stay blocked');
});

test('findWorldPath: no doorGates, or no shut gate for the NPC: unchanged behaviour', () => {
    const pm = wallManager();
    window.doorGates = undefined;
    assert.equal(search(pm, { passGatesFor: 'clerk' }), null);
    window.doorGates = { shutGatesFor: () => [] };
    assert.equal(search(pm, { passGatesFor: 'clerk' }), null);
});

// ---- the engine world ---------------------------------------------------------------------------

function fakeWindow({ npcExtra = {}, gate = null, gateCfg = { playerMayPassIf: 'visitor_pass' }, doorLocked = false, scenarioRooms = {}, bridge, loadRoom } = {}) {
    const sprite = { x: 160, y: 32, doorProperties: { roomId: 'office', connectedRoom: 'vault', direction: 'north', worldX: 160, worldY: 32, open: false, locked: doorLocked } };
    const body = { x: 160, y: 200, body: { center: { x: 160, y: 200 } } };
    const searches = [];
    const win = {
        rooms: { office: { doorSprites: [sprite] } },
        gameScenario: { rooms: scenarioRooms },
        npcManager: { npcs: new Map([['clerk', { id: 'clerk', _sprite: body, ...npcExtra }], ['intern', { id: 'intern', _sprite: body }]]) },
        npcBehaviorManager: { getBehavior: () => ({ roomId: 'office', sprite: body }) },
        doorGates: gate
            ? { isGate: () => true, groupAtPosition: () => ({ cfg: { openFor: gate, ...gateCfg } }), shutGatesFor: () => [] }
            : { isGate: () => false, groupAtPosition: () => null, shutGatesFor: () => [] },
        pathfindingManager: {
            gridSeq: 3,
            worldPathfinder: { enableSync() {}, disableSync() {} },
            worldGridBounds: { minX: 0, minY: 0, cols: 64, rows: 32, step: 32 },
            findNearestWalkableWorldCell: (x, y) => ({ x, y }),
            findWorldPath: (sx, sy, ex, ey, cb, avoid, opts) => { searches.push(opts || null); cb([{ x: ex, y: ey }]); }
        },
        NPCGameBridge: bridge ? { unlockDoor: bridge } : undefined,
        loadRoom
    };
    return { win, searches };
}
function withWindow(win, fn) {
    globalThis.window = win;
    let r;
    try { r = fn(); } catch (e) { delete globalThis.window; throw e; }
    if (r && typeof r.then === 'function') return r.finally(() => { delete globalThis.window; });
    delete globalThis.window;
    return r;
}
const door = (win, who) => withWindow(win, () => createEngineWorld().knownRoomDoor(who, 'vault'));

const BOTH = { gate: ['clerk'], doorLocked: true, npcExtra: { unlockable: ['vault'] } };

test('knownRoomDoor: both halves and a splitting gate: kept for the openFor NPC (tagged gate, lockedRoom), skipped for another', () => {
    const d = door(fakeWindow(BOTH).win, 'clerk');
    assert.ok(d, 'the clerk gets the door');
    assert.equal(d.gate, true);
    assert.equal(d.lockedRoom, true);
    assert.equal(d.roomId, 'vault');
    assert.equal(door(fakeWindow({ ...BOTH, npcExtra: { unlockable: ['vault'] } }).win, 'intern'), null, 'the second needs NPC does not');
});

test('knownRoomDoor: refused halves. Gate only (unlocked room), lock only (no gate), no permission, gate that does not split', () => {
    assert.equal(door(fakeWindow({ gate: ['clerk'], doorLocked: false, npcExtra: { unlockable: ['vault'] } }).win, 'clerk'), null, 'gate over an unlocked room');
    assert.equal(door(fakeWindow({ doorLocked: true, npcExtra: { unlockable: ['vault'] } }).win, 'clerk'), null, 'locked room, no gate (would open for the player for good)');
    assert.equal(door(fakeWindow({ gate: ['clerk'], doorLocked: true }).win, 'clerk'), null, 'gate and locked room but no permission');
    assert.equal(door(fakeWindow({ ...BOTH, gateCfg: {} }).win, 'clerk'), null, 'gate with no playerMayPassIf and no cloner does not split');
    assert.equal(door(fakeWindow({ ...BOTH, gate: ['intern'] }).win, 'clerk'), null, 'locked + permitted but the gate is for someone else');
});

test('knownRoomDoor (R2 m1): a gate with no playerMayPassIf does not split on the client, even with a cloner in the scenario', () => {
    // The live bootstrap strips room objects, so the client cannot see a cloner; the validator
    // requires playerMayPassIf on every known-room gate instead. Even a fixture that still carries
    // room objects (which a live page never has) must not change the client's answer.
    const rooms = { lobby: { objects: [{ type: 'desk', contents: [{ type: 'rfid_cloner' }] }] } };
    assert.equal(door(fakeWindow({ ...BOTH, gateCfg: {}, scenarioRooms: rooms }).win, 'clerk'), null);
    assert.equal(door(fakeWindow({ ...BOTH, gateCfg: { playerMayPassIf: '' } }).win, 'clerk'), null, 'an empty string');
    assert.equal(door(fakeWindow({ ...BOTH, gateCfg: { playerMayPassIf: true } }).win, 'clerk'), null, 'not a string');
});

test('knownRoomDoor: the route search carries passGatesFor: the NPC id', () => {
    const { win, searches } = fakeWindow(BOTH);
    door(win, 'clerk');
    assert.ok(searches.length > 0 && searches.every(o => o && o.passGatesFor === 'clerk'));
});

test('knownRoomDoor: permission is per NPC and per room, from unlockable or an eventMappings array', () => {
    const viaList = door(fakeWindow(BOTH).win, 'clerk');
    assert.equal(viaList?.lockedRoom, true);
    const viaMap = door(fakeWindow({ ...BOTH, npcExtra: { eventMappings: [{ unlockDoor: ['vault'] }] } }).win, 'clerk');
    assert.equal(viaMap?.lockedRoom, true, 'unlockDoor mapping');
    assert.equal(door(fakeWindow({ ...BOTH, npcExtra: { unlockable: ['elsewhere'] } }).win, 'clerk'), null, 'permission for another room');
    assert.equal(door(fakeWindow({ ...BOTH, npcExtra: { eventMappings: { x: { unlockDoor: ['vault'] } } } }).win, 'clerk'), null, 'hash-shaped eventMappings are refused (the server reads arrays only)');
});

test('knownRoomDoor: a plain unlocked door is unchanged (no tags set)', () => {
    const d = door(fakeWindow().win, 'clerk');
    assert.equal(d.gate, false);
    assert.equal(d.lockedRoom, false);
});

test('npcMayUnlock: unlockable, array eventMappings (scalar unlockDoor), never a hash, unknown NPC', () => {
    const { win } = fakeWindow({ npcExtra: { unlockable: ['a'], eventMappings: [{ unlockDoor: 'b' }] } });
    withWindow(win, () => {
        const w = createEngineWorld();
        assert.equal(w.npcMayUnlock('clerk', 'a'), true);
        assert.equal(w.npcMayUnlock('clerk', 'b'), true);
        assert.equal(w.npcMayUnlock('clerk', 'c'), false);
        assert.equal(w.npcMayUnlock('ghost', 'a'), false);
    });
    withWindow(fakeWindow({ npcExtra: { eventMappings: { x: { unlockDoor: 'b' } } } }).win, () => {
        assert.equal(createEngineWorld().npcMayUnlock('clerk', 'b'), false, 'hash-shaped eventMappings');
    });
});

test('routeLength threads passGatesFor into the search; reachable passes the NPC id', () => {
    const { win, searches } = fakeWindow();
    withWindow(win, () => {
        const w = createEngineWorld();
        w.routeLength({ x: 0, y: 0 }, { x: 100, y: 100 }, { passGatesFor: 'clerk' });
        assert.equal(searches.at(-1)?.passGatesFor, 'clerk');
        w.routeLength({ x: 0, y: 0 }, { x: 100, y: 100 });
        assert.ok(!searches.at(-1) || !searches.at(-1).passGatesFor, 'no id, no pass');
        w.reachable('clerk', { id: 'o', x: 300, y: 300 });
        assert.equal(searches.at(-1)?.passGatesFor, 'clerk');
    });
});

test('unlockRoomForNpc: a locked room unlocks then loads, then settles opened', async () => {
    const order = [];
    const { win } = fakeWindow({
        scenarioRooms: { vault: { locked: true } },
        bridge: async (room, npc) => { order.push(['unlock', room, npc]); return { success: true }; },
        loadRoom: async room => { order.push(['load', room]); win.rooms.vault = {}; }
    });
    win.npcNeedsSystem = { clockMs: 10 };
    await withWindow(win, async () => {
        const w = createEngineWorld();
        const h = w.unlockRoomForNpc({ roomId: 'vault' }, 'clerk');
        assert.equal(h.state, 'pending');
        await new Promise(r => setTimeout(r, 450));
        assert.deepEqual(order, [['unlock', 'vault', 'clerk'], ['load', 'vault']]);
        assert.deepEqual([h.state, h.why], ['opened', 'opened']);
        assert.equal(h.seqAtOpen, 3);
    });
});

test('unlockRoomForNpc: a refused unlock settles refused open_refused, never loads, warns once', async () => {
    let loaded = 0;
    const warns = [];
    const { win } = fakeWindow({
        scenarioRooms: { vault: { locked: true } },
        bridge: async () => ({ success: false }),
        loadRoom: async () => { loaded++; }
    });
    win.npcNeedsSystem = { clockMs: 0, _warnUnlockRefusedOnce: (n, r) => warns.push([n, r]) };
    await withWindow(win, async () => {
        const w = createEngineWorld();
        const h = w.unlockRoomForNpc({ roomId: 'vault' }, 'clerk');
        await new Promise(r => setTimeout(r, 20));
        assert.deepEqual([h.state, h.why], ['refused', 'open_refused']);
        assert.equal(loaded, 0);
        assert.deepEqual(warns, [['clerk', 'vault']]);
    });
});

test('unlockRoomForNpc: an unlocked (gate-only) room skips the unlock; an already-loaded room is already_open', async () => {
    let unlocks = 0;
    const { win } = fakeWindow({
        scenarioRooms: { vault: { locked: false } },
        bridge: async () => { unlocks++; return { success: true }; },
        loadRoom: async room => { win.rooms[room] = {}; }
    });
    await withWindow(win, async () => {
        const w = createEngineWorld();
        const h = w.unlockRoomForNpc({ roomId: 'vault' }, 'clerk');
        await new Promise(r => setTimeout(r, 450));
        assert.equal(h.state, 'opened');
        assert.equal(unlocks, 0, 'no unlock for an unlocked room');
        const h2 = w.unlockRoomForNpc({ roomId: 'vault' }, 'clerk');
        assert.deepEqual([h2.state, h2.why], ['opened', 'already_open']);
        const h3 = w.unlockRoomForNpc({}, 'clerk');
        assert.deepEqual([h3.state, h3.why], ['refused', 'no_door']);
    });
});

// ---- R1 fixes -----------------------------------------------------------------------------------

test('findWorldPath (m1): a throw between the carve point and the search leaves no cell carved', () => {
    const pm = wallManager();
    window.doorGates = { shutGatesFor: () => [GATE] };
    const before = JSON.stringify(pm.worldGrid);
    // a seated NPC whose body getter throws: seatedAvoidBodies() runs after the old carve point
    window.npcBehaviorManager = { behaviors: new Map([['x', { _seat: true, get sprite() { throw new Error('boom'); } }]]) };
    assert.throws(() => search(pm, { passGatesFor: 'clerk' }), /boom/);
    assert.equal(JSON.stringify(pm.worldGrid), before, 'grid untouched');
    // and a throw after the carve (inside the search) still restores
    window.npcBehaviorManager = undefined;
    pm.worldPathfinder.findPath = () => { throw new Error('late'); };
    assert.throws(() => search(pm, { passGatesFor: 'clerk' }), /late/);
    assert.equal(JSON.stringify(pm.worldGrid), before, 'restored after a late throw');
});

test('findWorldPath (R1 M1): during the carve the wall tile beside the gate stays blocked', () => {
    const pm = wallManager();
    window.doorGates = { shutGatesFor: () => [GATE] };
    let inside;
    pm.worldPathfinder.findPath = () => { inside = JSON.stringify(pm.worldGrid); };
    pm.worldPathfinder.calculate = () => {};
    search(pm, { passGatesFor: 'clerk' });
    const carved = JSON.parse(inside);
    for (let cy = 20; cy <= 24; cy++) {
        for (const cx of [10, 11, 12, 15, 16, 17, 18, 19, 20, 21]) {
            assert.equal(carved[cy][cx], 1, `cell (${cx},${cy}) beside the gate stays wall`);
        }
        for (const cx of [13, 14]) assert.equal(carved[cy][cx], 0, `cell (${cx},${cy}) inside the doorway is open`);
    }
    // the south-edge corner cells (nsDoorCornerCells) stay blocked, as in a real open
    const k = nsDoorCornerCells(pm.worldGridBounds, 96, 160);
    assert.equal(carved[k.cy2][k.cx1], 1, 'left corner');
    assert.equal(carved[k.cy2][k.cx2], 1, 'right corner');
});

test('unlockRoomForNpc (R2 M2): the server answer decides the repeat, so restart and a second device announce correctly', async () => {
    // The run's own record (server-side) is the only memory: no localStorage in the client.
    const store = {};
    globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
    try {
        const calls = [];
        // a stand-in server: the answer is alreadyUnlocked once the run holds the room
        const held = new Set();
        const serverUnlock = room => { const already = held.has(room); held.add(room); return { success: true, alreadyUnlocked: already }; };
        const mk = () => fakeWindow({
            scenarioRooms: { annex: { locked: true } },
            bridge: async (room, npc, o) => { calls.push(o?.quietIfRepeat === true); return serverUnlock(room); },
            loadRoom: async room => { win.rooms[room] = {}; }
        });
        let { win } = mk();
        win.breakEscapeConfig = { gameId: 'm3-game' };
        const trip = async () => {
            let h;
            await withWindow(win, async () => {
                h = createEngineWorld().unlockRoomForNpc({ roomId: 'annex' }, 'clerk');
                await new Promise(r => setTimeout(r, 450));
            });
            return h;
        };
        const h1 = await trip();
        assert.equal(h1.repeat, undefined, 'first time: announced');
        delete win.rooms.annex; win.gameScenario.rooms.annex.locked = true;   // a reload: shut again
        const h2 = await trip();
        assert.equal(h2.repeat, true, 'after a reload the server says it already holds the room: quiet');
        // Start over: the server wiped the run; the client memory (none) cannot say otherwise
        held.clear();
        delete win.rooms.annex; win.gameScenario.rooms.annex.locked = true;
        const h3 = await trip();
        assert.equal(h3.repeat, undefined, 'a restarted run announces again');
        // a second device: its own fresh client, same server record
        ({ win } = mk()); win.breakEscapeConfig = { gameId: 'm3-game' };
        const h4 = await trip();
        assert.equal(h4.repeat, true, 'a second device on the same run stays quiet');
        assert.ok(calls.every(Boolean), 'every unlock asks the bridge to stay quiet only on a repeat');
        assert.deepEqual(Object.keys(store), [], 'nothing is written to localStorage');
    } finally { delete globalThis.localStorage; }
});

test('unlockRoomForNpc (R2 M2): a room already unlocked on the client (no unlock to make) is a repeat', async () => {
    const { win } = fakeWindow({
        scenarioRooms: { annex: { locked: false } },
        bridge: async () => { throw new Error('no unlock expected'); },
        loadRoom: async room => { win.rooms[room] = {}; }
    });
    let h;
    await withWindow(win, async () => {
        h = createEngineWorld().unlockRoomForNpc({ roomId: 'annex' }, 'clerk');
        await new Promise(r => setTimeout(r, 450));
    });
    assert.equal(h.repeat, true);
});

test('unlockRoomForNpc (R3 m1): the bridge\'s repeat wins over alreadyUnlocked, so a retry of this page\'s own unlock announces', async () => {
    const { win } = fakeWindow({
        scenarioRooms: { annex: { locked: true } },
        bridge: async () => ({ success: true, alreadyUnlocked: true, repeat: false }),
        loadRoom: async room => { win.rooms[room] = {}; }
    });
    let h;
    await withWindow(win, async () => {
        h = createEngineWorld().unlockRoomForNpc({ roomId: 'annex' }, 'clerk');
        await new Promise(r => setTimeout(r, 450));
    });
    assert.equal(h.state, 'opened');
    assert.equal(h.repeat, undefined, 'not a repeat: npc_opened_room still fires');
});

// ---- R2 m3, m4 ----------------------------------------------------------------------------------

test('findWorldPath (R2 m3): a throw in the middle of the carve itself still restores every cell written', () => {
    const pm = wallManager();
    window.doorGates = { shutGatesFor: () => [GATE] };
    const before = JSON.stringify(pm.worldGrid);
    // the opening yields two cells (written first), then throws part-way
    pm._gateOpeningCells = function* () { yield { cx: 13, cy: 21 }; yield { cx: 14, cy: 21 }; throw new Error('carve boom'); };
    assert.throws(() => search(pm, { passGatesFor: 'clerk' }), /carve boom/);
    assert.equal(JSON.stringify(pm.worldGrid), before, 'restored although the carve threw part-way');
});

test('_nsCornerCells (R2 m4): reads the corner indices without copying the grid', () => {
    const pm = wallManager();
    let copied = 0;
    const grid = pm.worldGrid;
    pm.worldGrid = new Proxy(grid, { get(t, k) { if (k === 'map' || k === 'slice') copied++; return t[k]; } });
    const c = pm._nsCornerCells(96, 160);
    assert.equal(copied, 0, 'no map/slice on the world grid');
    assert.equal(c.length, 2);
    const ref = nsDoorCornerCells(pm.worldGridBounds, 96, 160);
    assert.deepEqual(c, [{ cx: ref.cx1, cy: ref.cy2 }, { cx: ref.cx2, cy: ref.cy2 }]);
    assert.deepEqual(nsDoorCornerCells({ minX: 0, minY: 0, cols: 40, rows: 40, step: 8 }, 96, 160), { cx1: 12, cx2: 20, cy2: 24 });
    const stub = [[], [], []];
    applyNSDoorCornerBlocks(stub, { minX: 0, minY: 0, cols: 40, rows: 3, step: 8 }, 0, 0);
    assert.deepEqual(stub[2].filter(v => v === 1).length, 2, 'applyNSDoorCornerBlocks still blocks the two corners');
});
