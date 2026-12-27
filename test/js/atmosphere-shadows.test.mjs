// Drop shadows (systems/atmosphere/shadows.js): placement maths, skipped kinds, the room cap, alpha following
// behindWallK, depth under the light map, and a clean destroy.
// Run with: node test/js/atmosphere-shadows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry, TICK_MS } from '../../public/break_escape/js/systems/atmosphere/registry.js';
import {
    dropShadowsEffect, bucketFor, shadowHeight, shadowMask, propFootprint, charFootprint, charPaddingBottom, shadowAlpha, shadowDepth,
    propWantsShadow, SHADOW_CAP, PROP_CAP, DEFAULT_ALPHA,
} from '../../public/break_escape/js/systems/atmosphere/shadows.js';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

const prop = (o = {}) => ({ x: 64, y: 96, displayWidth: 32, displayHeight: 48, originX: 0, originY: 0, depth: 144.5, scene: {}, active: true, visible: true, alpha: 1, texture: { key: 'crate' }, ...o });

function fakeImage(log) {
    const img = {
        x: 0, y: 0, depth: 0, alpha: 1, visible: true, destroyed: false,
        setOrigin() { return this; }, setDepth(d) { this.depth = d; return this; }, setAlpha(a) { this.alpha = a; return this; },
        setVisible(v) { this.visible = v; return this; }, setPosition(x, y) { this.x = x; this.y = y; return this; },
        destroy() { this.destroyed = true; },
    };
    log.images.push(img);
    return img;
}

// seats: npcId -> chair its behaviour has taken (behavior._seat.chair); the test may change it between ticks
function world({ objects = {}, npcSprites = [], player = null, current = 'a', seats = {} } = {}) {
    const log = { images: [], textures: new Set(), created: [] };
    const scene = {
        textures: {
            exists: (k) => log.textures.has(k),
            remove: (k) => log.textures.delete(k),
            createCanvas: (k, w, h) => {
                log.textures.add(k); log.created.push({ k, w, h });
                return { getContext: () => ({ fillRect() {}, set fillStyle(v) {} }), refresh() {}, setFilter() {} };
            },
        },
        add: { image: (x, y) => fakeImage(log).setPosition(x, y) },
        cameras: { main: { worldView: { x: 0, y: 0, right: 640, bottom: 480 } } },
    };
    const rooms = { a: { map: { widthInPixels: 320, heightInPixels: 320 }, position: { x: 0, y: 0 }, objects, npcSprites } };
    globalThis.window = {
        rooms, player, currentPlayerRoom: current,
        npcBehaviorManager: { getBehavior: (id) => ({ _seat: seats[id] ? { chair: seats[id] } : null }) },
    };
    const scenario = { atmosphere: { dropShadows: true } };
    const reg = createRegistry({
        governor: { warmupFrames: 0 },
        deps: {
            getScenario: () => scenario, getScene: () => scene, getRooms: () => rooms,
            getView: () => scene.cameras.main.worldView, getCurrentRoom: () => current, isDormant: () => false, joinMates: () => [],
            dispatcher: () => ({ on() {}, off() {} }), reducedMotion: () => false, now: () => 1e6,
        },
    });
    reg.registerEffect('dropShadows', dropShadowsEffect);
    return { reg, log, scene, rooms };
}
const tick = (reg, t = 1000) => reg.update(t, TICK_MS + 1);
const npcOf = (id, o = {}) => ({ npcId: id, x: 100, y: 200, displayHeight: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true, ...o });

test('bucketFor snaps to the nearest generated width and shadowHeight is 12 at 32', () => {
    assert.equal(bucketFor(30), 32);
    assert.equal(bucketFor(5), 16);
    assert.equal(bucketFor(500), 96);
    assert.equal(shadowHeight(32), 12);
});

test('shadowMask: solid centre, clear corners, only three drawn steps', () => {
    const w = 32, h = 12, m = shadowMask(w, h);
    assert.equal(m[6 * w + 16], 1);
    assert.equal(m[0], 0);
    assert.equal(m[(h - 1) * w + w - 1], 0);
    const drawn = m.reduce((a, b) => a + b, 0);
    assert.ok(drawn > 80 && drawn < w * h * 0.8);
});

test('propFootprint centres under the drawn rectangle and charFootprint sits on the feet row', () => {
    const f = propFootprint(prop());
    assert.deepEqual(f, { cx: 80, cy: 143, w: 32 });
    const c = charFootprint({ x: 100.4, y: 200, displayHeight: 80, originY: 0.5, isAtlas: true });
    assert.equal(c.cx, 100);
    assert.equal(c.cy, 200 + 40 - 6 - 5 + 1);
    assert.equal(c.w, 32);
    // The live player: no isAtlas, no _paddingBottom, an 18x10 body at (31, 66) on its 80px frame (player.js).
    // The legacy fallback put its shadow 2px low; the body puts it on the atlas feet row like an atlas NPC's.
    const livePlayer = { x: 100, y: 200, height: 80, displayHeight: 80, originY: 0.5, body: { offset: { x: 31, y: 66 }, height: 10 } };
    assert.equal(charPaddingBottom(livePlayer), 6);
    assert.equal(charFootprint(livePlayer).cy, 200 + 40 - 6 - 5 + 1);
    // Mounting a seat shrinks the body about its centre (seating.js): the shadow must not move
    assert.equal(charPaddingBottom({ ...livePlayer, body: { offset: { x: 34, y: 68 }, height: 6 } }), 6);
    // NPCs keep their own values: a legacy 64px one (isAtlas false, body at (23, 50)) stays at 4, a snug atlas at its padding
    assert.equal(charPaddingBottom({ height: 64, displayHeight: 64, isAtlas: false, body: { offset: { y: 50 }, height: 10 } }), 4);
    assert.equal(charPaddingBottom({ height: 80, isAtlas: true, _paddingBottom: -1, body: { offset: { y: 66 } } }), -1);
    // No body and no flags: the stock fallback, as before
    assert.equal(charPaddingBottom({ height: 80 }), 4);
});

test('shadowAlpha multiplies by behindWallK; depth is the owner minus 0.01 and under the light map', () => {
    assert.equal(shadowAlpha(0.35, { behindWallK: 0.5 }), 0.175);
    assert.equal(shadowAlpha(0.35, {}), 0.35);
    assert.equal(shadowAlpha(0.35, { behindWallK: -2 }), 0);
    assert.ok(Math.abs(shadowDepth({ depth: 200 }) - 199.99) < 1e-9);
    assert.ok(shadowDepth({ depth: LIGHT_DEPTH + 50 }) < LIGHT_DEPTH);
});

test('propWantsShadow skips wall-hung items, rugs, decals, table-top things and tiny sprites', () => {
    assert.equal(propWantsShadow(prop()), true);
    assert.equal(propWantsShadow(prop({ elevation: 20 })), false);
    assert.equal(propWantsShadow(prop({ texture: { key: 'oak_poster3' } })), false);
    assert.equal(propWantsShadow(prop({ texture: { key: 'rug_red' } })), false);
    assert.equal(propWantsShadow(prop({ scenarioData: { type: 'floor_decal_stain' } })), false);
    assert.equal(propWantsShadow(prop(), true), false);
    assert.equal(propWantsShadow(prop({ displayWidth: 8 })), false);
    assert.equal(propWantsShadow(prop({ _isNPC: true })), false);
    assert.equal(propWantsShadow(prop({ texture: { key: 'doormat' } })), false);
});

test('build makes one shadow per eligible prop, under its owner, and creates textures per width only', () => {
    const objects = { a: prop(), b: prop({ x: 200, texture: { key: 'wall_clock' } }), c: prop({ x: 120, displayWidth: 48, depth: 300 }) };
    const { reg, log } = world({ objects });
    tick(reg);
    assert.equal(log.images.length, 2);
    assert.deepEqual(log.created.map(c => c.w).sort((a, b) => a - b), [32, 48]);
    for (const img of log.images) assert.ok(img.depth < LIGHT_DEPTH);
    assert.ok(Math.abs(log.images[0].depth - 144.49) < 1e-9);
});

test('props are capped at PROP_CAP, leaving room for characters, and the room cap is 48', () => {
    const objects = {};
    for (let i = 0; i < 70; i++) objects[`o${i}`] = prop({ x: i * 4 });
    const npcs = [];
    for (let i = 0; i < 12; i++) npcs.push({ npcId: `n${i}`, x: 50 + i * 10, y: 200, displayHeight: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true });
    const { reg, log, rooms } = world({ objects, npcSprites: npcs, player: { x: 10, y: 100, displayHeight: 80, originY: 0.5, depth: 100, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true } });
    tick(reg);
    const st = reg.stateOf('dropShadows', 'a');
    assert.equal(st.props.length, PROP_CAP);
    tick(reg, 2000);
    assert.equal(st.count, SHADOW_CAP);
    assert.equal(log.images.filter(i => !i.destroyed).length, SHADOW_CAP);
    assert.ok(rooms.a);
});

test('alpha follows behindWallK for a character, and the shadow hides with a seated NPC', () => {
    const npc = { npcId: 'n1', x: 100, y: 200, displayHeight: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true, behindWallK: 0.4 };
    const chair = prop({ x: 90, y: 190, texture: { key: 'chair_office' }, seatedBy: 'n1' });
    const { reg, log } = world({ objects: { chair }, npcSprites: [npc], seats: { n1: chair } });
    tick(reg);
    tick(reg, 2000);
    const npcShadow = reg.stateOf('dropShadows', 'a').chars[0].img;
    assert.equal(npcShadow.visible, false);       // seated: the chair carries the shadow
    delete chair.seatedBy;
    tick(reg, 3000);
    assert.equal(npcShadow.visible, true);   // the behaviour still points at the chair, but it no longer lists the NPC
    assert.ok(Math.abs(npcShadow.alpha - DEFAULT_ALPHA * 0.4) < 1e-9);
    npc.behindWallK = 1;
    tick(reg, 4000);
    assert.ok(Math.abs(npcShadow.alpha - DEFAULT_ALPHA) < 1e-9);
    assert.ok(log.images.length >= 2);
});

test('a two-place sofa: NPCs in _places (seatedBy full or not) lose their shadow; a standing one keeps it', () => {
    const sofa = prop({ x: 90, y: 190, texture: { key: 'sofa_green' }, seatedBy: 'full', _places: { 0: 'n1', 1: 'n2' } });
    const npcs = [npcOf('n1'), npcOf('n2', { x: 130 }), npcOf('n3', { x: 170 })];
    const { reg } = world({ objects: { sofa }, npcSprites: npcs, seats: { n1: sofa, n2: sofa } });
    tick(reg);
    tick(reg, 2000);
    const [s1, s2, s3] = reg.stateOf('dropShadows', 'a').chars.map(c => c.img);
    assert.equal(s1.visible, false);
    assert.equal(s2.visible, false);
    assert.equal(s3.visible, true);
    delete sofa.seatedBy;
    delete sofa._places[1];                   // half full again: n1 still sits, n2 got up
    tick(reg, 3000);
    assert.equal(s1.visible, false);
    assert.equal(s2.visible, true, 'n2 is not listed any more');
});

test('a reserved swivel chair keeps the walking NPC shadowed until its behaviour has really sat', () => {
    const chair = prop({ x: 90, y: 190, texture: { key: 'chair_swivel' }, seatedBy: 'n1' });   // reserved early by the fetch
    const seats = {};
    const { reg } = world({ objects: { chair }, npcSprites: [npcOf('n1')], seats });
    tick(reg);
    tick(reg, 2000);
    const sh = reg.stateOf('dropShadows', 'a').chars[0].img;
    assert.equal(sh.visible, true, 'still walking: no _seat yet');
    seats.n1 = chair;
    tick(reg, 3000);
    assert.equal(sh.visible, false, 'seated');
});

test('a destroyed character shadow leaves the registry list, so churning NPCs never use up the cap', () => {
    const list = [];
    const { reg, log, rooms } = world({ npcSprites: list });
    let id = 0;
    for (let round = 0; round < 10; round++) {
        list.length = 0;
        for (let i = 0; i < 20; i++) list.push(npcOf(`n${id++}`, { x: 20 + i * 6 }));
        tick(reg, 1000 + round * 100);
    }
    const st = reg.stateOf('dropShadows', 'a');
    assert.ok(st.chars.length <= 20);
    assert.ok(reg.spriteCount('a') <= 48, `registry holds ${reg.spriteCount('a')}`);
    assert.equal(reg.spriteCount('a'), st.chars.length + st.props.length + (st.player ? 1 : 0));
    assert.equal(st.chars.length, 20, 'the newest crowd still got shadows');
    assert.ok(log.images.filter(i => i.destroyed).length >= 180);
    assert.ok(rooms.a);
});

test('a prop flush against the back wall (ellipse above floor row 64) gets no shadow; one lower down does', () => {
    const flush = prop({ x: 40, y: 40, displayHeight: 40 });          // bottom 80, ellipse top 80-1-6 = 73: still floor
    const tight = prop({ x: 100, y: 20, displayHeight: 40 });         // bottom 60, ellipse top 53: on the wall
    const low = prop({ x: 160, y: 150 });
    const { reg } = world({ objects: { flush, tight, low } });
    tick(reg);
    const owners = reg.stateOf('dropShadows', 'a').props.map(p => p.owner);
    assert.deepEqual(owners, [flush, low]);
});

test('the player gets one shadow in their own room; seated or knocked out hides it', () => {
    const player = { x: 100, y: 200, displayHeight: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true };
    const { reg } = world({ player });
    tick(reg);
    tick(reg, 2000);
    const rec = reg.stateOf('dropShadows', 'a').player;
    assert.ok(rec && rec.img.visible);
    player.isSeated = true;
    tick(reg, 3000);
    assert.equal(rec.img.visible, false);
    player.isSeated = false;
    window.playerHealth = { isKO: () => true };
    tick(reg, 4000);
    assert.equal(rec.img.visible, false);
});

test('the player hidden under a gun-only pose frame keeps the shadow; hidden otherwise or seated does not', () => {
    const player = { x: 100, y: 200, displayHeight: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true };
    const { reg } = world({ player });
    tick(reg);
    tick(reg, 2000);
    const rec = reg.stateOf('dropShadows', 'a').player;
    Object.assign(player, { visible: false, hiddenForPose: true });
    tick(reg, 3000);
    assert.equal(rec.img.visible, true);
    player.isSeated = true;
    tick(reg, 4000);
    assert.equal(rec.img.visible, false);
    Object.assign(player, { isSeated: false, hiddenForPose: false });
    tick(reg, 5000);
    assert.equal(rec.img.visible, false);
});

test('a character off screen is hidden and not moved; props with alpha 0 hide', () => {
    const npc = { npcId: 'n1', x: 5000, y: 200, displayHeight: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true };
    const p = prop();
    const { reg } = world({ objects: { p }, npcSprites: [npc] });
    tick(reg);
    tick(reg, 2000);
    assert.equal(reg.stateOf('dropShadows', 'a').chars[0].img.visible, false);
    p.alpha = 0;
    tick(reg, 3000);
    assert.equal(reg.stateOf('dropShadows', 'a').props[0].img.visible, false);
});

test('destroying the instance (level off) removes every sprite and texture', () => {
    const { reg, log } = world({ objects: { a: prop(), b: prop({ x: 150, displayWidth: 64 }) } });
    tick(reg);
    assert.equal(reg.activeCount(), 1);
    assert.ok(log.textures.size >= 2);
    reg.setLevel('off');
    assert.equal(reg.activeCount(), 0);
    assert.equal(log.textures.size, 0);
    assert.ok(log.images.every(i => i.destroyed));
});

test('config: props false builds no prop shadows, alpha clamps to 0.6 and defaults to 0.35', () => {
    const w1 = world({ objects: { a: prop() } });
    w1.reg.registerEffect('dropShadows', dropShadowsEffect);
    const state = dropShadowsEffect.build('a', { props: false }, { scene: w1.scene, track: () => true, trackTexture: (k) => k });
    assert.equal(state.props.length, 0);
    const s2 = dropShadowsEffect.build('a', { alpha: 5 }, { scene: w1.scene, track: () => true, trackTexture: (k) => k });
    assert.equal(s2.alpha, 0.6);
    const s3 = dropShadowsEffect.build('a', {}, { scene: w1.scene, track: () => true, trackTexture: (k) => k });
    assert.equal(s3.alpha, DEFAULT_ALPHA);
});
