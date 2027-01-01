// Shared backless benches (the ships' mess): three places, a table on one side. Sitting, getting up and
// sharing with the player, with a sofa and a chair as controls that must behave as before.
// Run with: node test/js/seating-bench-share.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

globalThis.window = globalThis;
window.matchMedia = () => ({ matches: false });
window.eventDispatcher = { emit() {} };
window.game = { textures: { get: () => ({ has: () => true }) } };
// The vendored copy of the pathfinding library the game loads (see path-seated-easystar.test.mjs)
vm.runInThisContext(readFileSync(new URL('./vendor/easystar-0.4.4.js', import.meta.url), 'utf8'));
globalThis.EasyStar = globalThis.EasyStar || vm.runInThisContext('EasyStar');
const seating = await import('../../public/break_escape/js/systems/seating.js');
const { NPCPathfindingManager } = await import('../../public/break_escape/js/systems/npc-pathfinding.js');
const { NPCNeedsSystem, NEEDS_TICK_MS } = await import('../../public/break_escape/js/systems/npc-needs.js');

// The mess table and its benches, as room_eh03e_mess.json places them: the collision is separate static rects
const AN = () => ({ x: 118, y: 122, width: 116, height: 20, depth: 10, active: true, visible: true, alpha: 1,
    objectId: 'bench_an', texture: { key: 'eh03e_mess_bench_an' } });
const AS = () => ({ x: 118, y: 176, width: 116, height: 21, depth: 12, active: true, visible: true, alpha: 1,
    objectId: 'bench_as', texture: { key: 'eh03e_mess_bench_as' } });
const SOFA = () => ({ x: 80, y: 90, width: 62, height: 40, depth: 10, active: true, objectId: 'sofa',
    texture: { key: 'leather_sofa1' } });
const CHAIR = () => ({ x: 80, y: 90, width: 32, height: 40, depth: 10, active: true, objectId: 'chair',
    texture: { key: 'hospital_chair_north' } });
const rect = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, enable: true, immovable: false, gameObject: {} });
const MESS = () => [rect(118, 134, 234, 142), rect(118, 158, 234, 180), rect(118, 187, 234, 197)];
const iter = list => ({ iterate(fn) { list.forEach(fn); } });
function messScene() {
    return { time: { delayedCall() {}, now: 0 }, physics: { world: { bounds: { x: 0, y: 0, width: 352, height: 320 },
        staticBodies: iter(MESS()), bodies: iter([]) } } };
}

// An NPC whose feet are its body's centre; the body offset is zero, so sprite (x, y) + (5, 3)
function npc(id, feet) {
    const body = { enable: true, immovable: false, width: 10, height: 6, offset: { x: 0, y: 0 }, velocity: { x: 0, y: 0 },
        checkCollision: { none: false }, position: { x: 0, y: 0, copy() {} }, prev: { copy() {} }, prevFrame: { copy() {} },
        setSize(w, h) { this.width = w; this.height = h; return this; }, setOffset(x, y) { this.offset.x = x; this.offset.y = y; return this; },
        setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; return this; }, updateFromGameObject() {}, updateCenter() {} };
    const sprite = { x: feet.x - 5, y: feet.y - 3, visible: true, alpha: 1, body, active: true, scaleX: 1, scaleY: 1,
        displayOriginX: 0, displayOriginY: 0, texture: { key: 'stub_npc' }, frame: { name: 'x' }, anims: { isPlaying: false, stop() {} },
        setVisible() { return sprite; }, setAlpha() { return sprite; }, setCrop() { return sprite; },
        setFrame(n) { sprite.frame.name = n; }, setDepth(d) { sprite.depth = d; return sprite; },
        setPosition(x, y) { sprite.x = x; sprite.y = y; return sprite; } };
    body.reset = (x, y) => { sprite.x = x; sprite.y = y; };
    return { npcId: id, sprite, config: { patrol: {} }, roomId: 'r', playAnimation() {}, _freshDone: true };
}
const feetOf = b => ({ x: b.sprite.x + b.sprite.body.offset.x + b.sprite.body.width / 2,
    y: b.sprite.y + b.sprite.body.offset.y + b.sprite.body.height / 2 });

/** The player's pose sprite and overlays. */
function fakeImg() {
    const o = { texture: { key: 'x' }, frame: { name: '' }, anims: { stop() {} }, x: 0, y: 0, depth: 0 };
    for (const k of ['play', 'setOrigin', 'setVisible', 'setAlpha', 'setDepth', 'setPosition', 'setCrop', 'setTexture', 'setFrame', 'destroy']) o[k] = () => o;
    return o;
}
/** A mess scene the player can sit in: the bench, the player (feet at `at`) and the globals to run it. */
function playerRig(at) {
    const bench = AN(), player = npc('player', at), scene = messScene();
    scene.add = { sprite: fakeImg, image: fakeImg };
    player.sprite.anims.animationManager = { exists: () => false };
    bench.scene = scene;
    const globals = { player: player.sprite, game: { textures: { get: () => ({ has: () => false }) } } };
    return { bench, player, globals };
}

/** Set window globals for one test and put them back after. */
function withWindow(globals, fn) {
    const saved = {};
    for (const k of Object.keys(globals)) saved[k] = window[k];
    Object.assign(window, globals);
    try { return fn(); } finally { Object.assign(window, saved); }
}
const managerOf = (...behaviors) => ({ getBehavior: id => behaviors.find(b => b.npcId === id) || null });

test('B: a place whose holder is not on the bench is dropped; one walking to it or mounting it is not', () => {
    const bench = AN(), sitter = npc('sitter', { x: 138, y: 150 }), walker = npc('walker', { x: 214, y: 150 });
    seating.seatNPC(sitter, bench, {});
    walker._seatMove = { chair: bench, stage: 'mount' };
    bench._places = { ...bench._places, 1: 'gone', 2: 'walker' };
    bench.seatedBy = 'full';
    withWindow({ npcBehaviorManager: managerOf(sitter, walker) }, () => {
        assert.deepEqual(seating.benchOccupancy(bench), { places: 3, taken: 2, player: 0, who: ['sitter', 'walker'] });
        assert.equal(bench.seatedBy, undefined);
        bench._places[1] = 'player'; // not sat on it
        assert.equal(seating.benchOccupancy(bench).player, 0);
    });
});

test('D: off the north bench an NPC ends up behind it, away from the table', () => {
    const bench = AN(), b = npc('crew', { x: 138, y: 150 });
    bench.scene = messScene();
    seating.seatNPC(b, bench, { standAt: { x: 138, y: 150 } });
    seating.unseatNPC(b, { instant: true });
    assert.ok(feetOf(b).y < bench.y, `feet ${feetOf(b).y} north of the bench`);

    seating.seatNPC(b, bench, { standAt: { x: 138, y: 150 } });
    seating.unseatNPC(b, {});
    const target = b._seatMove.target;
    assert.equal(b._seatMove.snap, true);
    assert.ok(target.y < bench.y);
    // The walk over the bench goes nowhere (its collision rect): the NPC is placed behind it
    for (let i = 0; i < 2000 && b._seatMove; i++) seating.updateSeatedNPC(b, null);
    assert.equal(b._seatMove, null);
    assert.deepEqual(feetOf(b), target);
});

test('D: off the south bench an NPC ends up south of it; a sofa still uses the work spot', () => {
    const bench = AS(), b = npc('crew', { x: 138, y: 170 });
    bench.scene = messScene();
    seating.seatNPC(b, bench, { standAt: { x: 138, y: 170 } });
    seating.unseatNPC(b, { instant: true });
    assert.ok(feetOf(b).y > bench.y + bench.height);

    const sofa = SOFA(), s = npc('z', { x: 99, y: 150 });
    seating.seatNPC(s, sofa, { standAt: { x: 99, y: 150 } });
    seating.unseatNPC(s, {});
    assert.deepEqual(s._seatMove.target, { x: 99, y: 150 });
    assert.equal(s._seatMove.snap, false);
});

test('D: put behind the bench, an NPC has a path away at once on the real path grid', () => {
    for (const [make, feet] of [[AN, { x: 138, y: 150 }], [AS, { x: 138, y: 170 }]]) {
        const bench = make(), b = npc('crew', feet);
        bench.scene = messScene();
        seating.seatNPC(b, bench, { standAt: feet });
        seating.unseatNPC(b, { instant: true });
        const pm = new NPCPathfindingManager(bench.scene);
        pm.rebuildWorldGrid();
        const from = feetOf(b), { step } = pm.worldGridBounds;
        assert.equal(pm.worldGrid[Math.floor(from.y / step)][Math.floor(from.x / step)], 0, 'stands on a free cell');
        pm.worldPathfinder.enableSync();
        for (const goal of [{ x: 60, y: 60 }, { x: 60, y: 260 }]) {
            let path = null;
            pm.findWorldPath(from.x, from.y, goal.x, goal.y, p => { path = p; });
            assert.ok(path?.length, `a path to ${goal.x},${goal.y}`);
    }
    }
});

test('E: a sitter facing north on a bench is drawn over it; on a chair, under its back', () => {
    for (const [make, over] of [[AS, true], [CHAIR, false]]) {
        const chair = make(), b = npc('crew', { x: 138, y: 200 });
        seating.seatNPC(b, chair, {});
        assert.equal(b.sprite.depth > chair.depth, over, chair.texture.key);
    }
});

/** A needs NPC at its post (the seat itself), with `holders` already sitting on the seat. */
function postRig(seat, feet, holders) {
    const b = npc('third', feet);
    const others = holders.map((place, i) => {
        const o = npc(`crew${i}`, feet);
        o._seat = { chair: seat };
        seat._places = { ...seat._places, [place]: o.npcId };
        return o;
    });
    const obj = { id: seat.objectId, roomId: 'r', x: seat.x + seat.width / 2, y: seat.y + seat.height / 2,
        affordance: { satisfies: 'work', capacity: 3 } };
    const ns = { npcId: 'third', mode: 'idle', atPost: true, job: null, home: { ...feet, roomId: 'r', objectId: seat.objectId } };
    const globals = {
        rooms: { r: { objects: { [seat.objectId]: seat } } }, pathfindingManager: null,
        npcManager: { getNPC: () => ({ needsHome: seat.objectId }) }, npcBehaviorManager: managerOf(b, ...others),
        npcNeedsSystem: { states: new Map([['third', ns]]), clockMs: 0, _log() {},
            world: { npcStatus: () => ({}), getObject: () => obj, inChatWith: () => false } }
    };
    return { b, globals };
}

test('F, G: the third sitter takes the free place along the bench, walking along to it first', () => {
    const bench = AN(), { b, globals } = postRig(bench, { x: 138, y: 150 }, [0, 1]);
    withWindow(globals, () => {
        assert.equal(seating.updateSeatedNPC(b, null), true);
        assert.equal(b._seatMove.chair, bench);
        assert.deepEqual(b._seatMove.target, { x: 214, y: 140 });
        assert.deepEqual(b._seatMove.via, { x: 214, y: 150 });
        seating.updateSeatedNPC(b, null);
        assert.ok(b.sprite.body.velocity.x > 0);
        assert.equal(b.sprite.body.velocity.y, 0, 'along first, not across the others');
        for (let i = 0; i < 2000 && b._seatMove; i++) {
            b.sprite.x += b.sprite.body.velocity.x / 60; b.sprite.y += b.sprite.body.velocity.y / 60;
            seating.updateSeatedNPC(b, null);
        }
        assert.equal(b._seat.place, 2);
    });
});

test('F control: a sofa place further than 36 px is still left alone', () => {
    const sofa = SOFA(), { b, globals } = postRig(sofa, { x: 60, y: 140 }, [0]);
    withWindow(globals, () => {
        assert.equal(seating.updateSeatedNPC(b, null), false);
        assert.equal(b._seatMove, undefined);
    });
});

test('I: the player counts against a bench, not against a sofa or a chair', () => {
    const { bench, globals } = playerRig({ x: 138, y: 125 });
    withWindow(globals, () => {
        assert.equal(seating.trySit(bench), true);
        assert.equal(seating.benchOccupancy(bench).player, 1);
        for (const id of ['a', 'b']) bench._places = { ...bench._places, [id === 'a' ? 1 : 2]: id };
        const sys = { states: new Map(), _fitBlocks: new Map(), _anyCompany: false, _seatSitters: () => [], _claims: () => 2,
            world: { benchSeats: () => seating.benchOccupancy(bench) } };
        const obj = { id: 'bench_an', affordance: { capacity: 3 } };
        assert.equal(NPCNeedsSystem.prototype._free.call(sys, { cooldowns: {} }, obj), false, 'two NPC claims and the player fill it');
        sys._claims = () => 1;
        assert.equal(NPCNeedsSystem.prototype._free.call(sys, { cooldowns: {} }, obj), true);
        seating.standUp();
    });
    assert.equal(seating.benchOccupancy(SOFA()), null);
    assert.equal(seating.benchOccupancy(CHAIR()), null);
});

test('I: a needs NPC arriving at a full bench is turned away', () => {
    const rec = { id: 'crew', needs: { caffeine: { decayPerMin: 20, urgentAt: 40, initial: 10, jitterPct: 0 } } };
    const w = makeWorld({ npcs: { crew: { pos: { x: 40, y: 200 }, rec } },
        objects: [{ id: 'bench', x: 100, y: 100, affordance: { satisfies: 'caffeine', restores: 60, useSeconds: 10, capacity: 3 } }] });
    w.world.benchSeats = () => ({ places: 3, taken: 3, player: 0, who: ['a', 'b', 'c'] });
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    for (let i = 0; i < 240; i++) sys.step(NEEDS_TICK_MS);
    const log = sys.getLog();
    assert.ok(log.some(e => e.ev === 'turned_back' && e.reason === 'busy'), JSON.stringify(log.slice(0, 8)));
    assert.ok(!log.some(e => e.ev === 'used'));
});

test('H: the player gets up behind the bench, or stays on the table side if they sat from it', () => {
    for (const [from, check] of [[{ x: 138, y: 128 }, f => f.y < 122], [{ x: 138, y: 150 }, f => f.y === 150]]) {
        const { bench, player, globals } = playerRig(from);
        withWindow(globals, () => {
            seating.trySit(bench);
            for (let i = 0; i < 600 && seating.isMounting(); i++) seating.afterPlayerMovement();
            seating.standUp();
            for (let i = 0; i < 600 && seating.drivesPlayer(); i++) {
                player.sprite.x += player.sprite.body.velocity.x / 60; player.sprite.y += player.sprite.body.velocity.y / 60;
                seating.afterPlayerMovement();
            }
            const f = feetOf(player);
            assert.ok(check({ x: Math.round(f.x), y: Math.round(f.y) }), `from ${from.y}: stood at ${f.x},${f.y}`);
        });
    }
});
