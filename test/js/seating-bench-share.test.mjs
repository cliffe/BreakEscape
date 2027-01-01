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
    // At once: no walk into the gap and no late jump
    assert.equal(b._seatMove, undefined);
    assert.ok(feetOf(b).y < bench.y);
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
        const sys = { _capacity: NPCNeedsSystem.prototype._capacity, states: new Map(), _fitBlocks: new Map(), _anyCompany: false, _seatSitters: () => [], _claims: () => 2,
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

test('I: a bench with no capacity set takes as many as it has places; other furniture takes one', () => {
    const cap = NPCNeedsSystem.prototype._capacity;
    const bench = { places: 3, taken: 1, player: 0, who: ['a'] };
    assert.equal(cap({ affordance: {} }, bench), 3);
    assert.equal(cap({ affordance: { capacity: 2 } }, bench), 2, 'a set capacity still wins');
    assert.equal(cap({ affordance: {} }, null), 1);
    assert.equal(cap({}), 1);
    const sys = { _capacity: cap, states: new Map(), _fitBlocks: new Map(), _anyCompany: false, _seatSitters: () => [], _claims: () => 1,
        world: { benchSeats: () => bench } };
    const free = () => NPCNeedsSystem.prototype._free.call(sys, { cooldowns: {} }, { id: 'bench_an', affordance: {} });
    assert.equal(free(), true, 'one sitting, two places left');
    sys._claims = () => 3;
    assert.equal(free(), false, 'all three places claimed');
    sys.world.benchSeats = () => null;
    sys._claims = () => 1;
    assert.equal(free(), false, 'not a bench: one at a time');
});

test('I: two needs NPCs use one bench at the same time with no capacity set', () => {
    const rec = () => ({ needs: { caffeine: { decayPerMin: 20, urgentAt: 40, initial: 10, jitterPct: 0 } } });
    const w = makeWorld({ npcs: { a: { pos: { x: 40, y: 200 }, rec: { id: 'a', ...rec() } }, b: { pos: { x: 60, y: 200 }, rec: { id: 'b', ...rec() } } },
        objects: [{ id: 'bench', x: 100, y: 100, affordance: { satisfies: 'caffeine', restores: 60, useSeconds: 60 } }] });
    w.world.benchSeats = () => ({ places: 3, taken: 0, player: 0, who: [] });
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    let most = 0;
    for (let i = 0; i < 240; i++) {
        sys.step(NEEDS_TICK_MS);
        most = Math.max(most, [...sys.states.values()].filter(s => s.job?.targetId === 'bench' && s.job.phase === 'using').length);
    }
    assert.equal(most, 2);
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

/** Run NPCs' seat moves, moving each by its velocity, until none is walking. */
function walkOn(...list) {
    for (let i = 0; i < 2000 && list.some(b => b._seatMove); i++) {
        for (const b of list) {
            if (!b._seatMove) continue;
            b.sprite.x += b.sprite.body.velocity.x / 60; b.sprite.y += b.sprite.body.velocity.y / 60;
            seating.updateSeatedNPC(b, null);
        }
    }
}

/** Two or more needs NPCs making for the bench from their approach cells, none on it yet. */
function walkersRig(bench, ...feet) {
    const { globals } = postRig(bench, feet[0], []);
    const ids = feet.map((_, i) => `walker${i}`);
    const list = feet.map((f, i) => npc(ids[i], f));
    const ns = i => ({ npcId: ids[i], mode: 'idle', atPost: true, job: null,
        home: { ...feet[i], roomId: 'r', objectId: bench.objectId } });
    globals.npcNeedsSystem.states = new Map(ids.map((id, i) => [id, ns(i)]));
    globals.npcBehaviorManager = managerOf(...list);
    return { list, globals };
}

test('two mounting one bench at once end on two places, with no jump along it', () => {
    const bench = AN(), { list, globals } = walkersRig(bench, { x: 138, y: 150 }, { x: 142, y: 150 });
    withWindow(globals, () => {
        for (const b of list) assert.equal(seating.updateSeatedNPC(b, null), true);
        const targets = list.map(b => b._seatMove.target.x);
        assert.notEqual(targets[0], targets[1]);
        walkOn(...list);
        list.forEach((b, i) => {
            assert.equal(feetOf(b).x, targets[i], 'sits where it walked to');
            assert.equal(bench._places[b._seat.place], b.npcId);
        });
        assert.equal(Object.keys(bench._places).length, 2);
    });
});

test('the player sitting while someone is mid-walk gets a different place', () => {
    const bench = AN(), { list: [walker], globals } = walkersRig(bench, { x: 138, y: 150 });
    const { player, globals: playerGlobals } = playerRig({ x: 138, y: 128 });
    bench.scene = messScene();
    bench.scene.add = { sprite: fakeImg, image: fakeImg };
    const npcFrames = window.game;
    withWindow({ ...globals, player: playerGlobals.player, game: npcFrames }, () => {
        seating.updateSeatedNPC(walker, null);
        const target = walker._seatMove.target.x;
        window.game = playerGlobals.game;
        assert.equal(seating.trySit(bench), true);
        const mine = seating.benchOccupancy(bench);
        assert.equal(mine.taken, 2);
        assert.deepEqual(mine.who.sort(), ['player', 'walker0']);
        window.game = npcFrames;
        walkOn(walker);
        assert.equal(feetOf(walker).x, target);
        seating.standUp();
    });
});

test('a walk on cut short frees its place', () => {
    const bench = AN(), { list: [walker], globals } = walkersRig(bench, { x: 138, y: 150 });
    withWindow(globals, () => {
        bench._places = { 1: 'walker9', 2: 'walker8' };
        globals.npcBehaviorManager.getBehavior = id => (id === 'walker0' ? walker : { sprite: { active: true }, _seat: { chair: bench } });
        seating.updateSeatedNPC(walker, null);
        assert.equal(bench.seatedBy, 'full', 'the walker holds the last place');
        seating.unseatNPC(walker);
        assert.equal(bench._places[0], undefined);
        assert.equal(bench.seatedBy, undefined);
    });
});

test('getting up: nobody is put on someone standing behind the bench', () => {
    const bench = AN(), b = npc('crew', { x: 138, y: 150 });
    const other = { enable: true, immovable: false, left: 124, right: 134, top: 100, bottom: 121, gameObject: {} };
    bench.scene = messScene();
    bench.scene.physics.world.bodies = iter([other]);
    seating.seatNPC(b, bench, { standAt: { x: 138, y: 150 } });
    seating.unseatNPC(b, {});
    const f = feetOf(b);
    assert.ok(f.y < bench.y && (f.x + 9 <= other.left || f.x - 9 >= other.right), `stood at ${f.x},${f.y}`);
});

test('the stand spot is refused across a thin strip', () => {
    const bench = AN();
    bench.scene = messScene();
    const seat = seating.seatSpec(bench);
    assert.ok(seating.benchStandSpot(bench, seat, 0));
    bench.scene.physics.world.staticBodies = iter([...MESS(), rect(100, 112, 260, 116)]);
    assert.equal(seating.benchStandSpot(bench, seat, 0), null);
});

test('a holder whose sprite is destroyed loses its place; a hidden walker keeps it', () => {
    const bench = AN(), destroyed = npc('destroyed', { x: 138, y: 150 }), gone = npc('gone', { x: 176, y: 150 });
    const hidden = npc('hidden', { x: 214, y: 150 });
    destroyed.sprite.active = false;
    gone.sprite = null;
    hidden.sprite.visible = false;
    for (const b of [destroyed, gone, hidden]) b._seatMove = { chair: bench, stage: 'mount' };
    bench._places = { 0: 'destroyed', 1: 'gone', 2: 'hidden' };
    bench.seatedBy = 'full';
    withWindow({ npcBehaviorManager: managerOf(destroyed, gone, hidden) }, () => {
        assert.deepEqual(seating.benchOccupancy(bench).who, ['hidden']);
        assert.equal(bench.seatedBy, undefined);
    });
});

test('getting up off a bench draws the standing picture even when idle was the last one; not when knocked out', () => {
    for (const [make, ko, drawn] of [[AN, false, 1], [SOFA, false, 0], [CHAIR, false, 0], [AN, true, 0]]) {
        const seat = make(), b = npc('crew', { x: 138, y: 150 });
        seat.scene = messScene();
        let draws = 0;
        // As NPCBehavior.playAnimation: the same key as last time is not played again
        b.playAnimation = state => {
            if (b._seat || b.lastAnimationKey === state) return;
            b.lastAnimationKey = state;
            draws++;
        };
        seating.seatNPC(b, seat, { standAt: { x: 138, y: 150 } });
        b.lastAnimationKey = 'idle';
        withWindow({ npcHostileSystem: { isNPCKO: () => ko } }, () => seating.unseatNPC(b, { instant: true }));
        assert.equal(draws, drawn, `${seat.texture.key} ko=${ko}`);
    }
});
