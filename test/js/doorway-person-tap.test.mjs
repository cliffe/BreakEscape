// A tap past a person standing in an open doorway (BL1). The real core/player.js (createPlayer,
// movePlayerToPoint, updatePlayerMovement), the real systems/path-doorways.js and the real
// NPCPathfindingManager on the vendored EasyStar, over a hand-built world: room B (north) and room A
// (south) with a wall between them and one doorway (32 px wide, 64 px deep, as an N/S door is).
// Only Phaser is faked: a toy integrator moves the feet each frame (walls block per axis, a pushable
// person is shoved by the overlap, a person who holds ground blocks like a wall).
// Run with: node test/js/doorway-person-tap.test.mjs
// BL1_OLD_JS=<dir> runs the same file against another copy of the js tree (the old-code check: a dir
// whose core/player.js and systems/path-doorways.js are `git show 1ae6f524a2:` copies).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const realJs = join(here, '../../public/break_escape/js');
const js = process.env.BL1_OLD_JS ? resolve(process.env.BL1_OLD_JS) : realJs;
const modUrl = (rel) => pathToFileURL(join(js, rel)).href;

// The walk's clock is performance.now(): the frames drive it
let clock = 0;
globalThis.performance.now = () => clock;

const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.Phaser = globalThis.Phaser || mk({ Math: { Clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
vm.runInThisContext(readFileSync(join(here, 'vendor/easystar-0.4.4.js'), 'utf8'));
globalThis.EasyStar = globalThis.EasyStar || vm.runInThisContext('EasyStar');
const { NPCPathfindingManager } = await import(pathToFileURL(join(realJs, 'systems/npc-pathfinding.js')).href);
const playerMod = await import(modUrl('core/player.js'));
const pdw = await import(modUrl('systems/path-doorways.js'));
const log = console.log;
console.log = () => {}; console.warn = () => {}; console.error = () => {};

// ---- the world: 40 x 40 cells of 8 px. Wall y 128..192 with the doorway at x 144..176 -------------
const STEP = 8, N = 40;
const WALL = { top: 128, bottom: 192 }, GAP = { left: 144, right: 176 };
const rect = (left, top, right, bottom) => ({ enable: true, immovable: true, left, top, right, bottom });
const PLAYER_START = { x: 250, y: 290 };
const TARGET = { x: 40, y: 60 };          // north-west of the doorway: the straight line runs into the wall
const GAP_CENTRE = { x: 160, y: 160 };
const GAP2 = { left: 240, right: 272 };   // world({ secondGap }): a second doorway east of the first

/** A person. pushable: the overlap shoves them. resist: pushable on paper, but never gives way. */
function person(id, x, y, { w = 16, h = 10, pushable = true, immovable = false, resist = false } = {}) {
    const s = { npcId: id, x, y, active: true, visible: true, resist };
    s.body = { gameObject: s, enable: true, immovable, pushable, get left() { return s.x - w / 2; }, get right() { return s.x + w / 2; }, get top() { return s.y - h / 2; }, get bottom() { return s.y + h / 2; } };
    return s;
}
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * door: 'open' | 'closed' (the gap is walled in the grid and by a body: a locked or closed door).
 * pocket: a walled-off square in room B whose inside no one can reach.
 */
function world({ people = [], door = 'open', hostile = [], gridPeople = true, secondGap = false } = {}) {
    const split = secondGap ? [rect(GAP.right, WALL.top, GAP2.left, WALL.bottom), rect(GAP2.right, WALL.top, 320, WALL.bottom)] : [];
    const walls = [rect(0, 0, 320, 8), rect(0, 312, 320, 320), rect(0, 0, 8, 320), rect(312, 0, 320, 320),
        rect(0, WALL.top, GAP.left, WALL.bottom), ...(secondGap ? split : [rect(GAP.right, WALL.top, 320, WALL.bottom)]),
        rect(16, 16, 48, 24), rect(16, 40, 48, 48), rect(16, 24, 24, 40), rect(40, 24, 48, 40)];
    if (door === 'closed') walls.push(rect(GAP.left, WALL.top, GAP.right, WALL.bottom));
    const grid = Array.from({ length: N }, (_, cy) => Array.from({ length: N }, (_, cx) => (cx === 0 || cy === 0 || cx === N - 1 || cy === N - 1) ? 1 : 0));
    const block = (l, t, r, b) => { for (let cy = Math.floor(t / STEP); cy <= Math.floor((b - 1) / STEP); cy++) for (let cx = Math.floor(l / STEP); cx <= Math.floor((r - 1) / STEP); cx++) grid[cy][cx] = 1; };
    for (const w of walls) block(w.left, w.top, w.right, w.bottom);
    // secondGap's wall pieces carry buildWorldGrid's padding (a cell sideways, 2 px up and down), so a
    // search round someone keeps the body clear of the corners; the older worlds keep their bare grid
    for (const w of split) block(w.left - STEP, w.top - 2, w.right + STEP, w.bottom + 2);
    // the grid keeps a ring of clearance round the pocket's walls: the pocket's inside is cells 3..4
    // An immovable person is a grid obstacle too (rebuildWorldGrid), one cell wider each side
    for (const p of people) if (gridPeople && p.body.immovable) block(p.body.left - STEP, p.body.top, p.body.right + STEP, p.body.bottom);

    const game = mk({
        textures: { get: () => ({ getFrameNames: () => ['breathing-idle_south_frame_000'] }) },
        add: {
            sprite: (x, y) => makePlayerSprite(x, y),
            circle: () => ({ setDepth() { return this; }, setPosition() {}, active: false, destroy() {} }),
            graphics: () => mk()
        },
        physics: {
            add: { existing(s) { s.body = s.__body; } },
            world: {
                bounds: { x: 0, y: 0, width: 320, height: 320 },
                staticBodies: { iterate: (fn) => walls.forEach(fn) },
                bodies: { iterate: (fn) => people.forEach(p => fn(p.body)) }
            }
        },
        anims: { exists: () => false, create() {} },
        tweens: { add() {} },
        time: { delayedCall() {} },
        // the Scene's shape: the loop is on scene.game, there is no scene.loop
        loop: undefined,   // (the catch-all proxy would otherwise answer it)
        game: { loop: { time: 0, delta: 1000 / 60, rawDelta: 1000 / 60 } },
        input: { activePointer: { isDown: false, x: 0, y: 0 } },
        cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 320, height: 320 } }
    });
    const pm = new NPCPathfindingManager(game);
    pm.worldGrid = grid;
    pm.worldGridBounds = { minX: 0, minY: 0, cols: N, rows: N, step: STEP };
    const pf = new globalThis.EasyStar.js();
    pf.setGrid(grid); pf.setAcceptableTiles([0]); pf.enableDiagonals(); pf.disableCornerCutting();
    pm.worldPathfinder = pf;
    if (door === 'open') pm.openDoorways.push({ axis: 'y', cx: GAP_CENTRE.x, cy: GAP_CENTRE.y });
    if (secondGap) pm.openDoorways.push({ axis: 'y', cx: (GAP2.left + GAP2.right) / 2, cy: GAP_CENTRE.y });

    // EasyStar answers on a timeout, as in the game: `pending` counts the searches not yet answered
    const searches = [];   // every findWorldPath the walk makes: { avoid }
    const pending = { n: 0 };
    const realFind = pm.findWorldPath.bind(pm);
    pm.findWorldPath = (sx, sy, ex, ey, cb, avoid = false, o = null) => {
        searches.push({ avoid: !!avoid });
        pending.n++;
        return realFind(sx, sy, ex, ey, (p) => { pending.n--; cb(p); }, avoid, o);
    };

    window.pathfindingManager = pm;
    window.rooms = { A: { npcSprites: people, position: { x: 0, y: 0 } } };
    window.roomPositions = { A: { x: 0, y: 0 } };
    window.gameScenario = { startRoom: 'A', rooms: { A: { connections: {} } } };
    window.npcHostileSystem = { isNPCKO: () => false, isNPCHostile: (id) => hostile.includes(id) };
    window.doorGates = undefined;
    window.seating = undefined; window.playerHealth = undefined; window.playerCombat = undefined; window.getTutorialManager = undefined;
    window.cancelClickToMove?.();
    playerMod.stopHoldWalk();
    return { game, pm, people, walls, grid, searches, pending };
}

function makePlayerSprite(x, y) {
    const s = { x, y, height: 80, width: 80, scaleX: 1, scaleY: 1, direction: 'down', isMoving: false, depth: 0,
        setScale() { return this; }, setDepth(d) { this.depth = d; return this; }, setFlipX() { return this; },
        anims: { play() {}, stop() {}, currentAnim: null, isPlaying: false } };
    const v = { x: 0, y: 0 };
    s.__body = {
        velocity: v, blocked: { none: true }, halfWidth: 9, halfHeight: 5,
        get center() { return { x: s.x, y: s.y }; },
        get left() { return s.x - 9; }, get right() { return s.x + 9; }, get top() { return s.y - 5; }, get bottom() { return s.y + 5; },
        setVelocity(x2, y2) { v.x = x2; v.y = y2; }, setSize() {}, setOffset() {}, setCollideWorldBounds() {}, setBounce() {}, setDrag() {}, setFriction() {}
    };
    return s;
}

/** The player at `start`, a toy integrator, and the helpers a test drives. */
function session(w, start = PLAYER_START) {
    const player = playerMod.createPlayer(w.game);
    player.x = start.x; player.y = start.y;
    const res = { toasts: 0, trace: [], frame: 0, minY: start.y };
    const toast = () => { res.toasts++; };
    const moveAxis = (axis, d) => {
        if (!d) return;
        const prev = player[axis];
        player[axis] += d;
        const b = player.body;
        const pb = { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
        // a solid (a wall, a closed door, someone who holds ground) stops this axis
        const holds = (p) => p.body.immovable || p.body.pushable === false || p.resist;
        const hit = [...w.walls, ...w.people.filter(holds).map(p => p.body)].some(r => overlaps(pb, r));
        if (hit) { player[axis] = prev; b.blocked.none = false; return; }
        // a pushable person in the way is shoved along the same axis, unless that puts them in something solid
        for (const p of w.people) {
            if (holds(p) || !overlaps(pb, p.body)) continue;
            const was = p[axis];
            p[axis] += d;
            const stuck = [...w.walls, ...w.people.filter(o => o !== p && holds(o)).map(o => o.body)].some(r => overlaps(p.body, r));
            if (stuck) { p[axis] = was; player[axis] = prev; b.blocked.none = false; return; }
        }
    };
    const settle = async () => { for (let i = 0; i < 200 && w.pending.n > 0; i++) await new Promise(r => setTimeout(r, 1)); };
    const step = async () => {
        await settle();
        clock += 1000 / 60;
        res.frame++;
        playerMod.updatePlayerMovement();          // reads the contacts the last physics step left
        player.body.blocked.none = true;
        const v = player.body.velocity;
        moveAxis('x', v.x / 60); moveAxis('y', v.y / 60);
        res.minY = Math.min(res.minY, player.y);
        if (res.frame % 6 === 0) res.trace.push([Math.round(player.x), Math.round(player.y)]);
    };
    const run = async (frames, until = () => false) => { for (let i = 0; i < frames && !until(); i++) await step(); };
    const tap = async (x, y, opts = null, frames = 600) => {
        playerMod.movePlayerToPoint(x, y, { onPersonBlocks: toast, ...(opts || {}) });
        await settle();
        await run(frames, () => !playerMod.isMoving && res.frame > 2);
        await run(30); // a stopped walk stays stopped: nothing more is said
        return res;
    };
    const dist = (p) => Math.hypot(player.x - p.x, player.y - p.y);
    return { player, res, step, run, tap, dist, toast };
}
const past = (s) => s.res.minY < WALL.top;   // the feet went north of the wall's top edge: through the doorway

// ---- the cases ------------------------------------------------------------------------------------
test('angled tap past a pushable person in the doorway arrives in the far room, nudging them aside', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y);
    const w = world({ people: [npc] });
    const s = session(w);
    await s.tap(TARGET.x, TARGET.y);
    if (process.env.DBG) log('DBG1', JSON.stringify(s.res.trace.slice(0, 30)), s.res.toasts, JSON.stringify(w.searches));
    assert.ok(past(s), `the feet never got through the doorway (stopped at ${Math.round(s.player.x)},${Math.round(s.player.y)}; trace ${JSON.stringify(s.res.trace.slice(-6))})`);
    assert.ok(s.dist(TARGET) <= 10, `arrived at the tap (ended ${Math.round(s.dist(TARGET))} px away at ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.equal(s.res.toasts, 0, 'the nudge worked: nothing said');
    assert.ok(npc.y < GAP_CENTRE.y - 8, 'the person was shoved on, not walked through');
});

test('the same tap with a clear doorway takes the old route: avoiding searches only, same walk as with nobody about', async () => {
    const far = person('far', 40, 290);
    const a = world({ people: [far] });
    const sa = session(a);
    await sa.tap(TARGET.x, TARGET.y);
    const b = world({ people: [] });
    const sb = session(b);
    await sb.tap(TARGET.x, TARGET.y);
    assert.ok(past(sa) && sa.dist(TARGET) <= 10, 'arrives');
    assert.deepEqual(a.searches.filter(q => !q.avoid), [], 'no search that ignores people');
    assert.deepEqual(sa.res.trace, sb.res.trace, 'a bystander far away changes nothing about the walk');
    assert.equal(sa.res.toasts, 0);
});

for (const [name, opts, hostile] of [
    ['an unpushable person (pushable:false)', { pushable: false }, []],
    ['an immovable person (a guard the scenario puts in the gap)', { immovable: true }, []],
    ['a person who holds ground (_holdsGround)', { resist: true }, []],
    ['a hostile person', {}, ['kim']]
]) {
    test(`${name} in the doorway: the angled tap is not routed through them, and no one is passed`, async () => {
        const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, opts);
        if (opts.resist) npc._holdsGround = true;
        if (hostile.length) npc.resist = true;   // a hostile person does not step aside for the player's shove
        const w = world({ people: [npc], hostile });
        const s = session(w);
        await s.tap(TARGET.x, TARGET.y, null, 900);
        if (process.env.FP) log('FP', name, JSON.stringify(s.res.trace), Math.round(s.player.x), Math.round(s.player.y));
        assert.ok(!past(s), `the player got past ${name}`);
        // The grid has an immovable guard, so that walk ends at the nearest cell, maybe not against him: said all the same
        assert.equal(s.res.toasts, opts.immovable || pdw.personAgainst?.(s.player.body, w.people) ? 1 : 0, 'said once if he ended against the person or a guard the grid has holds the way');
    });
}

test('a hostile person who is pushable on paper: the walk is exactly the one 1ae6f524a2 made (no route through him)', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y);   // body shoves like any other
    const w = world({ people: [npc], hostile: ['kim'] });
    const s = session(w);
    await s.tap(TARGET.x, TARGET.y);
    // trace recorded by running this case on the old code (BL1_OLD_JS), every 6th frame
    const old = [[240,279],[230,268],[219,257],[209,246],[199,235],[189,224],[179,213],[168,202],[158,191],[153,180],[153,170],[153,160],[153,150],[153,141],[153,135],[153,127],[153,122],[139,116],[125,111],[111,105],[98,99],[84,94],[70,88],[65,86]];
    assert.deepEqual(s.res.trace.slice(0, old.length), old);
    assert.equal(s.res.toasts, 0);
});

test('a person who knocked-out lies in the gap holds nothing: routed through as a pushable (KO is not a guard)', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { pushable: false });
    const w = world({ people: [npc] });
    window.npcHostileSystem.isNPCKO = (id) => id === 'kim';
    const s = session(w);
    await s.tap(TARGET.x, TARGET.y);
    // the toy integrator still treats pushable:false as solid; what is asserted is the route decision
    assert.ok(w.searches.some(q => !q.avoid), 'a search without avoidance was made for a person on the floor');
});

test('goal beside a person keeps the old fallback: no search through people, same stand point', async () => {
    const npc = person('ned', 100, 60);
    const w = world({ people: [npc] });
    const s = session(w, { x: 160, y: 100 });
    await s.tap(108, 60);
    assert.deepEqual(w.searches.filter(q => !q.avoid), [], 'refused before searching: the goal is in the person\'s berth');
    assert.equal(s.res.toasts, 0);
});

test('a truly unreachable target: walks to the nearest reachable cell as before, no search through people, no word', async () => {
    const w = world({ people: [person('far', 40, 290)] });
    const s = session(w);
    const reach = w.pm.findNearestReachableWorldCell(s.player.x, s.player.y, 32, 32);
    await s.tap(32, 32);
    assert.ok(w.searches.filter(q => !q.avoid).length <= 1, 'at most the one search through people, which found nothing');
    assert.ok(s.dist(reach) <= 14, `ended at the nearest reachable cell (${Math.round(reach.x)},${Math.round(reach.y)}), not ${Math.round(s.player.x)},${Math.round(s.player.y)}`);
    assert.equal(s.res.toasts, 0);
});

test('a closed or locked door (grid-blocked) is not got through, with or without a person about', async () => {
    for (const people of [[], [person('far', 40, 290)], [person('kim', GAP_CENTRE.x, 230)]]) {
        const w = world({ people, door: 'closed' });
        const s = session(w);
        await s.tap(TARGET.x, TARGET.y);
        assert.ok(!past(s), 'the player never gets through a shut door');
    }
});

test('a tap on an object or person (a walk with avoidNpcs) goes through a pushable person too, and not through a guard', async () => {
    const kim = person('kim', GAP_CENTRE.x, GAP_CENTRE.y);
    const s1 = session(world({ people: [kim] }));
    await s1.tap(TARGET.x, TARGET.y, { avoidNpcs: true, arrival: 4 });
    assert.ok(past(s1) && s1.dist(TARGET) <= 10, 'a stand point beyond the door is reached');
    const guard = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { immovable: true });
    const s2 = session(world({ people: [guard] }));
    await s2.tap(TARGET.x, TARGET.y, { avoidNpcs: true });
    assert.ok(!past(s2), 'not past a guard');
});

// ---- the words ------------------------------------------------------------------------------------
test('toast: a person who will not give way on a route through them is named once, when the walk stops', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { resist: true });
    const w = world({ people: [npc] });
    const s = session(w, { x: 160, y: 215 });   // squarely in front of the gap: the direct line is not blocked by anything fixed
    await s.tap(TARGET.x, TARGET.y, null, 900);
    assert.ok(!past(s), 'he does not get past');
    assert.equal(s.res.toasts, 1, 'said once, not once per frame or per replan');
    await s.run(300);
    assert.equal(s.res.toasts, 1, 'and not again later');
});

test('toast: once per tap, not once per walk: a second tap into the same person says it again, once', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { pushable: false });
    const w = world({ people: [npc] });
    const s = session(w, { x: 160, y: 215 });
    await s.tap(160, 100, null, 900);
    if (process.env.DBG) log('DBG', s.res.frame, s.res.toasts, Math.round(s.player.x), Math.round(s.player.y), JSON.stringify(s.res.trace.slice(0, 40)), JSON.stringify(w.searches), playerMod.isMoving);
    assert.equal(s.res.toasts, 1, 'first tap');
    await s.tap(160, 100, null, 900);
    assert.equal(s.res.toasts, 2, 'second tap');
});

test('toast: never for a wall or a door: a stale grid sends him at a shut door; a person elsewhere in the room is not the reason', async () => {
    const w = world({ people: [person('far', 40, 290)], door: 'closed' });
    for (let cy = 16; cy <= 23; cy++) for (let cx = 18; cx <= 21; cx++) w.grid[cy][cx] = 0;   // the grid has not caught up with the door
    const s = session(w, { x: 160, y: 215 });
    await s.tap(160, 100, null, 900);
    assert.ok(s.player.y > WALL.bottom && s.player.y < WALL.bottom + 14, `stopped on the door (at ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.equal(s.res.toasts, 0);
});

test('toast: not for a person who is only near: stopped by a wall with someone a few steps off', async () => {
    const w = world({ people: [person('kim', 200, 215)] });
    const s = session(w, { x: 250, y: 215 });
    await s.tap(250, 100, null, 900);
    assert.equal(s.res.toasts, 0);
});

test('toast: hold-to-walk into a person who will not give way says nothing', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { pushable: false });
    const w = world({ people: [npc] });
    const s = session(w, { x: 160, y: 215 });
    const cam = w.game.cameras.main, ptr = w.game.input.activePointer;
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    playerMod.startHoldWalk();
    ptr.isDown = true; ptr.x = 160; ptr.y = 100;
    await new Promise(r => setTimeout(r, 300));   // the press passes its click window (250 ms)
    await s.run(400);
    ptr.isDown = false;
    assert.ok(cam.zoom === 1);
    assert.ok(!past(s), 'the person still holds the way');
    assert.equal(s.res.toasts, 0, 'held walk: no word');
});

test('the person is "against" only when a live, standing body is within a few px', async () => {
    const body = { left: 100, right: 118, top: 100, bottom: 110 };
    const near = person('a', 127, 105);   // 127-8 = 119: 1 px off
    const far = person('b', 140, 105);
    assert.equal(pdw.personAgainst(body, [near], () => false), true);
    assert.equal(pdw.personAgainst(body, [far], () => false), false);
    assert.equal(pdw.personAgainst(body, [near], () => true), false, 'knocked out: not someone in the way');
    near.visible = false;
    assert.equal(pdw.personAgainst(body, [near], () => false), false);
});

// ---- review R1 fixes (C4, C5, m1 to m5) -----------------------------------------------------------
/** A gate at the doorway as door-gates keeps it: groups of { cx, cy, open }, blocksPlayer, isInert. */
const gateAtDoorway = (bars) => ({ groups: new Map([['k', { cx: GAP_CENTRE.x, cy: GAP_CENTRE.y, open: true }]]), isInert: () => false, blocksPlayer: () => bars });

test('m1: an open gate that bars the player is not routed through, so its own message is the only one', async () => {
    const run = async (bars) => {
        const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y);
        const w = world({ people: [npc] });
        window.doorGates = gateAtDoorway(bars);
        const s = session(w);
        await s.tap(TARGET.x, TARGET.y);
        return { s, w };
    };
    const barred = await run(true);
    // the walk the old fallback made (test 7 records it: a person who is refused as a route)
    const old = [[240,279],[230,268],[219,257],[209,246],[199,235],[189,224],[179,213],[168,202],[158,191],[153,180],[153,170],[153,160],[153,150],[153,141],[153,135],[153,127],[153,122],[139,116],[125,111],[111,105],[98,99],[84,94],[70,88],[65,86]];
    assert.deepEqual(barred.s.res.trace.slice(0, old.length), old, 'refused: the old fallback walk, not a route into the gate strip');
    assert.ok(barred.w.searches.filter(q => !q.avoid).length <= 1, 'one search through people at most, and it was refused');
    assert.equal(barred.s.res.toasts, 0, 'no "someone\'s in the way" on top of the gate\'s own answer');
    const open = await run(false);
    assert.ok(past(open.s), 'a gate that lets him through changes nothing');
    // the rule itself: routeThroughPeople hands back null when the predicate says the crossed doorway bars him
    const w = world({ people: [person('kim', GAP_CENTRE.x, GAP_CENTRE.y)] });
    const answer = (barsDoorway) => new Promise(res => pdw.routeThroughPeople(w.pm, PLAYER_START, { x: 160, y: 100 }, w.people, () => false, (p) => res(p), barsDoorway));
    assert.equal(await answer(() => true), null);
    assert.ok((await answer(() => false))?.length > 0);
    assert.ok((await answer(null))?.length > 0);
});

test('m2: a pause in the walk (a dialog, KO, seating) is not a stall: the history starts again after it', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y);
    const w = world({ people: [npc] });
    const s = session(w);
    playerMod.movePlayerToPoint(TARGET.x, TARGET.y, { onPersonBlocks: s.toast });
    await s.run(600, () => s.player.y < 215);
    assert.ok(playerMod.isMoving && s.player.y < 215, 'on the route through people, not yet at the gap');
    clock += 3000;   // updatePlayerMovement did not run for three seconds
    await s.run(600, () => !playerMod.isMoving);
    await s.run(30);
    assert.ok(past(s), `the walk went on after the pause (stopped at ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.ok(s.dist(TARGET) <= 10, 'and arrived');
    assert.equal(s.res.toasts, 0);
});

test('m3: personAgainst counts only a person ahead of the walk', () => {
    const body = { left: 100, right: 118, top: 100, bottom: 110 };
    const beside = person('a', 127, 105);   // touching on the right
    const ahead = person('b', 109, 95);     // touching above
    const behind = person('c', 109, 115);   // touching below
    const A = (sprite, heading) => pdw.personAgainst(body, [sprite], () => false, 3, heading);
    const north = { x: 0, y: -1 }, east = { x: 1, y: 0 }, northEast = { x: 1, y: -1 };
    assert.equal(A(beside, north), false, 'walking north past someone seated beside');
    assert.equal(A(behind, north), false, 'someone behind');
    assert.equal(A(ahead, north), true, 'someone straight ahead');
    assert.equal(A(beside, east), true);
    assert.equal(A(ahead, northEast), true, 'a diagonal walk: ahead on the y axis');
    assert.equal(A(beside, northEast), true, 'a diagonal walk: ahead on the x axis');
    assert.equal(A(behind, northEast), false);
    assert.equal(A(beside, { x: -1, y: -1 }), false, 'a diagonal walk away from them');
});

test('m3: a walk stopped by a person straight ahead (the walk\'s own heading) still says it; a colleague beside him is not counted', async () => {
    const guard = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { pushable: false });
    const colleague = person('ned', 178, 170);   // beside the stop point (he ends against Kim at y 170), a pixel off
    const w = world({ people: [guard, colleague] });
    const s = session(w, { x: 160, y: 215 });
    await s.tap(160, 100, null, 900);
    assert.equal(s.res.toasts, 1, 'straight ahead: said once');
    // the colleague alone: against him, beside him, so not the reason a walk north stopped
    const walkNorth = { x: 0, y: -1 };
    assert.ok(pdw.personAgainst(s.player.body, [colleague]), 'he is against the colleague');
    assert.ok(!pdw.personAgainst(s.player.body, [colleague], () => false, 3, walkNorth), 'but not ahead');
    assert.ok(pdw.personAgainst(s.player.body, [guard], () => false, 3, walkNorth), 'the person in the gap is');
});

test('m4: a fixed person beside the doorway, clear of the route, does not refuse it; one in the gap still does', async () => {
    const kim = person('kim', GAP_CENTRE.x, GAP_CENTRE.y);
    const ned = person('ned', 136, 205, { pushable: false });   // by the door, not on the way
    const w = world({ people: [kim, ned] });
    const s = session(w);
    await s.tap(TARGET.x, TARGET.y);
    assert.ok(past(s) && s.dist(TARGET) <= 10, `routed through Kim past Ned (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    const w2 = world({ people: [person('guard', GAP_CENTRE.x, GAP_CENTRE.y, { pushable: false })] });
    const answer = new Promise(res => pdw.routeThroughPeople(w2.pm, PLAYER_START, { x: 160, y: 100 }, w2.people, (sp) => sp.body.pushable === false, (p, people) => res({ p, people })));
    const { p, people } = await answer;
    assert.equal(p, null, 'the guard in the gap refuses');
    assert.equal(people.length, 1, 'the returned list is still the berth');
});

test('m5: the stall line is a sixth of walking speed: a push at a fifth of it is still working', () => {
    assert.equal(pdw.THROUGH_PEOPLE_STALL_SHARE, 1 / 6);
    const speed = 150, st = { hist: [] };
    const opts = { windowMs: pdw.THROUGH_PEOPLE_STALL_MS, speed, share: pdw.THROUGH_PEOPLE_STALL_SHARE };
    const verdicts = (share, st) => { const out = []; for (let t = 0; t <= 1200; t += 50) out.push(pdw.directWalkStall(st, { blocked: false, dist: 500 - speed * share * t / 1000, now: t }, opts)); return out; };
    assert.ok(!verdicts(1 / 5, { hist: [] }).includes('replan'));
    assert.ok(verdicts(1 / 10, { hist: [] }).includes('replan'), 'a tenth of walking speed is a stall');
});

// ---- wiring in game.js: one message, the caller's words, the engine adds no toast of its own ------
test('game.js passes the one message on the floor tap and the doorway tap; player.js has no alert of its own', async () => {
    const game = readFileSync(join(realJs, 'core/game.js'), 'utf8');
    const player = readFileSync(join(realJs, 'core/player.js'), 'utf8');
    assert.equal((game.match(/function sayPersonInWay\(\) \{\s*window\.gameAlert\?\.\("Someone's in the way\.", 'info', '', 2500, \{ low: true \}\);/g) || []).length, 1, 'one definition, the existing call and wording');
    assert.equal((game.match(/onPersonBlocks: sayPersonInWay/g) || []).length, 6, 'the floor tap, the floor tap with the revolver drawn, the tap inside a doorway, the back-wall tap, a swivel prop and an open gate');
    // Live proof step 4: a tap on a chair, or on an object of another room, stopped against him in silence.
    // An object of this room keeps pendingTapUse's own message, so it must not get a second one.
    // A seat within reach says nothing: the player sits.
    assert.match(game, /if \(isSeat\) opts\.onPersonBlocks = \(\) => \{ if \(!isObjectInInteractionRange\(obj\)\) \{ window\.seating\.cancelPendingSit\?\.\(\); sayPersonInWay\(\); \} \};\s*else if \(openWay\) [^\n]*\s*else if \(!ownRoom\) opts\.onPersonBlocks = sayPersonInWay;/);
    assert.doesNotMatch(player, /gameAlert|Someone's in the way/);
    log('ok');
});

// ---- waiting for the person to move (walk-stops-short) ---------------------------------------------
/** Tap north past a person who will not give way, and run until the walk has stopped pushing them. */
async function stalled(people = [person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { resist: true })]) {
    const w = world({ people });
    const s = session(w, { x: 160, y: 215 });
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    await s.run(400, () => window.isWalkWaiting());
    assert.ok(window.isWalkWaiting(), 'the stall started a wait');
    return { w, s, npc: people[0] };
}
const still = (s) => s.player.body.velocity.x === 0 && s.player.body.velocity.y === 0;
/** Keeps the next search's answer back, to deliver it by hand. */
function holdSearches(pm) {
    const held = [];
    pm.findWorldPath = (sx, sy, ex, ey, cb) => held.push(cb);
    return held;
}

test('wait: a person who moves out after about 1.5 s lets the walk go on and arrive', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { resist: true });
    const w = world({ people: [npc] });
    const s = session(w, { x: 160, y: 215 });
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    await s.run(150);   // 2.5 s: they are pushed into for 1 s, then stand there for another 1.5 s
    assert.ok(!past(s));
    npc.x = 40; npc.y = 290;
    await s.run(600, () => !playerMod.isMoving);
    await s.run(30);
    assert.ok(s.dist({ x: 160, y: 100 }) <= 10, `arrived (ended at ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.equal(s.res.toasts, 0);
});

test('wait: a person who never moves: standing still, still a walk, then the message once', async () => {
    const { s } = await stalled();
    let frames = 0;
    for (; frames < 400 && window.isWalkWaiting(); frames++) {
        assert.ok(still(s), 'no velocity during the wait');
        assert.equal(s.res.toasts, 0, 'nothing said yet');
        assert.ok(playerMod.isMoving && window.isPlayerWalking(), 'still a walk');
        await s.step();
    }
    assert.ok(Math.abs(frames - pdw.THROUGH_PEOPLE_WAIT_MS * 60 / 1000) <= 3, `waited ${frames} frames`);
    await s.run(300);
    assert.equal(s.res.toasts, 1);
    assert.ok(!playerMod.isMoving && !window.isPlayerWalking() && still(s));
});

test('wait: time with no updates (a pause) does not use it up', async () => {
    const { w, s } = await stalled();
    clock += 60000;
    await s.run(30);
    assert.ok(window.isWalkWaiting());
    assert.equal(s.res.toasts, 0);
});

test('wait: a new tap goes to the new spot, with no message', async () => {
    const { s } = await stalled();
    await s.tap(250, 290);
    assert.ok(s.dist({ x: 250, y: 290 }) <= 10);
    assert.ok(!window.isWalkWaiting());
    await s.run(300);
    assert.equal(s.res.toasts, 0);
});

test('wait: a key press cancels it', async () => {
    const keys = {};
    const real = document.addEventListener;
    document.addEventListener = (type, fn) => { keys[type] = fn; };
    let ctx;
    try { ctx = await stalled(); } finally { document.addEventListener = real; }
    const { s } = ctx;
    const press = (type) => keys[type]({ key: 'ArrowDown', preventDefault() {}, target: null });
    press('keydown');
    await s.run(10);
    press('keyup');
    assert.ok(!window.isWalkWaiting() && !playerMod.isMoving);
    await s.run(300);
    assert.ok(still(s));
    assert.equal(s.res.toasts, 0);
});

for (const [name, cancel] of [
    ['stopClickToMove (the pick menu)', () => playerMod.stopClickToMove()],
    ['cancelClickToMove (a chat, a block, a seat, a door)', () => window.cancelClickToMove()],
    ['a KO', () => { window.playerHealth = { isKO: () => true }; }],
    ['a cutscene (disableMovement)', (s) => { s.player.disableMovement = true; }]
]) {
    test(`wait: ${name} ends it with no wait left behind`, async () => {
        const { s } = await stalled();
        cancel(s);
        await s.run(2);
        window.playerHealth = undefined; s.player.disableMovement = false;
        assert.ok(!window.isWalkWaiting() && !playerMod.isMoving);
        await s.run(300);
        assert.equal(s.res.toasts, 0);
    });
}

for (const [name, end] of [['cancelled', (ctx) => playerMod.stopClickToMove()], ['timed out', (ctx) => ctx.s.run(200)]]) {
    test(`wait: a search answered after the wait was ${name} is ignored`, async () => {
        const ctx = await stalled();
        const held = holdSearches(ctx.w.pm);
        await ctx.s.run(30);
        assert.equal(held.length, 1, 'one search in flight at a time');
        await end(ctx);
        held[0]([{ x: 160, y: 100 }]);
        await ctx.s.run(60);
        assert.equal(held.length, 1, 'no replan');
        assert.ok(!playerMod.isMoving && still(ctx.s));
    });
}

test('wait: a pending tap use is not called blocked while the walk waits', async () => {
    const { createPendingTapUse } = await import(modUrl('systems/tap-pick.js'));
    const { s } = await stalled();
    let blocked = 0, now = 0;
    const pend = createPendingTapUse({ inReach: () => false, isMoving: () => playerMod.isMoving, use() {},
        alive: () => true, busy: () => false, feet: () => ({ x: s.player.x, y: s.player.y }), onBlocked: () => blocked++ });
    pend.arm({}, now);
    for (let i = 0; i < 20; i++) pend.update(now += 100);
    assert.equal(blocked, 0);
    assert.ok(pend.get(), 'the use is still armed for the arrival');
});

// ---- review R1 ------------------------------------------------------------------------------------
for (const key of ['e', 'f']) {
test(`wait: ${key.toUpperCase()} ends it, and the player does not walk off when the person later leaves`, async () => {
    const keys = {};
    const real = document.addEventListener;
    document.addEventListener = (type, fn) => { keys[type] = fn; };
    let ctx;
    try { ctx = await stalled(); } finally { document.addEventListener = real; }
    const { s, npc } = ctx;
    window.playerCombat = { attack() {} };
    keys.keydown({ key, preventDefault() {}, target: null });
    assert.ok(!window.isWalkWaiting() && !playerMod.isMoving);
    npc.x = 40; npc.y = 290;
    const at = { x: s.player.x, y: s.player.y };
    await s.run(300);
    assert.equal(s.dist(at), 0, 'stayed put');
});
}

test('wait: a person stepping back as the way opens: no straight walk at the goal; waits again, then says so', async () => {
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { resist: true });
    const { w, s } = await stalled([npc]);
    const real = w.pm.findWorldPath;
    let opened = false, openedAt = 0, nextAskAt = 0;
    w.pm.findWorldPath = (sx, sy, ex, ey, cb, avoid) => {
        if (opened && !nextAskAt) nextAskAt = performance.now();
        return real(sx, sy, ex, ey, (p) => {
        cb(p);
        if (p?.length && !opened) { opened = true; openedAt = performance.now(); npc.x = GAP_CENTRE.x; npc.y = GAP_CENTRE.y; }
    }, avoid);
    };
    npc.x = 40; npc.y = 290;
    await s.run(900, () => !playerMod.isMoving);
    await s.run(30);
    assert.ok(opened, 'the way did open for a moment');
    assert.ok(!past(s) && !playerMod.isMoving);
    assert.equal(s.res.toasts, 1);
    assert.ok(!nextAskAt || nextAskAt - openedAt >= 250, 'the found path is walked, not searched for again');
});

test('wait: frames over the gap cap still add up (under 4 fps the wait still ends)', async () => {
    const { s } = await stalled();
    let frames = 0;
    for (; frames < 40 && window.isWalkWaiting(); frames++) { clock += 500; await s.step(); }
    assert.ok(!window.isWalkWaiting(), 'ended');
    assert.equal(s.res.toasts, 1);
});

/** The bridge's real waitForMovementEnd, its frames being ours. */
async function bridgeWait() {
    const dir = mkdtempSync(join(tmpdir(), 'walk-wait-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    writeFileSync(join(dir, 'input.js'), 'export async function sleepFrames(n = 1) { for (let i = 0; i < n; i++) await globalThis.__frame(); }');
    writeFileSync(join(dir, 'wait.js'), readFileSync(join(js, 'systems/test-bridge/wait.js'), 'utf8'));
    return (await import(pathToFileURL(join(dir, 'wait.js')).href)).waitForMovementEnd;
}

for (const leaves of [true, false]) {
    test(`bridge: waitForMovementEnd sits out the push and the wait (the person ${leaves ? 'leaves' : 'stays'})`, async () => {
        const waitForMovementEnd = await bridgeWait();
        const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { resist: true });
        const s = session(world({ people: [npc] }), { x: 160, y: 215 });
        let frames = 0;
        globalThis.__frame = async () => { if (leaves && ++frames === 150) { npc.x = 40; npc.y = 290; } await s.step(); };
        playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
        const r = await waitForMovementEnd();
        assert.equal(r.ok, true, JSON.stringify(r));
        assert.ok(!playerMod.isMoving, 'the walk is really over');
        assert.equal(past(s), leaves);
    });
}

test('bridge: a player pushing at a wall is still reported stuck', async () => {
    const waitForMovementEnd = await bridgeWait();
    window.isWalkWaiting = () => false;
    window.player = { x: 10, y: 10, isMoving: true, body: { velocity: { x: -150, y: 0 }, blocked: { left: true } } };
    globalThis.__frame = async () => { clock += 1000 / 60; };
    const r = await waitForMovementEnd();
    assert.equal(r.reason, 'stuck');
    assert.ok(r.elapsedMs < 2000);
});

test('wait: an object tap behind a person is used on arrival after the resume', async () => {
    const { createPendingTapUse } = await import(modUrl('systems/tap-pick.js'));
    const npc = person('kim', GAP_CENTRE.x, GAP_CENTRE.y, { resist: true });
    const s = session(world({ people: [npc] }), { x: 160, y: 215 });
    const stand = { x: 160, y: 100 };
    let used = 0, blocked = 0;
    const pend = createPendingTapUse({ inReach: () => s.dist(stand) <= 10, isMoving: () => playerMod.isMoving, use: () => used++,
        alive: () => true, busy: () => false, feet: () => ({ x: s.player.x, y: s.player.y }), onBlocked: () => blocked++ });
    playerMod.movePlayerToPoint(stand.x, stand.y, { avoidNpcs: true });
    pend.arm({}, clock);
    for (let i = 0; i < 900 && !used; i++) {
        if (i === 150) { npc.x = 40; npc.y = 290; }
        await s.step();
        pend.update(clock);
    }
    assert.equal(blocked, 0);
    assert.equal(used, 1);
});

// ---- delta review: an action drops the tap's pending use, so it can start no walk -------------------
const ACTIONS = {
    'Space': (act) => act.key(' '),
    'F': (act) => act.key('f'),
    'the punch button': (act) => {
        const src = readFileSync(join(js, 'ui/hud.js'), 'utf8');
        const body = src.match(/const punch = \(e\) => \{([\s\S]*?)\n {4}\};/)[1];
        new Function('window', 'e', 'noteFightButtonUse', body)(window, { preventDefault() {} }, () => {});
    },
    'block (Q or its button)': (act) => act.block()
};
/** A walk in the given state with a real pending use armed, and the keys and combat that act on it. */
async function armed(state) {
    const { createPendingTapUse } = await import(modUrl('systems/tap-pick.js'));
    const { PlayerCombat } = await import(modUrl('systems/player-combat.js'));
    const keys = {};
    const real = document.addEventListener;
    document.addEventListener = (type, fn) => { keys[type] = fn; };
    let ctx;
    try { ctx = await stalled(); } finally { document.addEventListener = real; }
    const { s, npc } = ctx;
    const did = { uses: 0, retries: 0, attacks: 0, jumps: 0 };
    let there = false;
    const pend = createPendingTapUse({ inReach: () => there, isMoving: () => playerMod.isMoving, use: () => did.uses++,
        onStoppedShort: () => did.retries++ });
    if (state !== 'waiting') playerMod.stopClickToMove();
    if (state === 'walking') { npc.x = 40; npc.y = 290; playerMod.movePlayerToPoint(160, 100); await s.run(5); }
    pend.arm({ name: 'obj', interactable: true }, 0);
    window.__clearPendingTapUse = () => pend.clear();
    const combat = Object.assign(Object.create(PlayerCombat.prototype), { scene: {}, fightingPaused: () => false,
        isStunned: () => false, settleStrain() {}, dropQueuedPress() {}, faceNearestHostile() {},
        showGuardPose() {}, registerPress() {} });
    window.playerCombat = { attack: () => did.attacks++, startBlock: () => combat.startBlock() };
    window.createPlayerJump = () => did.jumps++;
    const act = { key: (key) => keys.keydown({ key, preventDefault() {}, target: null }), block: () => combat.startBlock() };
    /** Run the pending use on for 2 s, the target coming into reach if asked. */
    const settle = (arrives) => { there = arrives; let now = 0; for (let i = 0; i < 20; i++) pend.update(now += 100); };
    const done = () => { delete window.__clearPendingTapUse; delete window.createPlayerJump; };
    return { s, npc, pend, did, act, settle, done };
}
const thrown = (name) => name === 'F' || name === 'the punch button' ? 1 : 0;

for (const [name, press] of Object.entries(ACTIONS)) {
    const block = name.startsWith('block');
    test(`action: ${name} during a wait ends it and drops the armed use`, async () => {
        const { s, npc, pend, did, act, settle, done } = await armed('waiting');
        press(act);
        assert.equal(pend.get(), null);
        assert.ok(!window.isWalkWaiting() && !playerMod.isMoving);
        assert.equal(did.attacks, thrown(name), 'the punch is still thrown');
        npc.x = 40; npc.y = 290;
        const at = { x: s.player.x, y: s.player.y };
        settle(false);
        await s.run(300);
        assert.equal(did.retries, 0);
        assert.equal(s.dist(at), 0, 'stayed put');
        done();
    });
    if (block) {
        for (const state of ['walking', 'stopped']) {
            test(`action: ${name} ${state} drops the armed use`, async () => {
                const { pend, did, act, settle, done } = await armed(state);
                press(act);
                settle(false);
                assert.equal(pend.get(), null);
                assert.ok(!playerMod.isMoving);
                assert.equal(did.retries, 0);
                done();
            });
        }
        continue;
    }
    test(`action: ${name} in an ordinary walk leaves it going, and the target is used on arrival`, async () => {
        const { s, pend, did, act, settle, done } = await armed('walking');
        press(act);
        assert.ok(pend.get() && playerMod.isMoving);
        assert.equal(did.attacks, thrown(name));
        await s.run(600, () => !playerMod.isMoving);
        assert.ok(!playerMod.isMoving && past(s), 'the walk went on and arrived');
        settle(true);
        assert.equal(did.uses, 1);
        done();
    });
    // As on main: the retry after a walk that stopped short still runs
    test(`action: ${name} after a stopped walk leaves the retry pending`, async () => {
        const { pend, did, act, settle, done } = await armed('stopped');
        press(act);
        assert.ok(pend.get());
        settle(false);
        assert.equal(did.retries, 1);
        done();
    });
}

test('action: E in an ordinary walk drops the armed use, as before', async () => {
    const { pend, act, done } = await armed('walking');
    act.key('e');
    assert.equal(pend.get(), null);
    assert.ok(playerMod.isMoving);
    done();
});

for (const [key, did1] of [['f', 'attacks'], [' ', 'jumps']]) {
    test(`action: ${key === ' ' ? 'Space' : 'F'} with nothing armed acts once and leaves the walk alone`, async () => {
        const { pend, did, act, done } = await armed('walking');
        pend.clear();
        act.key(key);
        assert.equal(did[did1], 1);
        assert.ok(playerMod.isMoving && !pend.get());
        done();
    });
}

// ---- R3 m1: a HUD press that opens no minigame ------------------------------------------------------
/** The HUD's real listeners, and a press on a tray item (or off the HUD). */
async function hudPress() {
    const { startHudPointerFocus } = await import(modUrl('ui/hud-pointer-focus.js'));
    const on = {};
    startHudPointerFocus({ addEventListener: (type, fn, capture) => { on[type] = { fn, capture }; } });
    assert.equal(on.pointerdown.capture, true);
    return (inHud = true) => {
        let touched = 0;
        const touch = () => touched++;
        on.pointerdown.fn({ button: 0, preventDefault: touch, stopPropagation: touch, stopImmediatePropagation: touch,
            target: { closest: (sel) => inHud && sel.includes('#inventory-container') ? {} : null } });
        assert.equal(touched, 0, 'the tap is left alone');
    };
}

test('hud: an inventory tap during a wait ends it and drops the armed use', async () => {
    const press = await hudPress();
    const { s, npc, pend, did, settle, done } = await armed('waiting');
    press(false);
    assert.ok(window.isWalkWaiting() && pend.get(), 'a press off the HUD is not this listener\'s business');
    press();
    assert.equal(pend.get(), null);
    assert.ok(!window.isWalkWaiting() && !playerMod.isMoving);
    npc.x = 40; npc.y = 290;
    const at = { x: s.player.x, y: s.player.y };
    settle(false);
    await s.run(300);
    assert.equal(did.retries, 0);
    assert.equal(s.dist(at), 0, 'stayed put');
    done();
});

test('hud: an inventory tap in an ordinary walk leaves the walk and its use as on main', async () => {
    const press = await hudPress();
    const { s, pend, did, settle, done } = await armed('walking');
    press();
    assert.ok(pend.get() && playerMod.isMoving);
    await s.run(600, () => !playerMod.isMoving);
    assert.ok(past(s));
    settle(true);
    assert.equal(did.uses, 1);
    done();
});

// ---- the same block again: the retry's path leads straight back into them ---------------------------
/** As live: they become immovable after the route was planned, so the retry's search skips them. */
test('wait: a person who turns immovable after planning is not pushed at for ever: one message, in time', async () => {
    const { s, npc } = await stalled();
    npc.body.immovable = true;
    const from = performance.now();
    await s.run(900, () => !playerMod.isMoving);
    const took = performance.now() - from;
    assert.ok(!playerMod.isMoving && still(s), 'the walk ended');
    assert.equal(s.res.toasts, 1);
    assert.ok(took <= pdw.THROUGH_PEOPLE_WAIT_MS + pdw.THROUGH_PEOPLE_STALL_MS, `took ${Math.round(took)} ms`);
    await s.run(300);
    assert.equal(s.res.toasts, 1);
});

test('wait: that person moving aside after a second push: the walk arrives, no message', async () => {
    const { s, npc } = await stalled();
    npc.body.immovable = true;
    await s.run(100, () => !window.isWalkWaiting());   // the retry sets off into them
    await s.run(100, () => window.isWalkWaiting());    // and stalls again
    assert.ok(window.isWalkWaiting());
    npc.x = 40; npc.y = 290;
    await s.run(600, () => !playerMod.isMoving);
    assert.ok(s.dist({ x: 160, y: 100 }) <= 10, `arrived (ended at ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.equal(s.res.toasts, 0);
});

test('wait: a second block further on gets its own full wait', async () => {
    const { w, s, npc } = await stalled();
    const first = { x: s.player.x, y: s.player.y };
    await s.run(100);                                  // most of the first wait used
    npc.x = 40; npc.y = 290;
    await s.run(600, () => s.player.y < first.y - pdw.PEOPLE_SAME_BLOCK_PX - 4);
    assert.ok(s.dist(first) > pdw.PEOPLE_SAME_BLOCK_PX && playerMod.isMoving, 'real progress, still walking');
    npc.x = s.player.x; npc.y = s.player.y - 14;
    w.pm.findWorldPath = (sx, sy, ex, ey, cb) => cb(null);
    await s.run(200, () => window.isWalkWaiting());
    assert.ok(window.isWalkWaiting(), 'the second stall');
    let frames = 0;
    for (; frames < 400 && window.isWalkWaiting(); frames++) await s.step();
    assert.ok(Math.abs(frames - pdw.THROUGH_PEOPLE_WAIT_MS * 60 / 1000) <= 3, `waited ${frames} frames`);
    assert.equal(s.res.toasts, 1);
});

// ---- walk-blocked: a route into someone who cannot move (the grid does not have them) ---------------
// Live (test_room_preload): an NPC made immovable after the world grid was built stands in the only gap.
// The player's search leaves immovable bodies to the grid, so the route ran into him, and a route is
// never stopped by a contact: the feet walked on the spot until the next tap, with no word.
const fixedInGap = (opts = { immovable: true }) => person('kim', GAP_CENTRE.x, GAP_CENTRE.y, opts);
for (const [name, start, tgt] of [['straight', { x: 160, y: 215 }, { x: 160, y: 100 }], ['angled', PLAYER_START, TARGET]]) {
    test(`walk-blocked: ${name} tap into an immovable person the grid does not have: the walk ends, said once`, async () => {
        const w = world({ people: [fixedInGap()], gridPeople: false });
        const s = session(w, start);
        await s.tap(tgt.x, tgt.y, null, 900);
        assert.ok(!playerMod.isMoving && still(s), `the walk ended (frame ${s.res.frame}, at ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
        assert.ok(s.res.frame < 240, `within about 4 s, not at the frame cap (${s.res.frame})`);
        assert.ok(!past(s), 'not past him');
        assert.equal(s.res.toasts, 1, 'said once');
        await s.run(300);
        assert.equal(s.res.toasts, 1, 'and not again');
        await s.tap(tgt.x, tgt.y, null, 900);
        assert.equal(s.res.toasts, 2, 'a second tap says it once more');
    });
}

// The common real case: he was immovable when the grid was built, so there is no route at all and the walk
// ends at the nearest cell it can reach, an ordinary arrival that said nothing.
for (const [name, start, tgt] of [['straight', { x: 160, y: 215 }, { x: 160, y: 100 }], ['angled', PLAYER_START, TARGET]]) {
    test(`walk-blocked: ${name} tap past a guard the grid has: said once as the walk ends, once per tap`, async () => {
        const w = world({ people: [fixedInGap()] });
        const s = session(w, start);
        await s.tap(tgt.x, tgt.y);
        assert.ok(!playerMod.isMoving && !past(s), 'stopped, not past him');
        assert.equal(s.res.toasts, 1);
        await s.run(120);
        assert.equal(s.res.toasts, 1, 'not again');
        await s.tap(tgt.x, tgt.y);
        assert.equal(s.res.toasts, 2, 'a second tap says it once more');
    });
}
test('walk-blocked: a guard the grid has is not blamed for a shut door, a walled-off spot, or when he is the enemy', async () => {
    const shut = session(world({ people: [person('kim', GAP_CENTRE.x, 210, { immovable: true })], door: 'closed' }));
    await shut.tap(TARGET.x, TARGET.y);
    assert.equal(shut.res.toasts, 0, 'the door is the reason');
    const pocket = session(world({ people: [fixedInGap()] }), { x: 250, y: 60 });
    await pocket.tap(32, 32);
    assert.equal(pocket.res.toasts, 0, 'the wall is the reason');
    const foe = session(world({ people: [fixedInGap()], hostile: ['kim'] }));
    await foe.tap(TARGET.x, TARGET.y);
    assert.equal(foe.res.toasts, 0, 'the fight rules');
});
test('walk-blocked: a guard the grid has who steps aside during the walk is not blamed as it ends', async () => {
    const npc = fixedInGap();
    const s = session(world({ people: [npc] }));
    playerMod.movePlayerToPoint(TARGET.x, TARGET.y, { onPersonBlocks: s.toast });
    let moved = false;
    await s.run(600, () => {
        if (s.res.frame === 5) { moved = playerMod.isMoving; npc.x = 40; npc.y = 290; }
        return !playerMod.isMoving && s.res.frame > 6;
    });
    await s.run(30);
    assert.ok(moved && !playerMod.isMoving, 'he moved during the walk, and the walk ended');
    assert.equal(s.res.toasts, 0);
});
test('walk-blocked: someone who will not move is not blamed for a goal that can be reached past him', () => {
    const w = world({ people: [person('kim', 60, 250, { immovable: true })] });
    session(w);
    assert.equal(window.pathfindingManager.peopleHoldTheWay(PLAYER_START.x, PLAYER_START.y, TARGET.x, TARGET.y, w.people), false);
    const held = world({ people: [fixedInGap()] });
    session(held);
    assert.equal(window.pathfindingManager.peopleHoldTheWay(PLAYER_START.x, PLAYER_START.y, TARGET.x, TARGET.y, held.people), true);
});
test('walk-blocked: the person walked to is not the one in the way, and the caller is told a guard holds it', async () => {
    const guard = fixedInGap();
    const s = session(world({ people: [guard] }));
    const heard = [];
    const go = async (toward) => {
        playerMod.movePlayerToPoint(TARGET.x, TARGET.y, { toward, onPersonBlocks: (held) => heard.push(held) });
        const from = s.res.frame;
        await s.run(600, () => !playerMod.isMoving && s.res.frame > from + 2);
        await s.run(5);
    };
    await go(guard);
    assert.deepEqual(heard, []);
    await go(null);
    assert.deepEqual(heard, [true]);
});
test('walk-blocked: a guard the grid has, with a second doorway: arrives, nothing said', async () => {
    const s = session(world({ people: [fixedInGap()], secondGap: true }), { x: 160, y: 215 });
    await s.tap(160, 100, null, 900);
    assert.ok(past(s) && s.dist({ x: 160, y: 100 }) <= 14);
    assert.equal(s.res.toasts, 0);
});

test('walk-blocked: a way round him (a second doorway) still wins: arrives, nothing said', async () => {
    const w = world({ people: [fixedInGap()], gridPeople: false, secondGap: true });
    const s = session(w, { x: 160, y: 215 });
    await s.tap(160, 100, null, 1200);
    assert.ok(past(s) && s.dist({ x: 160, y: 100 }) <= 10, `arrived by the other door (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.ok(s.player.x > 0 && w.people[0].x === GAP_CENTRE.x, 'he stayed put');
    assert.equal(s.res.toasts, 0);
});

test('walk-blocked: someone who steps aside within the second lets the walk go on, nothing said', async () => {
    const npc = fixedInGap();
    const w = world({ people: [npc], gridPeople: false });
    const s = session(w, { x: 160, y: 215 });
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    // pressed against him from about frame 20; he steps aside at frame 45, inside the 1 s stall window
    let pressed = false;
    await s.run(600, () => {
        if (s.res.frame === 45) { pressed = s.player.y <= 172 && playerMod.isMoving; npc.x = 40; npc.y = 290; }
        return !playerMod.isMoving && s.res.frame > 2;
    });
    await s.run(30);
    assert.ok(pressed, 'the walk was still going, pressed against him, when he stepped aside');
    assert.ok(s.dist({ x: 160, y: 100 }) <= 10, `arrived (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.equal(s.res.toasts, 0);
});

test('walk-blocked: a tap on something beyond him (no words of its own) ends the walk; the tap use says it once', async () => {
    const { createPendingTapUse } = await import(modUrl('systems/tap-pick.js'));
    const w = world({ people: [fixedInGap()], gridPeople: false });
    const s = session(w, { x: 160, y: 215 });
    const stand = { x: 160, y: 100 };
    let said = 0, now = 0;
    const pend = createPendingTapUse({ inReach: () => s.dist(stand) <= 10, isMoving: () => playerMod.isMoving, use() {},
        alive: () => true, busy: () => false, feet: () => ({ x: s.player.x, y: s.player.y }),
        onBlocked: () => said++, onStoppedShort: () => said++ });
    playerMod.movePlayerToPoint(stand.x, stand.y, { avoidNpcs: true });
    pend.arm({}, now);
    for (let i = 0; i < 600; i++) { await s.step(); pend.update(now += 1000 / 60); }
    assert.ok(!playerMod.isMoving && still(s), 'not walking on the spot');
    assert.equal(said, 1, 'one message from the tap use');
});

test('walk-blocked: hold-to-walk into him says nothing', async () => {
    const w = world({ people: [fixedInGap()], gridPeople: false });
    const s = session(w, { x: 160, y: 215 });
    const ptr = w.game.input.activePointer;
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    playerMod.startHoldWalk();
    ptr.isDown = true; ptr.x = 160; ptr.y = 100;
    await new Promise(r => setTimeout(r, 300));
    await s.run(300);
    ptr.isDown = false;
    playerMod.stopHoldWalk();
    assert.equal(s.res.toasts, 0);
});

test('walk-blocked: a hostile in the way is left to the fight rules (no search round him, no word from the watch)', async () => {
    const w = world({ people: [fixedInGap()], gridPeople: false, hostile: ['kim'] });
    const s = session(w, { x: 160, y: 215 });
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    await s.run(300);
    assert.equal(s.res.toasts, 0);
    assert.equal(w.searches.length, 1, 'only the tap\'s own search');
    window.cancelClickToMove();
});

test('walk-blocked: the way round is blocked by a second fixed person: one search round, then it ends, said once', async () => {
    const other = person('ann', (GAP2.left + GAP2.right) / 2, 290, { immovable: true });
    const w = world({ people: [fixedInGap(), other], gridPeople: false, secondGap: true });
    const s = session(w, { x: 160, y: 215 });
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    // She steps into the second doorway once the walk has turned towards it
    await s.run(1200, () => {
        if (s.player.x > 200) { other.x = (GAP2.left + GAP2.right) / 2; other.y = GAP_CENTRE.y; }
        return !playerMod.isMoving && s.res.frame > 2;
    });
    assert.equal(other.y, GAP_CENTRE.y, 'the walk did turn to the second doorway');
    assert.ok(!playerMod.isMoving && !past(s), `ended this side (frame ${s.res.frame})`);
    assert.ok(s.res.frame < 600, 'not at the frame cap');
    assert.equal(s.res.toasts, 1);
});

test('walk-blocked: a cancel or a new tap while the way round is searched for makes the answer stale', async () => {
    for (const next of ['cancel', 'tap']) {
        const w = world({ people: [fixedInGap()], gridPeople: false });
        const s = session(w, { x: 160, y: 215 });
        playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
        const first = w.searches.length;
        let done = false;
        const ask = window.pathfindingManager.findWorldPath;
        window.pathfindingManager.findWorldPath = function (...a) {
            const r = ask.apply(this, a);
            if (a[6]?.avoidDynamic && !done) {
                done = true;
                if (next === 'cancel') window.cancelClickToMove();
                else playerMod.movePlayerToPoint(160, 250, { onPersonBlocks: s.toast });
            }
            return r;
        };
        await s.run(400);
        window.pathfindingManager.findWorldPath = ask;
        assert.ok(done && w.searches.length > first, `${next}: the search was made`);
        assert.ok(!playerMod.isMoving, `${next}: standing at the end`);
        if (next === 'tap') assert.ok(s.dist({ x: 160, y: 250 }) <= 10, 'the new tap arrives');
        assert.equal(s.res.toasts, 0, `${next}: nothing said`);
    }
});

test('walk-blocked: someone who turns hostile while the way round is searched for is not blamed', async () => {
    const hostile = [];
    const w = world({ people: [fixedInGap()], gridPeople: false, hostile });
    const s = session(w, { x: 160, y: 215 });
    playerMod.movePlayerToPoint(160, 100, { onPersonBlocks: s.toast });
    const ask = window.pathfindingManager.findWorldPath;
    window.pathfindingManager.findWorldPath = function (...a) {
        if (a[6]?.avoidDynamic && !hostile.length) hostile.push('kim');
        return ask.apply(this, a);
    };
    await s.run(300);
    window.pathfindingManager.findWorldPath = ask;
    assert.deepEqual(hostile, ['kim'], 'the search was made');
    assert.equal(s.res.toasts, 0);
    window.cancelClickToMove();
});

test('walk-blocked: with no way at full clearance, a second search goes by the bodies\' own reach', async () => {
    const w = world({ people: [fixedInGap()], gridPeople: false, secondGap: true });
    const s = session(w, { x: 160, y: 215 });
    const ask = window.pathfindingManager.findWorldPath;
    const tiers = [];
    // Chairs along the aisle: the full-clearance search finds nothing
    window.pathfindingManager.findWorldPath = function (...a) {
        const dyn = a[6]?.avoidDynamic;
        if (!dyn) return ask.apply(this, a);
        tiers.push(!!dyn.tight);
        if (!dyn.tight) { const answer = a[4]; a[4] = () => answer(null); }
        return ask.apply(this, a);
    };
    await s.tap(160, 100, null, 1200);
    window.pathfindingManager.findWorldPath = ask;
    assert.deepEqual(tiers, [false, true]);
    assert.ok(past(s) && s.dist({ x: 160, y: 100 }) <= 10, `arrived (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.equal(s.res.toasts, 0);
});

// ---- a floor tap inside a body-less machine (backlog: kit cooler, vending machine) -----------------
// A floor-standing prop with no body (a vending machine on the items layer) is cost-only for pathing:
// its cells stay walkable, and a line to a point inside it is allowed (crossesAvoidRect skips the rect
// holding the goal). A floor tap (game.js passes outsideProps) ends where the feet clear its footprint,
// near the tap, on cells the player can reach. Room A is y 192..312; the toy integrator walks the feet
// straight through the prop, as Phaser does with no body.
function machine(id, left, top, w = 32, h = 64) {
    return { id, active: true, visible: true, texture: { key: 'vending_machine' }, width: w, height: h, displayHeight: h,
        elevation: 0, getBounds: () => ({ x: left, y: top, width: w, height: h }) };
}
const footOf = (m) => { const b = m.getBounds(); return { left: b.x, top: b.y + b.height * 2 / 3, right: b.x + b.width, bottom: b.y + b.height }; };
const feetIn = (s, r) => overlaps(s.player.body, r);
function machineWorld(props) {
    const w = world();
    window.rooms.A.objects = Object.fromEntries(props.map(p => [p.id, p]));
    return w;
}

test('outside props: without the option (as before) a tap inside the footprint walks into the machine', async () => {
    const vend = machine('vend', 100, 200);   // footprint x 100..132, y 242.7..264
    const w = machineWorld([vend]);
    const s = session(w);
    await s.tap(116, 258);
    assert.ok(feetIn(s, footOf(vend)), `stands in the machine without the option (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
});

test('outside props: a floor tap inside a free-standing machine ends just clear of it, near the tap', async () => {
    const vend = machine('vend', 100, 200);
    const w = machineWorld([vend]);
    const s = session(w);
    await s.tap(116, 258, { outsideProps: true });
    assert.ok(!feetIn(s, footOf(vend)), `clear of the footprint (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.ok(s.dist({ x: 116, y: 258 }) <= 28, `near the tap (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
});

test('outside props: whichever side he comes from, stopping short of the end never leaves the feet in the machine', async () => {
    // Live: a tap on a cooler's base moved the end to just below it, and the walk stopped 8 px short, inside
    const starts = [{ x: 116, y: 210 }, { x: 60, y: 215 }, { x: 170, y: 215 }, { x: 60, y: 290 }, { x: 170, y: 290 }];
    for (const from of starts) {
        for (const [tx, ty] of [[104, 262], [116, 262], [128, 262], [116, 270]]) {   // the last is just clear of it
            const vend = machine('vend', 100, 200);
            const w = machineWorld([vend]);
            const s = session(w, from);
            await s.tap(tx, ty, { outsideProps: true });
            const f = footOf(vend), b = s.player.body, slack = 2;
            const deep = { left: f.left + slack, top: f.top + slack, right: f.right - slack, bottom: f.bottom - slack };
            assert.ok(!overlaps(b, deep), `from ${from.x},${from.y} to ${tx},${ty} ended ${Math.round(s.player.x)},${Math.round(s.player.y)}`);
        }
    }
});

test('outside props: a machine against the south wall: the walk ends on the open side, not behind it', async () => {
    const vend = machine('vend', 40, 248);    // footprint y 290.7..312, the wall below
    const w = machineWorld([vend]);
    const s = session(w);
    await s.tap(56, 305, { outsideProps: true });
    assert.ok(!feetIn(s, footOf(vend)), `clear (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
    assert.ok(s.player.y < 290, 'in front of it (north), the only open side near the tap');
    assert.ok(s.dist({ x: 56, y: 305 }) <= 40);
});

test('outside props: a tap clear of every machine, or with the option off, is the same walk as before', async () => {
    const vend = machine('vend', 100, 200);
    const w = machineWorld([vend]);
    const s = session(w);
    await s.tap(200, 240, { outsideProps: true });
    assert.ok(s.dist({ x: 200, y: 240 }) <= 10, `arrived at the tap (ended ${Math.round(s.player.x)},${Math.round(s.player.y)})`);
});

test('outside props: nothing clear within a few tiles of the tap (beyond a shut door): the same walk as without it', async () => {
    const ends = [];
    for (const opts of [null, { outsideProps: true }]) {
        const vend = machine('vend', 100, 30);    // in room B, beyond a closed door
        const w = world({ door: 'closed' });
        window.rooms.A.objects = { vend };
        const s = session(w);
        await s.tap(116, 88, opts);
        ends.push([Math.round(s.player.x), Math.round(s.player.y)]);
    }
    assert.deepEqual(ends[1], ends[0]);
});

test('outside props: NPC searches are unchanged: a path to a point inside the machine still ends inside it', async () => {
    const vend = machine('vend', 100, 200);
    const w = machineWorld([vend]);
    const path = await new Promise(r => w.pm.findWorldPath(250, 290, 116, 258, r));
    assert.ok(path && path.length > 0);
    const last = path[path.length - 1];
    assert.ok(Math.abs(last.x - 116) <= 8 && Math.abs(last.y - 258) <= 8, `ends at the goal (${last.x},${last.y})`);
});

test('outside props: game.js asks it for the floor tap (gun drawn or not), a door tap\'s onward spot and the door walk-in only', () => {
    const game = readFileSync(join(realJs, 'core/game.js'), 'utf8');
    assert.equal((game.match(/outsideProps: true/g) || []).length, 4, game.match(/.*outsideProps: true.*/g)?.join('\n'));
    assert.match(game, /movePlayerToPoint\(worldX, worldY, \{ onPersonBlocks: sayPersonInWay, outsideProps: true, roll: true \}\);\s*startHoldWalk\(\);/);
});
