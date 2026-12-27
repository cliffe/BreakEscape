// walkOut.stepOff (walk to the edge, then step off it while fading) and walkIn.face, both opt-in.
// On the shared stub world (helpers/npc-walk-world.mjs).
// Run with: node test/js/npc-walk-step-off.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { world, flush } from './helpers/npc-walk-world.mjs';
import { WALK_STALL_MS } from '../../public/break_escape/js/systems/npc-walk.js';

console.log = () => {};

const STEP = { dx: 0, dy: 24, ms: 600 };
const EDGE = { room: 'hall', x: 5, y: 7 };   // world (160, 224)
const OUT = { to: EDGE, stepOff: STEP };
const tick = (w) => w.manager._walkTick(0, {});
const settle = async (n = 20) => { for (let i = 0; i < n; i++) await flush(); };
const left = (w) => w.emits.filter((e) => e.name.startsWith('npc_left:'));

function walker(w, opts = { visible: true }) {
    const b = w.addNpc('sam', opts);
    b.anims = [];
    b.playAnimation = (a, d) => b.anims.push(`${a}:${d}`);
    b.calculateDirection = (dx, dy) => (dy > 0 ? 'down' : dy < 0 ? 'up' : dx > 0 ? 'right' : 'left');
    return b;
}
/** The one fade of a step-off: walk animation, slide by dx,dy, then hidden with npc_left 'walked'. */
async function stepped(w, b, p, from) {
    assert.deepEqual(w.fadeCalls.at(-1), { to: 0, ms: 600, extra: { x: from.x, y: from.y + 24 } });
    assert.ok(b.anims.includes('walk:down'), b.anims.join(' '));
    assert.equal(await p, 'walked');
    assert.deepEqual(left(w).map((e) => e.data.how), ['walked']);
    assert.equal(b.sprite.visible, false);
}

test('on camera: walks to the tile, steps off it while fading, and never heads for a door', async () => {
    const w = world();
    const b = walker(w);
    const p = w.manager.walkNPCOut('sam', OUT);
    assert.deepEqual(b.moves.map((m) => [m.x, m.y]), [[160, 224]]);
    assert.equal(w.fadeCalls.length, 0);
    b.arrive({ x: 160, y: 224 });
    await stepped(w, b, p, { x: 160, y: 208 });
    assert.equal(b.moves.length, 1);
    assert.deepEqual(w.opened, []);
});

test('no `to`: already at home, it steps off at once', async () => {
    const w = world();
    const b = walker(w);
    const p = w.manager.walkNPCOut('sam', { stepOff: STEP });
    assert.equal(b.moves.length, 0);
    await stepped(w, b, p, { x: 160, y: 144 });
});

test('off camera: hidden at once, no walk and no fade', async () => {
    const w = world({ view: { x: 2000, y: 2000, width: 300, height: 320 } });
    const b = walker(w);
    assert.equal(await w.manager.walkNPCOut('sam', OUT), 'walked');
    assert.deepEqual([b.moves.length, w.fadeCalls.length, left(w).length, b.sprite.visible], [0, 0, 1, false]);
});

test('home room not loaded: hidden at once', async () => {
    const w = world();
    const b = walker(w);
    delete w.rooms.hall;
    assert.equal(await w.manager.walkNPCOut('sam', OUT), 'instant');
    assert.deepEqual([b.moves.length, w.fadeCalls.length], [0, 0]);
});

test('asked mid walk-in: goes on to the tile, then steps off', async () => {
    const w = world();
    const b = walker(w, { visible: false });
    w.manager.walkNPCIn('sam', { from: 'offscreen' });
    await settle();
    assert.equal(b.sprite.visible, true, 'walk-in shown');
    b.sprite.body.reset(100, 150);
    const n = b.moves.length;
    const p = w.manager.walkNPCOut('sam', OUT);
    assert.equal(b.moves.length, n + 1);
    assert.deepEqual([b.moves.at(-1).x, b.moves.at(-1).y], [160, 224]);
    b.arrive({ x: 160, y: 224 });
    await stepped(w, b, p, { x: 160, y: 208 });
});

for (const [name, run] of [
    ['a stall', (w) => { tick(w); w.advance(WALK_STALL_MS + 100); tick(w); }],
    ['a timeout', (w) => { w.advance(60000); tick(w); }]
]) {
    test(`${name} short of the edge: steps off from where it stands, no re-plan`, async () => {
        const w = world();
        const b = walker(w);
        const p = w.manager.walkNPCOut('sam', OUT);
        run(w);
        await stepped(w, b, p, { x: 160, y: 144 });
        assert.equal(b.moves.length, 1);
    });
}

test('a hide on camera mid step-off lets the step finish', async () => {
    const w = world();
    const b = walker(w);
    w.holdFades = true;
    const p = w.manager.walkNPCOut('sam', OUT);
    b.arrive({ x: 160, y: 224 });
    assert.equal(w.manager.cancelWalk('sam'), 'fading');
    assert.equal(w.fadeCalls.length, 1, 'no second fade');
    w.releaseFades();
    await stepped(w, b, p, { x: 160, y: 208 });
});

test('a hide on camera while still walking to the edge leaves the walk going', async () => {
    const w = world();
    const b = walker(w);
    const p = w.manager.walkNPCOut('sam', OUT);
    assert.equal(w.manager.cancelWalk('sam'), 'fading');
    assert.equal(w.fadeCalls.length, 0);
    b.arrive({ x: 160, y: 224 });
    await stepped(w, b, p, { x: 160, y: 208 });
});

for (const how of ['ko', 'hostile']) {
    test(`${how} mid fade: back on the edge tile with its body on, not hidden`, async () => {
        const w = world();
        const b = walker(w);
        w.holdFades = true;
        const p = w.manager.walkNPCOut('sam', OUT);
        b.arrive({ x: 160, y: 224 });
        const edge = b.npcBodyPos();
        const at = { x: b.sprite.x, y: b.sprite.y };
        b.sprite.x += 0; b.sprite.y += 12;   // part way over the edge
        assert.equal(b.sprite.body.enable, false);
        w.setHostile({ isNPCKO: () => how === 'ko', isNPCHostile: () => how === 'hostile' });
        tick(w);
        assert.equal(await p, how);
        assert.equal(b.sprite.body.enable, true);
        assert.deepEqual([b.sprite.x, b.sprite.y, b.npcBodyPos()], [at.x, at.y, edge]);
        assert.equal(b.sprite.visible, true);
        if (how === 'hostile') assert.deepEqual([b.homePosition.x, b.homePosition.y], [edge.x, edge.y]);
    });
}

test('walkIn.face: turns that way, idle, on arrival; without it the direction is left alone', async () => {
    for (const face of ['south', undefined]) {
        const w = world();
        const b = walker(w, { visible: false });
        const p = w.manager.walkNPCIn('sam', { from: 'dock', face });
        await settle();
        b.arrive({ x: 160, y: 160 });
        await p;
        assert.equal(b.direction, face ? 'down' : undefined);
        assert.equal(b.anims.includes('idle:down'), !!face, b.anims.join(' '));
    }
});
