// Screen light on faces (systems/atmosphere/screen-light.js): who a lit screen tints (near, facing or in front),
// who it doesn't (behind, across the room), darkness from the ambient, screens off, and the tinted copy of the person.
// Run with: node test/js/atmosphere-screen-light.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { rooms: {} };
const S = await import('../../public/break_escape/js/systems/atmosphere/screen-light.js');
const { faceWeight, dimFactor, litScreens, screenLightOptions, rescan, screenLightEffect: fx } = S;

test('options: defaults and clamps', () => {
    assert.deepEqual(screenLightOptions(true), { strength: 0.45, reach: 64 });
    assert.deepEqual(screenLightOptions({ strength: 9, reach: 0 }), { strength: 0.6, reach: 32 });
});

test('faceWeight: in front and facing is full; facing from behind counts; behind facing away and far away get nothing', () => {
    const R = 64;
    assert.ok(faceWeight(100, 100, 100, 130, 'up', R) > 0.7);                    // in front, facing it
    assert.ok(faceWeight(100, 100, 100, 130, 'down', R) > 0);                    // in front, back to it: a little
    assert.ok(faceWeight(100, 100, 100, 130, 'up', R) > faceWeight(100, 100, 100, 130, 'down', R));
    assert.ok(faceWeight(100, 100, 100, 70, 'down', R) > 0);                     // at the desk behind it, facing it
    assert.equal(faceWeight(100, 100, 100, 70, 'up', R), 0);                     // behind it, facing away
    assert.equal(faceWeight(100, 100, 100, 70, 'left', R), 0);                   // behind it, side on
    assert.equal(faceWeight(100, 100, 100, 300, 'up', R), 0);                    // across the room
    assert.ok(faceWeight(100, 100, 100, 110, 'up', R) > faceWeight(100, 100, 100, 150, 'up', R), 'falls off');
});

test('dimFactor: dark room full, lit office none, smooth between', () => {
    assert.equal(dimFactor(0x4a5060), 1);
    assert.equal(dimFactor(0xc4cad8), 0);
    const mid = dimFactor(0x7a7f88);
    assert.ok(mid > 0 && mid < 1);
    assert.equal(dimFactor(undefined), 0);
});

const screenObj = (x, y, extra = {}) => ({ active: true, visible: true, getCenter: (o) => { o.x = x; o.y = y; return o; }, ...extra });
const emitter = (obj, def, extra = {}) => ({ obj, def: { effect: 'screen', color: 0x9fd4ff, intensity: 0.65, offsetY: 6, ...def }, leds: [], ...extra });

test('litScreens: plain lit screens only (not indicators, LED racks, other effects, switched off or hidden)', () => {
    const ls = { emitters: [
        emitter(screenObj(100, 100), {}),
        emitter(screenObj(1, 1), {}, { indicator: true }),
        emitter(screenObj(2, 2), {}, { leds: [1] }),
        emitter(screenObj(3, 3), { effect: 'fire' }),
        emitter(screenObj(4, 4), { intensity: 0 }),
        emitter(screenObj(5, 5, { visible: false }), {}),
    ] };
    const out = litScreens(ls);
    assert.equal(out.length, 1);
    assert.deepEqual([out[0].x, out[0].y, out[0].k], [100, 106, 1]);
});

test('a player standing against the desk, facing the screen, is lit (face north of the glow, feet in front)', () => {
    // The glow centre is at y 106; an 80 px sprite centred at y 112 has its face and its centre north of it,
    // its feet (the physics body, y 138..148) in front of it
    const ls = { emitters: [emitter(screenObj(100, 100), {})], drawAmbient: 0x4a5060 };
    const st = fx.build('r', true);
    rescan(st, ls, [[person(100, 100, { direction: 'up', displayHeight: 80, body: { x: 92, y: 138, width: 16, height: 10 } }), true]]);
    assert.equal(st.recs.length, 1);
    assert.ok(st.recs[0].target > 0.7, `in front and facing: ${st.recs[0].target}`);
});

test('someone well behind the screen, facing it, gets some light but clearly less than someone at the desk', () => {
    const back = faceWeight(100, 100, 100, 50, 'down', 96), desk = faceWeight(100, 100, 100, 137, 'up', 96);
    assert.ok(back > 0.05 && back < 0.4, `behind: ${back}`);
    assert.ok(desk > 0.85 && desk > back * 2.5, `desk ${desk} vs behind ${back}`);
});

test('the light is cooled towards blue, so warm hair does not turn yellow', () => {
    const c = S.coolColor(0x9fd4ff);
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    assert.ok(b >= 200 && r < b / 2 && g < b, c.toString(16));
});

const person = (x, y, extra = {}) => ({ x, y, displayHeight: 48, active: true, visible: true, alpha: 1, ...extra });

function glowCtx() {
    const made = [];
    const image = () => {
        const o = { visible: true, alpha: 1, depth: 0, made: true };
        const set = (m, fn) => { o[m] = (...a) => { fn(...a); return o; }; };
        set('setVisible', (v) => { o.visible = v; }); set('setAlpha', (v) => { o.alpha = v; }); set('setDepth', (v) => { o.depth = v; });
        set('setBlendMode', (v) => { o.blend = v; }); set('setTexture', (k, f) => { o.key = k; o.frame = f; o.crop = null; });
        set('setCrop', (...c) => { o.crop = c; }); set('setTint', (c) => { o.tint = c; }); set('setTintFill', (c) => { o.fill = c; });
        set('setOrigin', (x, y) => { o.origin = [x, y]; }); set('setScale', (x, y) => { o.scale = [x, y]; });
        set('setFlipX', (v) => { o.flipX = v; }); set('setFlipY', (v) => { o.flipY = v; }); set('setRotation', (v) => { o.rotation = v; }); set('setPosition', (x, y) => { o.x = x; o.y = y; });
        o.destroy = () => {};
        made.push(o);
        return o;
    };
    return { made, ctx: { roomId: 'r', scene: { add: { image } }, track: () => true } };
}
const sprite = (x, y, extra = {}) => person(x, y, { texture: { key: 'npc_a' }, frame: { name: 'idle_north_0', width: 80, height: 80 },
    originX: 0.5, originY: 0.5, scaleX: 1, scaleY: 1, depth: y + 0.5, ...extra });

test('the person is lit, never the wall: a tinted copy of their own sprite, no light-map pool', () => {
    assert.equal(fx.light, undefined, 'nothing is drawn on the light map round the face');
    const { made, ctx } = glowCtx();
    const st = fx.build('r', true, ctx);
    assert.equal(made.length, 12, 'copies made at build: a body and a head image for at most six people');
    assert.ok(made.every(m => m.visible === false && m.blend === 1), 'hidden, added');
    const scr = emitter(screenObj(100, 100), {});
    const ls = { emitters: [scr], drawAmbient: 0x4a5060 };
    window.lightingSystem = { rooms: new Map([['r', ls]]) };
    const near = sprite(100, 150, { direction: 'up', flipX: true });
    window.rooms = { r: { npcSprites: [] } };
    window.player = near; window.currentPlayerRoom = 'r';
    const rooms = new Map([['r', { state: st, ctx }]]);
    const alphas = [];
    for (let i = 0; i < 40; i++) { fx.update(i * 33, 33, rooms); const g = made.find(m => m.visible); if (g) alphas.push(g.alpha); }
    const g = made.find(m => m.visible);
    assert.ok(g, 'a copy shows');
    assert.deepEqual([g.key, g.frame, g.x, g.y, g.flipX], ['npc_a', 'idle_north_0', 100, 150, true], 'same frame, place and flip');
    assert.ok(g.depth > near.depth && g.depth < near.depth + 0.01, 'just above the person');
    assert.deepEqual(g.crop, [0, 0, 80, Math.round(80 * 0.62)], 'head and body only');
    assert.equal(g.tint, S.coolColor(0x9fd4ff));
    assert.ok(alphas[0] < alphas.at(-1) && alphas.at(-1) <= 0.45, `eases in: ${alphas[0]}..${alphas.at(-1)}`);
    near.x = 120; fx.update(0, 33, rooms);
    assert.equal(g.x, 120, 'follows the person');
    // Lights come up: the copy hides
    ls.drawAmbient = 0xc4cad8; fx.update(0, 33, rooms);
    assert.equal(made.some(m => m.visible), false);
    // Screen off: eased out and dropped
    ls.drawAmbient = 0x4a5060; scr.def.intensity = 0;
    for (let i = 0; i < 80; i++) fx.update(0, 33, rooms);
    assert.equal(st.recs.length, 0);
    assert.equal(made.some(m => m.visible), false);
    delete window.lightingSystem;
    delete window.player;
});

/** A player at a lit screen, faded in. `run()` advances one frame; `shown()` lists the visible images. */
function lit(extra = {}) {
    const { made, ctx } = glowCtx();
    const listeners = [];
    ctx.scene.events = {
        on: (name, f) => listeners.push([name, f]),
        off: (name, f) => { const i = listeners.findIndex(l => l[0] === name && l[1] === f); if (i >= 0) listeners.splice(i, 1); },
    };
    window.lightingSystem = { rooms: new Map([['r', { emitters: [emitter(screenObj(100, 100), {})], drawAmbient: 0x4a5060 }]]) };
    window.rooms = { r: { npcSprites: [] } };
    window.player = sprite(100, 150, { direction: 'up', ...extra });
    window.currentPlayerRoom = 'r';
    const st = fx.build('r', true, ctx);
    const rooms = new Map([['r', { state: st, ctx }]]);
    const post = () => { for (const [name, f] of listeners) if (name === 'postupdate') f(); };
    const run = (n = 1) => { for (let i = 0; i < n; i++) { fx.update(i * 33, 33, rooms); post(); } };
    run(40);
    return { st, ctx, made, listeners, run, post, shown: () => made.filter(m => m.visible) };
}
const done = () => { delete window.lightingSystem; delete window.player; delete window.seating; };

test('a sprite sheet swapped while lit re-textures and re-crops the copy', () => {
    const t = lit();
    window.player.texture = { key: 'npc_b' };
    window.player.frame = { name: 'walk_north_3', width: 48, height: 48 };
    t.run();
    const [g] = t.shown();
    assert.deepEqual([g.key, g.frame], ['npc_b', 'walk_north_3']);
    assert.deepEqual(g.crop, [0, 0, 48, Math.round(48 * 0.62)]);
    done();
});

test('a person removed while lit takes the copy with them', () => {
    const t = lit();
    assert.equal(t.shown().length, 1);
    Object.assign(window.player, { active: false, visible: false, texture: undefined, frame: undefined });
    t.post();
    assert.equal(t.shown().length, 0, 'gone at once');
    t.run(40);
    assert.equal(t.st.recs.length, 0);
    done();
});

test('the copy is placed after positions are written, follows alpha, rotation and flips, and stops listening', () => {
    const t = lit();
    const [g] = t.shown();
    const full = g.alpha;
    Object.assign(window.player, { x: 103, y: 152, depth: 152.5, alpha: 0.5, rotation: 0.3, flipY: true });
    t.post();                                                   // postupdate only: no effect update
    assert.deepEqual([g.x, g.y, g.rotation, g.flipY], [103, 152, 0.3, true]);
    assert.ok(Math.abs(g.alpha - full * 0.5) < 1e-6, `alpha ${g.alpha}`);
    assert.ok(Math.abs(g.depth - 152.502) < 1e-9, 'above the breathing image at +0.001');
    fx.destroy('r', t.st, t.ctx);
    assert.equal(t.listeners.length, 0);
    done();
});

test('head and shoulders down 1px: a second image moves with them, the rows below stay', () => {
    const t = lit();
    window.player.breathCut = 37;
    t.run();
    const [body, head] = t.shown();
    assert.deepEqual([body.y, body.crop], [150, [0, 38, 80, 12]]);
    assert.deepEqual([head.y, head.crop, head.depth, head.alpha], [151, [0, 0, 80, 37], body.depth, body.alpha]);
    window.player.breathCut = null;
    t.run();
    assert.equal(t.shown().length, 1);
    assert.deepEqual(body.crop, [0, 0, 80, 50]);
    done();
});

test('a seated player is lit from the seat sprite, and standing up hands the copy back', () => {
    const t = lit({ body: { x: 92, y: 138, width: 16, height: 10 } });
    const seat = sprite(60, 100, { originX: 0, originY: 0, depth: 150.01, texture: { key: 'hero' }, frame: { name: 'sit_north_frame_000', width: 80, height: 80 } });
    window.player.visible = false;
    window.seating = { playerFigure: () => seat };
    t.run(40);
    assert.equal(t.shown().length, 1);
    const [g] = t.shown();
    assert.deepEqual([g.key, g.frame, g.x, g.y, g.origin], ['hero', 'sit_north_frame_000', 60, 100, [0, 0]]);
    assert.equal(t.st.recs.length, 1);
    assert.ok(t.st.recs[0].target > 0.7, 'weighed from the hidden player\'s feet');
    Object.assign(seat, { active: false, visible: false });      // standUp destroys the seat sprite
    window.seating = { playerFigure: () => null };
    window.player.visible = true;
    t.run();
    assert.equal(t.shown().length, 1);
    assert.deepEqual([g.key, g.x, g.y], ['npc_a', 100, 150]);
    assert.equal(t.st.recs.length, 1);
    done();
});

test('update: no lighting state for the room means no records; a lit room with nobody glowing skips the scan', () => {
    const st = fx.build('r', true);
    st.recs.push({ spr: person(0, 0), cur: 0.5, target: 1, color: 0 });
    window.lightingSystem = { rooms: new Map() };
    fx.update(0, 500, new Map([['r', { state: st, ctx: { roomId: 'r' } }]]));
    assert.equal(st.recs.length, 0);
    let read = 0;
    window.lightingSystem.rooms.set('r', { drawAmbient: 0xc4cad8, get emitters() { read++; return []; } });
    fx.update(0, 500, new Map([['r', { state: st, ctx: { roomId: 'r' } }]]));
    assert.equal(read, 0);
    delete window.lightingSystem;
});

test('update finds NPCs in the room and the player only when the player is in it', () => {
    const ls = { emitters: [emitter(screenObj(100, 100), {})], drawAmbient: 0x303540 };
    window.lightingSystem = { rooms: new Map([['r', ls]]) };
    const npc = person(100, 150, { npcId: 'n1' });
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'up' }) };
    window.rooms.r = { npcSprites: [npc] };
    window.player = person(110, 150, { direction: 'up' });
    window.currentPlayerRoom = 'elsewhere';
    const st = fx.build('r', true);
    fx.update(0, 500, new Map([['r', { state: st, ctx: { roomId: 'r' } }]]));
    assert.deepEqual(st.recs.map(r => r.spr), [npc]);
    window.currentPlayerRoom = 'r';
    fx.update(0, 500, new Map([['r', { state: st, ctx: { roomId: 'r' } }]]));
    assert.equal(st.recs.length, 2);
    delete window.lightingSystem;
});

test('a visitor at a screen is tinted; someone who has left the room is not', () => {
    const ls = { emitters: [emitter(screenObj(100, 100), {})], drawAmbient: 0x303540 };
    window.lightingSystem = { rooms: new Map([['r', ls]]) };
    const visitor = person(100, 150, { npcId: 'visitor' }), gone = person(110, 150, { npcId: 'leaver' });
    window.rooms = { r: { npcSprites: [gone] }, other: { npcSprites: [visitor] } };
    window.npcBehaviorManager = { getBehavior: (id) => ({ direction: 'up', roomId: id === 'visitor' ? 'r' : 'other' }) };
    window.currentPlayerRoom = 'elsewhere';
    const st = fx.build('r', true);
    fx.update(0, 500, new Map([['r', { state: st, ctx: { roomId: 'r' } }]]));
    assert.deepEqual(st.recs.map(r => r.spr), [visitor]);
    delete window.lightingSystem;
});

test('the fade takes the same time at 60 and 120 Hz', () => {
    const ls = { emitters: [emitter(screenObj(100, 100), {})], drawAmbient: 0x303540 };
    window.lightingSystem = { rooms: new Map([['r', ls]]) };
    window.npcBehaviorManager = { getBehavior: () => ({ direction: 'up' }) };
    window.rooms = { r: { npcSprites: [person(100, 150, { npcId: 'n' })] } };
    window.currentPlayerRoom = 'elsewhere';
    const curAfter = (hz, ms) => {
        const st = fx.build('r', true);
        const rooms = new Map([['r', { state: st, ctx: { roomId: 'r' } }]]);
        for (let i = 0; i < Math.round(ms * hz / 1000); i++) {
            fx.update(i * 1000 / hz, 1000 / hz, rooms);
        }
        return st.recs[0].cur / st.recs[0].target;
    };
    const slow = curAfter(60, 300), fast = curAfter(120, 300);
    assert.ok(Math.abs(slow - fast) < 0.02, `${slow} vs ${fast}`);
    assert.ok(slow > 0.5 && slow < 0.9, `still easing: ${slow}`);
    delete window.lightingSystem;
});

test('registered as a cheap effect', async () => {
    const { registry } = await import('../../public/break_escape/js/systems/atmosphere/registry.js');
    const e = registry.listEffects().find(x => x.id === 'screenLight');
    assert.ok(e && e.cheap);
});
