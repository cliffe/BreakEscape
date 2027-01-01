// Cold breath (systems/atmosphere/cold-breath.js): options, the mouth side people face, people out of step,
// the pooled cap, hidden or knocked-out people, the player only in their own room, and nothing made per frame.
// Run with: node test/js/atmosphere-cold-breath.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

globalThis.window = { rooms: {}, gameState: { globalVariables: {} } };
const B = await import('../../public/break_escape/js/systems/atmosphere/cold-breath.js');

// The effect draws its timing from Math.random; a fixed sequence keeps a run from failing by bad luck.
let seed = Number(process.env.BREATH_SEED || 1);
Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
};
const { breathOptions, mouthOf, nextGap, peopleIn, coldBreathEffect: fx, MAX_PUFFS } = B;

function fakeScene() {
    const made = [];
    const textures = new Set();
    const img = () => {
        const o = { x: 0, y: 0, alpha: 1, visible: true, depth: 0, scale: 1 };
        for (const [m, f] of [['setOrigin', null], ['setVisible', 'visible'], ['setAlpha', 'alpha'], ['setDepth', 'depth'], ['setScale', 'scale']]) {
            o[m] = (v) => { if (f) o[f] = v; return o; };
        }
        o.setPosition = (x, y) => { o.x = x; o.y = y; return o; };
        o.destroy = () => {};
        made.push(o);
        return o;
    };
    return {
        made,
        add: { image: img },
        textures: {
            exists: (k) => textures.has(k),
            createCanvas(k) { textures.add(k); return { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }), refresh() {}, setFilter() {} }; },
        },
    };
}
const ctxFor = (scene, roomId = 'a') => ({ scene, roomId, track: () => true });
const person = (x, y, extra = {}) => ({ x, y, displayHeight: 48, depth: y, active: true, visible: true, alpha: 1, ...extra });

test('options: defaults and clamps', () => {
    assert.deepEqual(breathOptions(true), { every: 5000, strength: 0.45 });
    assert.deepEqual(breathOptions({ every: 1, strength: 2 }), { every: 3000, strength: 0.7 });
});

test('mouth side: in front of the face for down, left and right; behind the head facing up', () => {
    const s = person(100, 100);
    const down = mouthOf(s, 'down'), left = mouthOf(s, 'left'), right = mouthOf(s, 'right'), up = mouthOf(s, 'up');
    assert.ok(left.x < 100 && left.vx < 0);
    assert.ok(right.x > 100 && right.vx > 0);
    assert.ok(down.vy > up.vy && !down.behind);
    assert.ok(up.behind);
    assert.ok(mouthOf(s, 'up-left').x < 100 && mouthOf(s, 'down-right').x > 100);
    assert.deepEqual(mouthOf(s, 'nonsense'), down, 'unknown direction falls back to down');
    assert.ok(down.y > left.y && down.y < 110, 'facing down: below the chin, clear of the face, well above the feet');
});

test('facing down: the breath leaves beside the chin on one side and drifts down and out past that shoulder, never over the eyes', () => {
    const s = person(100, 100);
    const face = { x: 100, y: 100 - (s.displayHeight || 48) * 0.22 };
    for (const side of [-1, 1]) {
        const m = mouthOf(s, 'down', side);
        assert.ok(Math.sign(m.x - face.x) === side && Math.abs(m.x - face.x) >= 5, `beside the chin, side ${side}: ${m.x}`);
        assert.ok(Math.sign(m.vx) === side && m.vy > 0, 'drifts out and down');
        assert.ok(m.y > face.y + 4, 'starts below the eyes');
        // where it has got to by the end of a breath: out past the shoulder
        assert.ok(Math.abs(m.x + m.vx * 1.2 - face.x) > 16);
    }
});

test('a breath is two or three clouds close together, different shapes, as many as the pool has free', () => {
    window.rooms = { ...(window.rooms || {}), a: window.rooms?.a || {} };
    const st = fx.build('a', true, ctxFor(fakeScene()));
    const s = person(100, 100);
    let r = 0;
    const seq = [0.1, 0.9, 0.3, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];      // side, count (3), shape...
    B.breathe(st, s, 'left', () => seq[r++ % seq.length]);
    const live = st.pool.filter(p => p.live);
    assert.equal(live.length, 3);
    assert.equal(new Set(live.map(p => p.shape)).size, 3);
    const xs = live.map(p => p.x0);
    assert.ok(Math.max(...xs) - Math.min(...xs) <= 8, 'close together');
    B.breathe(st, s, 'left', () => 0.9);
    B.breathe(st, s, 'left', () => 0.9);
    assert.equal(st.pool.filter(p => p.live).length, MAX_PUFFS, 'the pool cap holds');
});

test('gaps vary, so people drift out of step', () => {
    const gaps = [0, 0.5, 0.999].map(r => nextGap(5000, () => r));
    assert.ok(gaps[0] >= 3500 && gaps[2] <= 6500 && gaps[0] < gaps[1] && gaps[1] < gaps[2]);
});

test('people: room NPCs, and the player only in their own room', () => {
    const n = person(10, 10, { npcId: 'n' });
    window.rooms.a = { npcSprites: [n] };
    window.player = person(50, 50, { direction: 'left' });
    window.currentPlayerRoom = 'b';
    assert.deepEqual(peopleIn('a', []), [n, false]);
    window.currentPlayerRoom = 'a';
    assert.deepEqual(peopleIn('a', []), [n, false, window.player, true]);
});

test('a seated player breathes from the seat sprite, whose origin is its corner', () => {
    const scene = fakeScene();
    const ctx = ctxFor(scene);
    window.rooms = { a: { npcSprites: [] } };
    window.currentPlayerRoom = 'a';
    window.player = person(300, 200, { direction: 'right', visible: false });
    const seat = { x: 60, y: 100, originX: 0, originY: 0, displayWidth: 80, displayHeight: 80, depth: 150, active: true, visible: true, alpha: 1 };
    window.seating = { playerFigure: () => seat };
    assert.deepEqual(B.facePoint(seat), { x: 100, y: 140 - 80 * 0.22 });
    const state = fx.build('a', { every: 3 }, ctx);
    for (let t = 0; t < 4000 && !state.pool.some(p => p.live); t += 16) fx.update(t, 16, new Map([['a', { state, ctx }]]));
    const p = state.pool.find(q => q.live);
    assert.ok(p, 'breathes while the player sprite is hidden');
    assert.ok(Math.abs(p.x0 - 108) < 6 && p.y0 > 110 && p.y0 < 135, `from the seated mouth: ${p.x0}, ${p.y0}`);
    delete window.seating;
});

test('update: breaths out of step, under the light map, pool capped, KO and hidden people silent, nothing made per frame', () => {
    const scene = fakeScene();
    const npcs = [];
    for (let i = 0; i < 8; i++) npcs.push(person(40 * i, 100, { npcId: `n${i}` }));
    window.rooms.a = { npcSprites: npcs };
    window.currentPlayerRoom = 'a';
    window.player = person(300, 200, { direction: 'right' });
    window.npcBehaviorManager = { getBehavior: (id) => ({ direction: id === 'n0' ? 'up' : 'down' }) };
    window.npcHostileSystem = { isNPCKO: (id) => id === 'n7' };
    npcs[6].visible = false;
    const ctx = ctxFor(scene);
    const state = fx.build('a', { every: 3 }, ctx);
    assert.equal(state.pool.length, MAX_PUFFS);
    const rooms = new Map([['a', { state, ctx }]]);
    const before = scene.made.length;
    const firstAt = new Map();
    for (let t = 0; t < 20000; t += 16) {
        const was = state.pool.map(p => p.live);
        fx.update(t, 16, rooms);
        const live = state.pool.filter(p => p.live);
        assert.ok(live.length <= MAX_PUFFS);
        for (const p of live) assert.ok(p.spr.depth < LIGHT_DEPTH && p.spr.alpha <= 0.45 + 1e-9);
        state.pool.forEach((p, i) => {
            if (p.live && !was[i]) {
                const who = [...npcs, window.player].find(s => Math.abs(s.x - p.x0) < 10 && p.y0 < s.y && p.y0 > s.y - 30);
                if (who && !firstAt.has(who)) firstAt.set(who, t);
            }
        });
    }
    assert.equal(scene.made.length, before, 'no images made during updates');
    assert.ok(!firstAt.has(npcs[6]) && !firstAt.has(npcs[7]), 'hidden and KO people do not breathe out');
    assert.ok(firstAt.has(window.player), 'the player breathes too');
    const times = [...firstAt.values()];
    assert.ok(new Set(times).size >= times.length - 1, 'first breaths are not all at once');
    // facing up: behind the head
    const st2 = fx.build('a', true, ctx);
    const p = B.breathe(st2, npcs[0], 'up');
    assert.ok(p.spr.depth < npcs[0].depth);
    const q = B.breathe(st2, npcs[1], 'down');
    assert.ok(q.spr.depth > npcs[1].depth);
});

test('people: chosen by the room they are in now, not the room they were created in', () => {
    const inBehaviour = person(10, 10, { npcId: 'walkedIn' }), inRecord = person(20, 10, { npcId: 'recordOnly' });
    const stays = person(30, 10, { npcId: 'stays' }), left = person(40, 10, { npcId: 'left' });
    const gone = person(50, 10, { npcId: 'gone', active: false });
    window.rooms = { cold: { npcSprites: [stays, left, gone] }, office: { npcSprites: [inBehaviour, inRecord] } };
    window.npcBehaviorManager = { getBehavior: (id) => ({ walkedIn: { roomId: 'cold' }, left: { roomId: 'office' } }[id] ?? null) };
    window.npcManager = { npcs: new Map([['recordOnly', { roomId: 'cold' }], ['walkedIn', { roomId: 'office' }]]) };
    window.npcHostileSystem = null;
    window.currentPlayerRoom = 'elsewhere';
    const who = (room) => peopleIn(room, []).filter((v) => typeof v === 'object').map((s) => s.npcId).sort();
    assert.deepEqual(who('cold'), ['recordOnly', 'stays', 'walkedIn']);
    assert.deepEqual(who('office'), ['left']);
    delete window.npcManager;
});

test('people cap: eight people, and hidden ones do not take a place', () => {
    const npcs = [person(0, 0, { npcId: 'h', visible: false })];
    for (let i = 0; i < 10; i++) npcs.push(person(i, 0, { npcId: `n${i}` }));
    window.rooms = { a: { npcSprites: npcs } };
    window.npcBehaviorManager = null;
    window.currentPlayerRoom = 'b';
    const out = peopleIn('a', []);
    assert.equal(out.length, B.MAX_PEOPLE * 2);
    assert.ok(!out.includes(npcs[0]));
});
