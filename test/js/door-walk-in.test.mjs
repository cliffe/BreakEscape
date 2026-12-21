// A tap or E on an ordinary door that opens for the player walks him on through it, in the same action
// (backlog 589). doors.js calls window.doorWalkBegin at the tap and window.doorWalkOpened once the door has
// finished opening for a player; core/game.js builds both from systems/door-walk-in.js. No walk for an NPC's
// open, an unlock with no tap, a newer move, a player out of reach, KO/frozen, or a minigame still up.
// doors.js, door-walk-in.js and path-doorways.js are loaded by data URL.
// Run with: node test/js/door-walk-in.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const load = (f) => import(dataUrl(readFileSync(join(js, f), 'utf8')));
globalThis.window = {};
globalThis.Phaser = { Math: { Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } };
console.log = () => {};
const { canonicalDoorway, openDoorwayWalkThrough } = await load('systems/path-doorways.js');
const walkIn = await load('systems/door-walk-in.js');

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;');
// The ordinary unlock path: handleUnlock -> unlockTarget -> unlockDoor (window.unlockDoor) -> openDoor
stub('./unlock-system.js', `export const handleUnlock = (door) => globalThis.__hooks.unlock(door),
    notifyServerUnlock = async () => ({ success: true }),
    playerHoldsRfidCredentialFor = () => false;`);
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t;');
stub('./interaction-repeat.js', 'export const isRepeatInteraction = () => false;');
stub('./room-ready.js', 'export const waitForRoomReady = (get, p) => Promise.resolve(p).then(() => ({ ready: true, room: get() }));');
const { handleDoorInteraction, openDoorForNpc } = await import(dataUrl(src));

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const FAST = { WATCH: walkIn.WATCH_MS };

function mk(direction, extra = {}) {
    const side = direction === 'east' || direction === 'west';
    const x = 200, y = 300;
    return {
        x, y, active: true, body: { enable: true }, setActive(v) { this.active = v; }, destroy() { this.gone = true; },
        doorProperties: { roomId: 'a', connectedRoom: 'b', direction, worldX: x, worldY: y, isSideDoor: side, open: false, locked: false, ...extra }
    };
}

// The glue, as core/game.js builds it, with the engine's pieces replaced by recorders
function world({ direction = 'north', player, locked = false, loaded = true } = {}) {
    const s = { moves: [], serial: 0, busy: false, minigame: false, walking: false };
    window.player = { x: 200, y: direction === 'north' ? 330 : direction === 'south' ? 270 : direction === 'east' ? 170 : 230, ...(player || {}) };
    if (direction === 'east' || direction === 'west') window.player.y = 300;
    window.eventDispatcher = { emit() {} };
    window.pathfindingManager = { markDoorWalkable() {}, markSideDoorCorridor() {}, unmarkDoor() {}, rebuildWorldGrid() {} };
    window.gameAlert = () => {};
    window.game = { scene: { isActive: () => true } };
    window.roomDataCache = new Map();
    window.rooms = loaded ? { a: {}, b: {} } : { a: {} };
    window.loadRoom = async (r) => { window.rooms[r] = {}; };
    window.DISABLE_LOCKS = false;
    window.roomPositions = {};
    window.gameScenario = { rooms: {} };
    window.doorGates = null;
    const door = mk(direction, { locked });
    s.door = door;
    const glue = walkIn.createDoorWalkIn({
        player: () => window.player,
        throughPoint: (d, feet) => {
            const pr = d.doorProperties;
            const dw = canonicalDoorway({ x: pr.worldX, y: pr.worldY, direction: pr.direction, shared: pr.shared === true });
            return dw ? openDoorwayWalkThrough([dw], { x: dw.cx, y: dw.cy }, feet) : null;
        },
        moveTo: (x, y) => { s.moves.push([x, y]); s.serial++; },
        feet: (p) => ({ x: p.x, y: p.y }),
        range: 64,
        busy: () => s.busy,
        minigameOpen: () => s.minigame,
        serial: () => s.serial,
        walkingTo: () => s.walking
    });
    window.doorWalkBegin = (d) => glue.begin(d);
    window.doorWalkOpened = (d) => glue.opened(d);
    window.doorWalkCancel = () => glue.cancel();
    s.glue = glue;
    // An unlocked door opens at once; a locked one is opened by the test (key, PIN, remote, ...)
    globalThis.__hooks = { unlock: (d) => { if (!d.doorProperties.locked) window.unlockDoor(d); } };
    return s;
}

// ---- unlocked doors -------------------------------------------------------------------------------------

test('a tap on an unlocked door walks him through it, once the far room is there', async () => {
    const s = world({ loaded: false });
    await handleDoorInteraction(s.door);
    await tick();
    assert.equal(s.door.doorProperties.open, true);
    assert.equal(s.moves.length, 1);
});

test('north door: the walk ends 64 px past the doorway centre, on the far side from his feet', async () => {
    const s = world({ direction: 'north' });
    await handleDoorInteraction(s.door);
    await tick();
    assert.deepEqual(s.moves, [[200, 300 - 64]]);
});

test('south door: 64 px south of the centre when he comes from the north', async () => {
    const s = world({ direction: 'south' });
    await handleDoorInteraction(s.door);
    await tick();
    assert.deepEqual(s.moves, [[200, 300 + 64]]);
});

test('east door (centre 16 px east of the sprite): 48 px past it, on its row', async () => {
    const s = world({ direction: 'east' });
    await handleDoorInteraction(s.door);
    await tick();
    assert.deepEqual(s.moves, [[200 + 16 + 48, 300]]);
});

test('west door: 48 px west of its centre when he comes from the east', async () => {
    const s = world({ direction: 'west' });
    window.player.x = 230;
    await handleDoorInteraction(s.door);
    await tick();
    assert.deepEqual(s.moves, [[200 - 16 - 48, 300]]);
});

// ---- no walk ---------------------------------------------------------------------------------------------

test('an NPC opening the door never walks the player (even with a tap pending on it)', async () => {
    const s = world();
    s.door.doorProperties.locked = false;
    window.doorWalkBegin(s.door);
    assert.equal(openDoorForNpc(s.door, 'npc_1'), true);
    await tick();
    assert.equal(s.door.doorProperties.open, true);
    assert.deepEqual(s.moves, []);
});

test('an unlock with no tap (event mapping, ink tag, phone) opens the door and walks nobody', async () => {
    const s = world({ locked: true });
    window.unlockDoor(s.door);
    await tick();
    assert.equal(s.door.doorProperties.open, true);
    assert.deepEqual(s.moves, []);
});

test('a tap that opened nothing (refused) does not leave a walk waiting for a later remote unlock', async () => {
    const s = world({ locked: true });
    await handleDoorInteraction(s.door);                       // locked: the handler does nothing
    assert.ok(s.glue.get(), 'the tap is pending');
    s.glue.get().t -= walkIn.PENDING_MS + 1;                   // time passes with no open
    window.unlockDoor(s.door);                                 // a remote unlock
    await tick();
    assert.deepEqual(s.moves, []);
});

test('a newer move request after the tap stops the walk', async () => {
    const s = world({ loaded: false });
    window.loadRoom = async (r) => { await tick(20); window.rooms[r] = {}; };
    const p = handleDoorInteraction(s.door);
    await tick(2);
    s.serial++;                                                // he tapped elsewhere while the room loaded
    await p; await tick(40);
    assert.equal(s.door.doorProperties.open, true);
    assert.deepEqual(s.moves, []);
});

test('out of reach when the door finishes opening: no walk', async () => {
    const s = world({ loaded: false });
    window.loadRoom = async (r) => { await tick(20); window.rooms[r] = {}; };
    const p = handleDoorInteraction(s.door);
    window.player.y = 500;
    await p; await tick(40);
    assert.deepEqual(s.moves, []);
});

test('knocked out, frozen or in a menu: no walk', async () => {
    const s = world();
    s.busy = true;
    await handleDoorInteraction(s.door);
    await tick();
    assert.equal(s.door.doorProperties.open, true);
    assert.deepEqual(s.moves, []);
});

test('a walk to that very point already under way is not restarted', async () => {
    const s = world();
    s.walking = true;
    await handleDoorInteraction(s.door);
    await tick();
    assert.deepEqual(s.moves, []);
});

// ---- locked doors: key, PIN, lockpick -------------------------------------------------------------------

test('a key (no minigame) opens a locked door and he walks through', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = (d) => { d.doorProperties.locked = false; window.unlockDoor(d); };
    await handleDoorInteraction(s.door);
    await tick();
    assert.equal(s.moves.length, 1);
});

test('a minigame unlock: no walk under the panel, one walk after it closes', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };   // the PIN pad opens and stops his walk
    await handleDoorInteraction(s.door);
    await tick();
    assert.deepEqual(s.moves, []);
    window.unlockDoor(s.door);                                // solved: the door opens under the panel
    await tick();
    assert.deepEqual(s.moves, [], 'still under the minigame');
    s.minigame = false; s.serial++;                           // the panel closes
    await tick(walkIn.WATCH_MS * 3);
    assert.equal(s.moves.length, 1);
    assert.equal(s.glue.get(), null);
});

test('a minigame that closes before the door opens still walks him (minigame close, then the server check)', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    s.minigame = false;
    await tick(walkIn.WATCH_MS * 2);
    window.unlockDoor(s.door);
    await tick();
    assert.equal(s.moves.length, 1);
});

test('a move made after the minigame closed, before the door opens, stops the walk', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    s.minigame = false;
    await tick(walkIn.WATCH_MS * 2);
    s.serial++;
    window.unlockDoor(s.door);
    await tick();
    assert.deepEqual(s.moves, []);
});

test('a minigame that never closes: the wait runs out and nothing walks', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    let t = 0;
    const realNow = Date.now;
    Date.now = () => realNow() + t;
    try {
        window.unlockDoor(s.door);
        await tick();
        t = walkIn.MINIGAME_WAIT_MS + 500;
        await tick(walkIn.WATCH_MS * 3);
        s.minigame = false;
        await tick(walkIn.WATCH_MS * 3);
    } finally { Date.now = realNow; }
    assert.deepEqual(s.moves, []);
    assert.equal(s.glue.get(), null);
});

test('a cancelled minigame, then a remote unlock later: no walk', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    s.minigame = false;                                       // cancelled, door still locked
    await tick(walkIn.WATCH_MS * 2);
    const realNow = Date.now;
    Date.now = () => realNow() + walkIn.AFTER_MINIGAME_MS + 1000;
    try {
        await tick(walkIn.WATCH_MS * 4);
        window.unlockDoor(s.door);
        await tick();
    } finally { Date.now = realNow; }
    assert.deepEqual(s.moves, []);
});

// Stop the watch timers so node exits
test.after(() => { window.doorWalkBegin = null; });
