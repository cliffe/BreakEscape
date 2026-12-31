// __test.walkTo and __test.needs.sendTo / waitUntilUsing / where (test-bridge/index.js): walking to a
// character who keeps moving, one door at a time without opening locks, and sending a needs character
// to an object through NPCNeedsSystem.control (the eventMapping `needs.visit` path).
// The bridge functions are cut out of index.js, which imports the engine; the needs system is the real one.
// Run with: node test/js/test-bridge-walk-to.test.mjs   (or bin/test-js)
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { workWorld, dana, baseObjects } from './fixtures/needs-work-world.mjs';

const src = readFileSync(new URL('../../public/break_escape/js/systems/test-bridge/index.js', import.meta.url), 'utf8');
function cut(from, to) {
    const a = src.indexOf(from), b = src.indexOf(to, a);
    assert.ok(a >= 0 && b > a, from);
    return src.slice(a, b);
}

// ── walkTo ────────────────────────────────────────────────────────────────
const helpers = cut('/** Room a walkTo target', '\nconst bridge = {');
const walkTo = cut('    async walkTo(id', '    /** Doorways out of a room (default');

// A world of rooms a-b-c in a row. `targets` are scan entities; `script` runs on each moveToNear.
function harness({ target, script = () => ({ ok: true }), doors = {}, loaded = ['a', 'b', 'c'] } = {}) {
    const window = { player: { x: 0, y: 0 }, currentPlayerRoom: 'a', rooms: Object.fromEntries(loaded.map(r => [r, {}])) };
    const calls = [];
    const state = { target };
    const door = (from, to) => ({ id: `door:${from}->${to}`, to, sprite: doors[`${from}>${to}`] || { present: false, open: true, locked: false } });
    const links = { a: ['b'], b: ['a', 'c'], c: ['b'] };
    const bridge = {
        async moveToNear(id) { calls.push('near'); window.player.x += 10; return script(state, calls.filter(c => c === 'near').length); },
        async enterRoom(to) { calls.push(`enter:${to}`); window.currentPlayerRoom = to; window.player.x += 50; return { ok: true }; },
        async interact(id) { calls.push(`interact:${id}`); return { ok: true, mode: 'direct' }; }
    };
    const deps = {
        window, INTERACTION_RANGE: 32, doorways: r => (links[r] || []).map(t => door(r, t)),
        findEntity: id => (state.target?.id === id ? state.target : null),
        blockedByMinigame: () => null, fail: (reason, extra = {}) => ({ ok: false, reason, ...extra }),
        logAction: () => {}, sleepFrames: async () => new Promise(r => setTimeout(r, 1))
    };
    const made = new Function(...Object.keys(deps), 'bridge',
        `${helpers}\nObject.assign(bridge, {\n${walkTo}\n});\nreturn bridge;`)(...Object.values(deps), bridge);
    return { walk: (id, o) => made.walkTo(id, o), calls, window };
}
const npc = (extra = {}) => ({ kind: 'npc', id: 'sam', room: 'a', inRange: false, distance: 100, state: {}, ...extra });
const near = { inRange: true, distance: 20 };

test('a walking character is re-aimed until in range, then interact is called once', async () => {
    const h = harness({
        target: npc(),
        script: (s, n) => {
            if (n === 3) { s.target = npc(near); return { ok: true }; }
            return { ok: false, reason: 'arrived-but-still-out-of-range' };
        }
    });
    const r = await h.walk('sam', { interact: true });
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(r.attempts, 3);
    assert.equal(r.inRange, true);
    assert.equal(r.moved, true);
    assert.deepEqual(h.calls, ['near', 'near', 'near', 'interact:sam']);
});

test('already in range: no walking', async () => {
    const h = harness({ target: npc(near) });
    const r = await h.walk('sam');
    assert.deepEqual([r.ok, r.attempts, r.moved], [true, 0, false]);
    assert.deepEqual(h.calls, []);
});

test('a character who is never reached: timeout with the last reason', async () => {
    const h = harness({ target: npc(), script: () => ({ ok: false, reason: 'no-viable-standing-point' }) });
    const r = await h.walk('sam', { timeoutMs: 60 });
    assert.equal(r.reason, 'timeout');
    assert.equal(r.lastReason, 'no-viable-standing-point');
    assert.ok(r.attempts > 2);
});

test('an object that cannot be reached is given up after two tries; an interruption at once', async () => {
    const obj = { kind: 'object', id: 'pc', room: 'a', inRange: false, distance: 90 };
    const a = harness({ target: obj, script: () => ({ ok: false, reason: 'arrived-but-outside-plain-range' }) });
    assert.deepEqual(await a.walk('pc').then(r => [r.reason, r.attempts]), ['arrived-but-outside-plain-range', 2]);
    const b = harness({ target: npc(), script: () => ({ ok: false, reason: 'move-interrupted-by-game-event' }) });
    assert.deepEqual(await b.walk('sam').then(r => [r.reason, r.attempts]), ['move-interrupted-by-game-event', 1]);
});

test('another room: one door at a time, then the walk', async () => {
    const h = harness({
        target: npc({ room: 'c' }),
        script: s => { s.target = npc({ room: 'c', ...near }); return { ok: true }; }
    });
    const r = await h.walk('sam');
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.deepEqual(r.rooms, ['b', 'c']);
    assert.deepEqual(h.calls, ['enter:b', 'enter:c', 'near']);
});

test('a locked door on the way: no-route, nothing walked, the lock is named', async () => {
    const h = harness({ target: npc({ room: 'c' }), doors: { 'b>c': { present: true, open: false, locked: true } } });
    const r = await h.walk('sam');
    assert.equal(r.reason, 'no-route');
    assert.deepEqual(r.lockedDoors, ['door:b->c']);
    assert.deepEqual(h.calls, []);
});

test('unknown and knocked-out targets', async () => {
    assert.equal((await harness({ target: npc() }).walk('nobody')).reason, 'unknown-entity:nobody');
    const h = harness({ target: npc({ state: { ko: true } }), script: () => ({ ok: false }) });
    assert.equal((await h.walk('sam')).reason, 'target-knocked-out');
});

// ── needs.sendTo / waitUntilUsing / where ─────────────────────────────────
const needsSrc = cut('    needs: {\n        _sys()', '\n    // ── NPC room opens');
function bridgeFor(sys) {
    const window = { npcNeedsSystem: sys };
    // one "frame" steps the needs clock, as the game's frames would
    const sleepFrames = async () => { sys.step(250); };
    return new Function('window', 'sleepFrames', `return ({\n${needsSrc}\n}).needs;`)(window, sleepFrames);
}
function world() {
    const w = workWorld({
        npcs: { dana: { pos: { x: 100, y: 100 }, rec: dana() }, omar: { pos: { x: 400, y: 400 }, rec: { id: 'omar' } } },
        objects: baseObjects()
    });
    w.sys.registerAll();
    w.sys.manualClock = false;   // the live game's case
    return { ...w, needs: bridgeFor(w.sys) };
}

test('sendTo queues a visit through control(); waitUntilUsing sees the use; where reports it', async () => {
    const { needs, sys } = world();
    const seen = [];
    const control = sys.control.bind(sys);
    sys.control = (id, cmd) => { seen.push(cmd); return control(id, cmd); };
    assert.deepEqual(needs.sendTo('dana', 'office_printer', { useSeconds: 3 }), { ok: true, npcId: 'dana', objectId: 'office_printer', queued: true });
    assert.deepEqual(seen, [{ visit: { objectId: 'office_printer', useSeconds: 3 } }]);
    assert.equal(needs.sendTo('dana', 'office_printer').reason, 'busy');
    const r = await needs.waitUntilUsing('dana', 'office_printer');
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(r.using, 'office_printer');
    assert.equal(needs.where('dana').using, 'office_printer');
    assert.equal(needs.where('dana').room, 'office');
});

test('sendTo refusals', () => {
    const { needs, sys } = world();
    assert.equal(needs.sendTo('omar', 'office_printer').reason, 'not-a-needs-character');
    assert.equal(needs.sendTo('ghost', 'office_printer').reason, 'unknown-npc');
    assert.equal(needs.sendTo('dana', 'no_such_thing').reason, 'unknown-object');
    assert.equal(needs.sendTo('dana', 'office_printer', { useSeconds: 90 }).reason, 'bad-use-seconds');
    const status = sys.world.npcStatus;
    sys.world.npcStatus = () => ({ ko: true });
    assert.equal(needs.sendTo('dana', 'office_printer').reason, 'knocked-out');
    sys.world.npcStatus = status;
    sys.control('dana', 'suspend');
    assert.equal(needs.sendTo('dana', 'office_printer').reason, 'suspended');
    assert.equal(sys.states.get('dana').visits.length, 0);
});

test('waitUntilUsing: timeout, manual clock; where for a plain character and a stranger', async () => {
    const { needs, sys } = world();
    const t = await needs.waitUntilUsing('dana', 'nowhere', { timeoutMs: 0 });
    assert.equal(t.reason, 'timeout');
    sys.manualClock = true;
    assert.equal((await needs.waitUntilUsing('dana')).reason, 'manual-clock');
    const omar = needs.where('omar');
    assert.deepEqual([omar.ok, omar.x, omar.y, omar.mode, omar.using], [true, 400, 400, null, null]);
    assert.equal(needs.where('ghost').reason, 'unknown-npc');
});
