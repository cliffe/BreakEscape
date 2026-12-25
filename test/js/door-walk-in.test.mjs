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
const { canonicalDoorway, openDoorwayWalkThrough, inDoorwayTapZone } = await load('systems/path-doorways.js');
const { openProppedDoor } = await load('systems/npc-workarounds.js');
const walkIn = await load('systems/door-walk-in.js');

let src = readFileSync(join(js, 'systems/doors.js'), 'utf8');
const stub = (spec, body) => { src = src.replace(`from '${spec}'`, `from '${dataUrl(body)}'`); };
stub('../utils/constants.js', 'export const TILE_SIZE = 32, GRID_UNIT_WIDTH_PX = 320, GRID_UNIT_HEIGHT_PX = 288, DOOR_INTERACTION_RANGE = 64;');
// The ordinary unlock path: handleUnlock -> unlockTarget -> unlockDoor (window.unlockDoor) -> openDoor
stub('./unlock-system.js', `export const handleUnlock = (door) => globalThis.__hooks.unlock(door),
    notifyServerUnlock = async () => ({ success: true }),
    playerHoldsRfidCredentialFor = () => false;`);
stub('../utils/locked-hint.js', 'export const appendLockedHint = (b) => b, lockedHintDuration = (l, ms) => ms, doorRefusalTitle = (l, t) => t, refusalOptions = () => ({});');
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
    window.__doorWalkInOff = false;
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
        walkingTo: () => s.walking,
        disabled: () => window.__doorWalkInOff === true
    });
    window.doorWalkBegin = (d) => glue.begin(d);
    window.doorWalkOpened = (d) => glue.opened(d);
    window.doorWalkCancel = () => glue.cancel();
    window.doorWalkOpening = (d) => glue.opening?.(d);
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

test('an unlock with no tap at all (unlockDoor called straight, as an event or ink unlock ends up doing) opens the door and walks nobody', async () => {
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
    s.minigame = false;                                       // the panel closes (closing is not a move request)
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

test('a slow server check: the door opens 5 s after the minigame closed, and he still walks', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    s.minigame = false;
    await tick(walkIn.WATCH_MS * 2);
    const realNow = Date.now;
    Date.now = () => realNow() + 5000;                        // the unlock request is still in flight
    try {
        await tick(walkIn.WATCH_MS * 4);
        window.unlockDoor(s.door);
        await tick();
    } finally { Date.now = realNow; }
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


// ---- R1 review: refused taps, NPC props, slow opens -----------------------------------------------------

// Date.now runs ahead by `skew` ms; the watch and the age checks read it
let skew = 0;
const realNow = Date.now;
Date.now = () => realNow() + skew;
test.beforeEach(() => { skew = 0; });

test('a refused tap, a walk to a guard and a conversation minigame, then the guard props the door: no walk', async () => {
    const s = world({ locked: true });
    await handleDoorInteraction(s.door);                      // refused: the door stays locked, nothing opens
    skew = 3000; s.serial += 2;                               // he walks off (a tap) and talks (the chat bumps the serial)
    s.minigame = true;
    await tick(walkIn.WATCH_MS * 3);
    s.minigame = false;
    await tick(walkIn.WATCH_MS * 2);
    window.rooms.a.doorSprites = [s.door];
    openProppedDoor('b', null, window);                       // npc-workarounds: the guard props it
    await tick();
    assert.equal(s.door.doorProperties.open, true);
    assert.deepEqual(s.moves, []);
    assert.equal(s.glue.get(), null);
});

test('a refused tap, then any prop opening of that sprite (no minigame) while he has moved: no walk', async () => {
    const s = world({ locked: true });
    await handleDoorInteraction(s.door);
    s.serial++;                                               // he walked away
    skew = 5000;
    window.rooms.a.doorSprites = [s.door];
    openProppedDoor('b', null, window);
    await tick();
    assert.equal(s.door.doorProperties.open, true);
    assert.deepEqual(s.moves, []);
});

test('a refused tap, then a workaround open with him standing still: still no walk', async () => {
    const s = world({ locked: true });
    await handleDoorInteraction(s.door);
    skew = 5000;
    window.rooms.a.doorSprites = [s.door];
    openProppedDoor('b', null, window);
    await tick();
    assert.deepEqual(s.moves, []);
});

test('the tap\'s own minigame is allowed to bump the serial once; a later conversation is not his unlock', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    assert.ok(s.glue.get(), 'kept: the first sighting is one bump and inside a second');
    s.minigame = false;
});

test('a slow open: the far room takes 6 s to load after the minigame closed, and he still walks', async () => {
    const s = world({ locked: true, loaded: false });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    s.minigame = false;
    await tick(walkIn.WATCH_MS * 2);
    window.loadRoom = async (r) => {
        await tick(walkIn.WATCH_MS * 3);                      // the watch runs while the room loads
        skew += 6000;
        await tick(walkIn.WATCH_MS * 3);
        window.rooms[r] = {};
    };
    window.unlockDoor(s.door);
    await tick(walkIn.WATCH_MS * 10);
    assert.equal(s.door.doorProperties.open, true);
    assert.equal(s.moves.length, 1);
});

test('a slow open does not hide a move he made while the room loaded', async () => {
    const s = world({ locked: true, loaded: false });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    s.minigame = false;
    await tick(walkIn.WATCH_MS * 2);
    window.loadRoom = async (r) => { await tick(walkIn.WATCH_MS * 3); s.serial++; skew += 6000; window.rooms[r] = {}; };
    window.unlockDoor(s.door);
    await tick(walkIn.WATCH_MS * 8);
    assert.deepEqual(s.moves, []);
});

test('a tap made in the tick right after the minigame closed cancels the walk', async () => {
    const s = world({ locked: true });
    globalThis.__hooks.unlock = () => { s.minigame = true; s.serial++; };
    await handleDoorInteraction(s.door);
    await tick(walkIn.WATCH_MS * 2);
    window.unlockDoor(s.door);                                // opens under the panel: waits for it to close
    await tick(walkIn.WATCH_MS * 2);
    s.minigame = false; s.serial++;                           // closes, and he taps at once, before the next tick
    await tick(walkIn.WATCH_MS * 3);
    assert.deepEqual(s.moves, []);
});

// ---- the test bridge's switch (window.__test.doors.walkIn) ------------------------------------------------

test('with the walk-in switched off a tap opens the door and walks nobody; switched on again it walks', async () => {
    const s = world();
    window.__doorWalkInOff = true;                            // __test.doors.walkIn(false)
    await handleDoorInteraction(s.door);
    await tick();
    assert.equal(s.door.doorProperties.open, true);
    assert.deepEqual(s.moves, []);
    assert.equal(s.glue.get(), null);
    const s2 = world();                                       // a second door; the switch is back on
    window.__doorWalkInOff = false;                           // __test.doors.walkIn(true)
    await handleDoorInteraction(s2.door);
    await tick();
    assert.equal(s2.moves.length, 1);
});

test.after(() => { Date.now = realNow; });

// Stop the watch timers so node exits
test.after(() => { window.doorWalkBegin = null; });

// ---- onward: a tap in the next room walks on to that spot once through (door-tap-through.js) -------------

const AFTER_START = () => tick(walkIn.WATCH_MS * 3);
const SPOT = { x: 200, y: 80 };                    // deep in the room north of the door at (200,300)
const through = [200, 236];

// The glue as core/game.js builds it: begin() gets the tapped spot, and it can ask whether a walk is under way
function onwardWorld(opts = {}, spot = SPOT) {
    const s = world(opts);
    s.moving = false;
    s.uses = [];
    if (opts.clock) s.clock = { t: 1000, fn: null };
    const glue = walkIn.createDoorWalkIn({
        player: () => window.player,
        throughPoint: () => ({ x: through[0], y: through[1] }),
        moveTo: (x, y, onBlocked) => { s.moves.push([x, y]); s.serial++; s.onBlocked = onBlocked; },
        // game.js useTargetPastDoor: the ordinary far tap on the object or person (a walk, so a move)
        useOnward: (t, to) => { s.uses.push([t.id, to.x, to.y]); s.serial++; },
        feet: (p) => ({ x: p.x, y: p.y }),
        range: 64,
        busy: () => s.busy,
        minigameOpen: () => s.minigame,
        serial: () => s.serial,
        walkingTo: () => false,
        isMoving: () => s.moving,
        isWaiting: () => !!s.waiting,
        ...(s.clock ? { now: () => s.clock.t, every: (fn) => { s.clock.fn = fn; return 1; }, stop: () => {} } : {})
    });
    window.doorWalkBegin = (d) => glue.begin(d, spot);
    window.doorWalkOpened = (d) => glue.opened(d);
    window.doorWalkCancel = () => glue.cancel();
    window.doorWalkOpening = (d) => glue.opening(d);
    s.glue = glue;
    return s;
}

test('onward: the walk through first, and the tapped spot only once that walk has ended', async () => {
    const s = onwardWorld();
    await handleDoorInteraction(s.door);
    await tick();
    s.moving = true;
    await AFTER_START();
    assert.deepEqual(s.moves, [through], 'still walking through');
    s.moving = false;
    await AFTER_START();
    assert.deepEqual(s.moves, [through, [SPOT.x, SPOT.y]]);
    assert.equal(s.glue.carrying(), null);
    assert.equal(s.glue.last(), 'onward');
});

test('onward: someone in the doorway who does not move ends it: no second walk into them', async () => {
    const s = onwardWorld();
    await handleDoorInteraction(s.door);
    await tick();
    s.moving = true;
    await AFTER_START();
    s.moving = false;
    s.onBlocked();
    assert.equal(s.glue.carrying(), null);
    assert.equal(s.glue.last(), 'onward-blocked');
    await AFTER_START();
    assert.deepEqual(s.moves, [through]);
});

test('onward: time spent waiting for someone to move does not use up ONWARD_MS; walking time does', () => {
    for (const waiting of [true, false]) {
        const s = onwardWorld({ clock: true });
        s.glue.begin(s.door, SPOT);
        s.glue.opened(s.door);
        const run = (ms) => { for (let i = 0; i < ms; i += 100) { s.clock.t += 100; s.clock.fn(); } };
        s.moving = true;
        run(4000);
        s.waiting = waiting;
        run(2500);
        s.waiting = false;
        run(1000);
        s.moving = false;
        run(100);
        assert.deepEqual(s.moves, waiting ? [through, [SPOT.x, SPOT.y]] : [through]);
        assert.equal(s.glue.last(), waiting ? 'onward' : 'onward-timeout');
    }
});

test('game.js tells the walk-in when a person stops or holds up the walk through', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    const glue = game.slice(game.indexOf('createDoorWalkIn({'), game.indexOf('window.doorWalkBegin'));
    assert.match(glue, /moveTo: \(x, y, onBlocked\) => movePlayerToPoint\(x, y, \{ onPersonBlocks: [\s\S]{0,160}onBlocked\?\.\(\)/);
    assert.match(glue, /isWaiting: \(\) => !!window\.isWalkWaiting/);
});

test('onward: a walk through never seen moving still carries on, after ONWARD_START_MS', async () => {
    const s = onwardWorld();
    await handleDoorInteraction(s.door);
    await AFTER_START();
    assert.equal(s.moves.length, 1, 'not yet');
    skew += walkIn.ONWARD_START_MS + 1;
    await AFTER_START();
    assert.deepEqual(s.moves, [through, [SPOT.x, SPOT.y]]);
});

for (const [what, spoil, why] of [
    ['a newer move', (s) => { s.serial++; }, 'onward-moved'],
    ['a busy player', (s) => { s.busy = true; }, 'onward-busy'],
    ['a minigame', (s) => { s.minigame = true; }, 'onward-busy'],
    ['a walk that does not end in time', () => { skew += walkIn.ONWARD_MS + 1; }, 'onward-timeout']
]) {
    test(`onward: ${what} drops the second leg`, async () => {
        const s = onwardWorld();
        await handleDoorInteraction(s.door);
        await tick();
        s.moving = true;
        await AFTER_START();
        spoil(s);
        await AFTER_START();
        s.moving = false;
        await AFTER_START();
        assert.deepEqual(s.moves, [through]);
        assert.equal(s.glue.carrying(), null);
        assert.equal(s.glue.last(), why);
    });
}

test('onward: a spot nearer than the through point is one walk straight to it', async () => {
    const spot = { x: 200, y: 260 };
    const s = onwardWorld({}, spot);
    await handleDoorInteraction(s.door);
    await tick();
    assert.deepEqual(s.moves, [[200, 260]]);
    assert.equal(s.glue.carrying(), null);
});

test('onward: a new door tap, or a refusal, forgets the old second leg', async () => {
    for (const forget of [(s) => s.glue.begin(mk('north')), (s) => s.glue.cancel()]) {
        const s = onwardWorld();
        await handleDoorInteraction(s.door);
        await tick();
        assert.ok(s.glue.carrying());
        forget(s);
        assert.equal(s.glue.carrying(), null);
        skew += walkIn.ONWARD_START_MS + 1;
        await AFTER_START();
        assert.deepEqual(s.moves, [through]);
        s.glue.cancel();
    }
});

// ---- onward to an object or person tapped in the next room (backlog: object tap past a shut door) ---------
const BOOK = { id: 'book' };
const OBJ_SPOT = { x: 200, y: 80, target: BOOK };

test('onward object: through the door first, then the object is handed to the far-tap walk, no walk to the spot', async () => {
    const s = onwardWorld({}, OBJ_SPOT);
    await handleDoorInteraction(s.door);
    await tick();
    s.moving = true;
    await AFTER_START();
    assert.deepEqual(s.uses, [], 'not while still walking through');
    s.moving = false;
    await AFTER_START();
    assert.deepEqual(s.moves, [through]);
    assert.deepEqual(s.uses, [['book', 200, 80]]);
    assert.equal(s.glue.last(), 'onward');
});

test('onward object: one just past the doorway is still walked through to before it is handed over', async () => {
    const s = onwardWorld({}, { x: 200, y: 260, target: BOOK });
    await handleDoorInteraction(s.door);
    await tick();
    s.moving = true;
    await AFTER_START();
    assert.deepEqual(s.moves, [through]);
    assert.deepEqual(s.uses, [], 'not while still walking through');
    s.moving = false;
    await AFTER_START();
    assert.deepEqual(s.uses, [['book', 200, 260]]);
});

test('onward object: someone in the doorway: the walk through stops, the object is never used', async () => {
    const s = onwardWorld({}, OBJ_SPOT);
    await handleDoorInteraction(s.door);
    await tick();
    s.moving = true;
    await AFTER_START();
    s.moving = false;
    s.onBlocked();
    skew += walkIn.ONWARD_START_MS + 1;
    await AFTER_START();
    assert.deepEqual(s.uses, []);
    assert.equal(s.glue.last(), 'onward-blocked');
});

for (const [what, spoil] of [
    ['a refusal', (s) => s.glue.cancel()],
    ['a newer scene tap (dropOnward)', (s) => s.glue.dropOnward()],
    ['a newer move', (s) => { s.serial++; }],
    ['a busy player (KO, frozen)', (s) => { s.busy = true; }],
    ['a minigame or conversation', (s) => { s.minigame = true; }]
]) {
    test(`onward object: ${what} after the open drops the object use`, async () => {
        const s = onwardWorld({}, OBJ_SPOT);
        await handleDoorInteraction(s.door);
        await tick();
        s.moving = true;
        await AFTER_START();
        spoil(s);
        await AFTER_START();
        s.moving = false; s.busy = false; s.minigame = false;
        skew += walkIn.ONWARD_START_MS + 1;
        await AFTER_START();
        assert.deepEqual(s.uses, []);
        assert.equal(s.glue.carrying(), null);
    });
}

test('onward object: a newer scene tap before the open: the door is still walked through, the object is not used', () => {
    const s = onwardWorld({}, OBJ_SPOT);
    s.glue.begin(s.door, OBJ_SPOT);
    s.glue.dropOnward();
    assert.equal(s.glue.get().onward, null);
    assert.equal(s.glue.opened(s.door), true);
    assert.deepEqual(s.moves, [through]);
    assert.equal(s.glue.carrying(), null);
    s.glue.cancel();
});

test('onward object: a refused open leaves nothing pending', () => {
    const s = onwardWorld({}, OBJ_SPOT);
    s.glue.begin(s.door, OBJ_SPOT);
    s.glue.cancel();
    assert.equal(s.glue.get(), null);
    assert.equal(s.glue.opened(s.door), false);
    assert.deepEqual(s.uses, []);
});

test('onward object: retarget to another object, or to a bare spot, replaces the target', () => {
    const s = onwardWorld({}, OBJ_SPOT);
    s.glue.begin(s.door, OBJ_SPOT);
    assert.equal(s.glue.retarget(s.door, { x: 220, y: 90, target: { id: 'lamp' } }, 1000), true);
    assert.equal(s.glue.get().onward.target.id, 'lamp');
    assert.equal(s.glue.retarget(s.door, { x: 230, y: 95 }, 1000), true);
    assert.deepEqual(s.glue.get().onward, { x: 230, y: 95 });
    s.glue.cancel();
});

// A ground tap only uses an unlocked door, which has no minigame of its own: one that shows is his own choice
for (const [what, closeFirst] of [['closed before', true], ['still up when', false]]) {
    test(`onward: a conversation he opens, ${what} the door opens, ends the whole walk`, async () => {
        const s = onwardWorld();
        s.glue.begin(s.door, SPOT);
        s.glue.opening(s.door);
        s.minigame = true; s.serial++;
        await tick(walkIn.WATCH_MS * 2);
        if (closeFirst) s.minigame = false;
        window.doorWalkOpened(s.door);
        s.minigame = false;
        await AFTER_START();
        skew += walkIn.ONWARD_START_MS + 1;
        await AFTER_START();
        assert.deepEqual(s.moves, []);
        assert.equal(s.glue.last(), 'other-minigame');
    });
}

// ---- one tap on both sprites of a doorway ----------------------------------------------------------------

// Both rooms draw a sprite for the doorway; one click can reach the far room's (its zone) and then the
// player's own (the scene handler). The first to be answered opens the door and removes its twin.
function twinWorld(direction = 'north') {
    const s = world({ direction });
    const asked = [];
    globalThis.__hooks = { unlock: (d) => asked.push(d) };
    const own = s.door;
    const far = mk({ north: 'south', south: 'north', east: 'west', west: 'east' }[direction], { roomId: 'b', connectedRoom: 'a' });
    for (const d of [own, far]) d.destroy = function () { this.gone = true; this.active = false; };
    window.rooms = { a: { doorSprites: [own] }, b: { doorSprites: [far] } };
    return Object.assign(s, { own, far, asked });
}

for (const direction of ['north', 'south', 'east', 'west']) {
    test(`twin sprites, ${direction}: the far room's sprite is answered first and he still walks through`, async () => {
        const s = twinWorld(direction);
        await handleDoorInteraction(s.far);
        await handleDoorInteraction(s.own);
        assert.equal(s.asked.length, 2);
        window.unlockDoor(s.asked[0]);
        await tick();
        assert.equal(s.far.doorProperties.open, true);
        assert.equal(s.moves.length, 1);
    });
}

test('twin sprites: sameDoorway pairs the two sides of one doorway and nothing else', () => {
    const own = mk('north');
    const far = mk('south', { roomId: 'b', connectedRoom: 'a' });
    assert.equal(walkIn.sameDoorway(own, own), true);
    assert.equal(walkIn.sameDoorway(own, far), true);
    assert.equal(walkIn.sameDoorway(far, own), true);
    for (const other of [
        mk('south', { roomId: 'b', connectedRoom: 'a', worldX: 360 }),   // the second doorway of the same pair
        mk('north', { roomId: 'b', connectedRoom: 'a' }),                // same side
        mk('south', { roomId: 'c', connectedRoom: 'a' }),                // another room
        mk('north', { worldX: 360 }),                                    // another sprite of his own room
        null
    ]) assert.equal(walkIn.sameDoorway(own, other), false);
});

test('twin sprites: a second doorway between the same two rooms stays distinct', async () => {
    const s = twinWorld('north');
    const second = mk('south', { roomId: 'b', connectedRoom: 'a', worldX: 360 });
    window.doorWalkBegin(s.own);
    window.doorWalkOpening(second);
    assert.equal(window.doorWalkOpened(second), false);
    assert.deepEqual(s.moves, []);
    assert.equal(s.glue.last(), 'other-door');
    assert.equal(s.glue.get()?.door, s.own, 'his own tap is still pending');
    assert.equal(window.doorWalkOpened(s.far), true);
    assert.equal(s.moves.length, 1);
});

test('twin sprites: a repeat on the other sprite keeps an opening under way, past the pending age', async () => {
    const s = twinWorld('north');
    window.doorWalkBegin(s.far);
    window.doorWalkOpening(s.far);
    window.doorWalkBegin(s.own);
    skew += walkIn.PENDING_MS + 1;
    assert.equal(window.doorWalkOpened(s.far), true);
    assert.equal(s.moves.length, 1);
});

test('a walk given up says why', async () => {
    const s = twinWorld('north');
    window.doorWalkBegin(s.own);
    window.doorWalkCancel();
    assert.equal(s.glue.last(), 'cancelled');
    window.doorWalkBegin(s.own);
    skew += walkIn.PENDING_MS + 1;
    await tick(walkIn.WATCH_MS * 2);
    assert.equal(s.glue.last(), 'stale');
    window.doorWalkBegin(s.own);
    window.doorWalkBegin(mk('north', { worldX: 360 }));
    assert.equal(s.glue.last(), 'replaced');
    s.glue.cancel();
});

// ---- a second tap past the doorway while its walk-in is pending -----------------------------------------

test('retarget: inside the window only the spot changes; otherwise the door is to be used again', () => {
    const s = twinWorld('north');
    const spot = { x: 210, y: 150 };
    assert.equal(s.glue.retarget(s.own, spot, 300), false, 'nothing pending');
    window.doorWalkBegin(s.own);
    assert.equal(s.glue.retarget(s.own, spot, 300), true);
    assert.deepEqual(s.glue.get().onward, spot);
    assert.equal(s.glue.retarget(s.far, spot, 300), true, 'the twin is the same doorway');
    assert.equal(s.glue.retarget(mk('north', { worldX: 360 }), spot, 300), false, 'another doorway');
    window.doorWalkOpening(s.own);
    skew += 301;
    assert.equal(s.glue.retarget(s.own, spot, 300), false, 'stuck opening: the window still closes');
    window.doorWalkBegin(s.own);
    s.serial++;
    assert.equal(s.glue.retarget(s.own, spot, 300), true, 'a move since: this tap is the newer one');
    assert.equal(s.glue.get().ref, s.serial);
    s.glue.cancel();
});

// ---- a tapped spot in the opening itself -----------------------------------------------------------------

test('onward: a spot in a side doorway walks him through, not into the opening', () => {
    const s = world({ direction: 'east' });
    const dw = canonicalDoorway({ x: s.door.x, y: s.door.y, direction: 'east' });
    const glue = walkIn.createDoorWalkIn({
        player: () => window.player,
        throughPoint: (d, feet) => openDoorwayWalkThrough([dw], { x: dw.cx, y: dw.cy }, feet),
        inDoorway: (d, point) => inDoorwayTapZone(dw, point),
        moveTo: (x, y) => s.moves.push([x, y]),
        feet: (p) => ({ x: p.x, y: p.y }),
        range: 64
    });
    glue.begin(s.door, { x: s.door.x + 24, y: s.door.y + 8 });
    glue.opened(s.door);
    assert.deepEqual(s.moves, [[dw.cx + 48, dw.cy]]);
    assert.equal(glue.carrying(), null);
});

test('game.js gives the walk-in the path-doorways zone test', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /inDoorway: \(door, point\) => \{[\s\S]{0,120}inDoorwayTapZone\(d, point\)/);
    assert.match(game, /import \{[^}]*inDoorwayTapZone[^}]*\} from '\.\.\/systems\/path-doorways\.js'/);
});

test('a stale tap past a door (failed open, no cancel) does not mark a later plain door tap as one', () => {
    for (const stale of [true, false]) {
        const s = onwardWorld({ clock: true });
        s.glue.begin(s.door, SPOT);
        s.glue.opening(s.door);                       // the open then fails without a cancel
        s.clock.t += stale ? walkIn.PENDING_MS : 500;
        s.glue.begin(s.door);
        assert.equal(s.glue.get().ground, !stale);
        s.glue.cancel();
    }
});

test('heading: the tapped thing while the door opens and he walks through; not after a newer move or a failed open', () => {
    const fresh = () => { const s = onwardWorld({ clock: true }, OBJ_SPOT); s.glue.begin(s.door, OBJ_SPOT); return s; };
    let s = fresh();
    assert.equal(s.glue.heading()?.target, BOOK, 'door opening');
    s.glue.opened(s.door);
    assert.equal(s.glue.heading()?.target, BOOK, 'walking through');
    s.serial++;
    assert.equal(s.glue.heading(), null, 'a move since');
    s = fresh();
    s.serial++;
    assert.equal(s.glue.heading(), null, 'a move before the open');
    s = fresh();
    s.glue.opening(s.door);
    s.clock.t += walkIn.AFTER_MINIGAME_MS;
    assert.equal(s.glue.heading(), null, 'the open failed');
    s = fresh();
    s.glue.cancel();
    assert.equal(s.glue.heading(), null, 'refused');
    s = onwardWorld({ clock: true });
    s.glue.begin(s.door, SPOT);
    assert.equal(s.glue.heading(), null, 'a bare spot is not a thing');
});

test('cancel(door): a late refusal from another doorway leaves the newer walk-in pending', () => {
    const s = onwardWorld({ clock: true }, OBJ_SPOT);
    s.glue.begin(s.door, OBJ_SPOT);
    s.glue.cancel(mk('south'));
    assert.equal(s.glue.heading()?.target, BOOK);
    s.glue.cancel(s.door);
    assert.equal(s.glue.heading(), null);
});
