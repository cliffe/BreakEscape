// Drop shadows (systems/atmosphere/shadows.js): placement maths, skipped kinds, the room cap, alpha following
// behindWallK, depth under the light map, and a clean destroy.
// Run with: node test/js/atmosphere-shadows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRegistry, TICK_MS } from '../../public/break_escape/js/systems/atmosphere/registry.js';
import {
    dropShadowsEffect, bucketFor, shadowHeight, shadowMask, propFootprint, charFootprint, charPaddingBottom, shadowAlpha, shadowDepth,
    propWantsShadow, SHADOW_CAP, PROP_CAP, DEFAULT_ALPHA,
    styleOf, smoothShadowAlpha, shapedShadowAlpha, shapedFootprint, isWideFurniture, roomLights, lightSig, lightLean,
    SHAPED_SIDE, SHAPED_UP, LEAN_MAX, LIGHT_WEAKEN, LIGHT_SHORTEN, LIT_STRENGTH, DARK_FLOOR_BOOST,
    lampOn, lightsForProp, darkFloorBoost, floorLuma, fitLean, baseWidth,
    LEAN_DOWN_MAX, TALL_BASE_WIDTH, PERSON_LEAN_X, PERSON_LEAN_Y, DARK_ROOM_K, LIT_ALPHA_MAX,
    PERSON_LEAN_GAIN, TELEPORT_PX, baseTilt, finishOf, FINISHES, DEFAULT_FINISH, shadowTextureKey, checkerMask, FEET_LIFT, LARGE_FEET_LIFT, LEGACY_FEET_DROP, PERSON_FLOOR_NUDGE, personRow,
} from '../../public/break_escape/js/systems/atmosphere/shadows.js';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

const prop = (o = {}) => ({ x: 64, y: 96, displayWidth: 32, displayHeight: 48, originX: 0, originY: 0, depth: 144.5, scene: {}, active: true, visible: true, alpha: 1, texture: { key: 'crate' }, ...o });

function fakeImage(log) {
    const img = {
        x: 0, y: 0, depth: 0, alpha: 1, visible: true, destroyed: false,
        setOrigin() { return this; }, setDepth(d) { this.depth = d; return this; }, setAlpha(a) { this.alpha = a; return this; },
        setVisible(v) { this.visible = v; return this; }, setPosition(x, y) { this.x = x; this.y = y; return this; },
        setScale(x, y) { this.scaleX = x; this.scaleY = y; return this; },
        setTexture(k) { this.texKey = k; return this; },
        destroy() { this.destroyed = true; },
    };
    log.images.push(img);
    return img;
}

// The scene's events: listeners run in the order they were added, as Phaser's do
function emitter() {
    const map = new Map();
    const of = (e) => map.get(e) || [];
    return {
        on(e, fn) { map.set(e, [...of(e), fn]); },
        off(e, fn) { map.set(e, of(e).filter(f => f !== fn)); },
        emit(e) { for (const fn of of(e)) fn(); },
        count: (e) => of(e).length,
    };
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
        events: emitter(),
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
    assert.equal(c.cy, 200 + 40 - 6 - 5 - FEET_LIFT);
    assert.equal(c.w, 32);
    // The live player: no isAtlas, no _paddingBottom, an 18x10 body at (31, 66) on its 80px frame (player.js).
    // The legacy fallback put its shadow 2px low; the body puts it on the atlas feet row like an atlas NPC's.
    const livePlayer = { x: 100, y: 200, height: 80, displayHeight: 80, originY: 0.5, body: { offset: { x: 31, y: 66 }, height: 10 } };
    assert.equal(charPaddingBottom(livePlayer), 6);
    assert.equal(charFootprint(livePlayer).cy, 200 + 40 - 6 - 5 - FEET_LIFT);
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

test('config: skip drops props whose texture key starts with a listed prefix, and only those', () => {
    const desk = prop({ texture: { key: 'reception_table1' } });
    assert.equal(propWantsShadow(desk, false, ['reception_table']), false);
    assert.equal(propWantsShadow(prop({ texture: { key: 'smalldesk2' } }), false, ['reception_table', 'smalldesk']), false);
    assert.equal(propWantsShadow(desk, false, ['table']), true);          // a prefix, not a substring
    assert.equal(propWantsShadow(desk, false, ['', 7, null]), true);      // junk entries skip nothing
    assert.equal(propWantsShadow(desk, false, 'reception_table'), true);  // not a list: ignored
    const w1 = world({ objects: { a: desk, b: prop({ x: 200 }) } });
    w1.reg.registerEffect('dropShadows', dropShadowsEffect);
    const st = dropShadowsEffect.build('a', { skip: ['reception_table'] }, { scene: w1.scene, track: () => true, trackTexture: (k) => k });
    assert.deepEqual(st.props.map(p => p.owner.texture.key), ['crate']);
});

test('styles: dither is the default; smooth alpha is a continuous soft oval as dark overall as the dither', () => {
    assert.equal(styleOf(undefined), 'dither');
    assert.equal(styleOf({ style: 'lit' }), 'lit');
    assert.equal(styleOf({ style: 'blur' }), 'dither');
    const w = 32, h = 12, a = smoothShadowAlpha(w, h), m = shadowMask(w, h);
    assert.ok(a[6 * w + 16] > 0.99);
    assert.equal(a[0], 0);
    assert.ok(new Set(Array.from(a, v => Math.round(v * 100))).size > 20);   // a gradient, not three steps
    const sum = (arr) => arr.reduce((x, y) => x + y, 0);
    const ratio = sum(a) / sum(m);
    assert.ok(ratio > 0.75 && ratio < 1.25, `coverage ratio ${ratio}`);
});

test('shaped: the base band is darkest on the base line, fades below it and past the sides', () => {
    const w = 64, down = 6, tw = w + 2 * SHAPED_SIDE, a = shapedShadowAlpha(w, down);
    assert.equal(a.length, tw * (SHAPED_UP + down));
    const at = (x, y) => a[y * tw + x];
    const mid = tw / 2;
    assert.ok(at(mid, SHAPED_UP) > 0.9);
    assert.ok(at(mid, SHAPED_UP + down - 1) < 0.15);
    assert.ok(at(mid, SHAPED_UP + 2) < at(mid, SHAPED_UP));
    assert.ok(at(0, SHAPED_UP) < 0.1);
    assert.ok(at(SHAPED_SIDE + 4, SHAPED_UP) > 0.9);   // full just inside the sprite's edge
    const f = shapedFootprint(prop({ displayWidth: 96, displayHeight: 64 }));
    assert.deepEqual(f, { cx: 112, cy: 159, w: 96, down: 12 });
});

test('isWideFurniture: desks, sofas and cabinets take a band; plants, chairs and small things keep the oval', () => {
    assert.equal(isWideFurniture(prop({ texture: { key: 'desk_office' }, displayWidth: 96 })), true);
    assert.equal(isWideFurniture(prop({ texture: { key: 'sofa_blue' }, displayWidth: 64 })), true);
    assert.equal(isWideFurniture(prop({ texture: { key: 'filing_cabinet' }, displayWidth: 32 })), true);
    assert.equal(isWideFurniture(prop({ texture: { key: 'crate' }, displayWidth: 64 })), true);
    assert.equal(isWideFurniture(prop({ texture: { key: 'crate' }, displayWidth: 32 })), false);
    assert.equal(isWideFurniture(prop({ texture: { key: 'plant_large' }, displayWidth: 64 })), false);
    assert.equal(isWideFurniture(prop({ texture: { key: 'office_chair' }, displayWidth: 48 })), false);
});

test('lightLean: no lean right under a light, weaker inside a pool, leaning away off-centre, capped', () => {
    const lights = [{ x: 100, y: 100, radius: 100, strength: 1 }];
    const under = lightLean(100, 100, lights);
    assert.deepEqual([under.dx, under.dy], [0, 0]);
    assert.ok(Math.abs(under.k - (1 - LIGHT_WEAKEN)) < 1e-9);
    const below = lightLean(100, 150, lights);
    assert.ok(below.dy > 0 && below.dx === 0);
    assert.ok(below.k > under.k && below.k < 1);
    const far = lightLean(400, 400, lights);
    assert.deepEqual(far, { k: 1, s: 1, dx: 0, dy: 0 });
    assert.ok(Math.abs(under.s - (1 - LIGHT_SHORTEN)) < 1e-9, 'short right under a light');
    const many = lightLean(150, 150, [lights[0], lights[0], lights[0], lights[0]]);
    assert.ok(Math.hypot(many.dx, many.dy) <= LEAN_MAX + 1);
    assert.ok(many.k >= 1 - LIGHT_WEAKEN - 1e-9);
});

test('roomLights and lightSig read lighting.js room state: panels by level, extra lights by the room switch', () => {
    const ls = { on: true, level: 1, panels: [{ x: 1, y: 2, radius: 100, level: 1 }, { x: 5, y: 5, radius: 100, level: 0 }], extraLights: [{ x: 9, y: 9, radius: 60, intensity: 0.8, switched: true }] };
    assert.deepEqual(roomLights(ls), [{ x: 1, y: 2, radius: 100, strength: 1 }, { x: 9, y: 9, radius: 60, strength: 0.8 }]);
    const off = { ...ls, on: false, level: 0, panels: ls.panels.map(p => ({ ...p, level: 0 })) };
    assert.deepEqual(roomLights(off), []);
    assert.notEqual(lightSig(ls), lightSig(off));
    assert.equal(lightSig({ ...ls, level: 0.97 }), lightSig(ls));   // small fades do not re-place
    assert.deepEqual(roomLights(null), []);
});

test('style shaped: a desk gets a band texture, a plant a smooth oval; a dither room takes the player\'s finish', () => {
    const objects = { desk: prop({ texture: { key: 'desk' }, displayWidth: 96, displayHeight: 64 }), plant: prop({ x: 200, texture: { key: 'plant' } }) };
    const w1 = world({ objects });
    const ctx = { scene: w1.scene, track: () => true, trackTexture: (k) => k };
    const st = dropShadowsEffect.build('a', { style: 'shaped' }, ctx);
    assert.equal(st.props.length, 2);
    const keys = w1.log.created.map(c => c.k);
    assert.ok(keys.includes('atmo_shadow_a_b96x12'), keys.join());
    assert.ok(keys.includes('atmo_shadow_a_s32'), keys.join());
    const w2 = world({ objects });
    dropShadowsEffect.build('a', {}, { scene: w2.scene, track: () => true, trackTexture: (k) => k });
    assert.deepEqual(w2.log.created.map(c => c.k).sort(), ['atmo_shadow_a_s32', 'atmo_shadow_a_s96']);   // gradient by default
    const w3 = world({ objects });
    globalThis.window.beShadowStyle = 'checkered';
    dropShadowsEffect.build('a', {}, { scene: w3.scene, track: () => true, trackTexture: (k) => k });
    assert.deepEqual(w3.log.created.map(c => c.k).sort(), ['atmo_shadow_a_32', 'atmo_shadow_a_96']);   // the old dither
});

test('finish: gradient unless checkered is asked for; keys differ by finish and keep the atmo_shadow_ prefix', () => {
    assert.equal(DEFAULT_FINISH, 'gradient');
    assert.deepEqual(FINISHES, ['gradient', 'checkered']);
    assert.equal(finishOf({}), 'gradient');
    assert.equal(finishOf({ beShadowStyle: 'checkered' }), 'checkered');
    assert.equal(finishOf({ beShadowStyle: 'dither' }), 'gradient');
    assert.equal(finishOf(null), 'gradient');
    const keys = [shadowTextureKey('r', 32, 'gradient'), shadowTextureKey('r', 32, 'checkered'),
        shadowTextureKey('r', 48, 'gradient', 'band', 8), shadowTextureKey('r', 48, 'checkered', 'band', 8)];
    assert.equal(new Set(keys).size, 4);
    for (const k of keys) assert.ok(k.startsWith('atmo_shadow_r_'), k);
});

test('checkerMask: three steps by alpha, and the band in checkered keeps its solid base line', () => {
    const m = checkerMask(Float32Array.from([1, 0.7, 0.5, 0.5, 0.2, 0.2, 0.05, 0]), 2, 4);
    assert.deepEqual([...m], [1, 1, 0, 1, 1, 0, 0, 0]);   // (0,1) and (1,1) are one checker apart
    const w = 48, down = 8, tw = w + 2 * SHAPED_SIDE, th = SHAPED_UP + down;
    const band = checkerMask(shapedShadowAlpha(w, down), tw, th);
    const base = band.slice(SHAPED_UP * tw, (SHAPED_UP + 1) * tw);
    assert.equal(base[tw / 2], 1);
    assert.equal(band[(th - 1) * tw + tw / 2], 0);   // clear at the end of the fall-off
});

test('finish switch: every shadow swaps texture on the next tick, without a rebuild or a move', () => {
    const objects = { desk: prop({ texture: { key: 'desk' }, displayWidth: 96, displayHeight: 64 }), crate: prop({ x: 200 }) };
    const player = { x: 150, y: 200, displayHeight: 80, height: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true };
    const w1 = world({ objects, player });
    globalThis.window.beShadowStyle = 'gradient';
    w1.reg.loadScenario?.({ atmosphere: { dropShadows: { style: 'shaped' } } });
    const ctx = { scene: w1.scene, track: () => true, trackTexture: (k) => k, untrack() {} };
    const st = dropShadowsEffect.build('a', { style: 'shaped' }, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    dropShadowsEffect.update(1000, 34, rooms);
    assert.ok(st.player, 'player shadow made');
    const before = [...st.props.map(p => [p.img.x, p.img.y, p.img.texKey]), [st.player.img.texKey]];
    assert.deepEqual(before.map(b => b.at(-1)), [undefined, undefined, undefined]);   // made with their first texture
    const made = w1.log.created.length;
    globalThis.window.beShadowStyle = 'checkered';
    dropShadowsEffect.update(1034, 34, rooms);
    assert.equal(st.finish, 'checkered');
    assert.deepEqual(st.props.map(p => p.img.texKey).sort(), ['atmo_shadow_a_32', 'atmo_shadow_a_bc96x12']);
    assert.equal(st.player.img.texKey, 'atmo_shadow_a_32');
    st.props.forEach((p, i) => assert.deepEqual([p.img.x, p.img.y], before[i].slice(0, 2)));
    assert.equal(w1.log.created.length, made + 2);   // two new shapes; the player's 32 oval is shared with the crate
    globalThis.window.beShadowStyle = 'gradient';
    dropShadowsEffect.update(1068, 34, rooms);
    assert.equal(w1.log.created.length, made + 2);   // back again reuses the first textures
    assert.equal(st.player.img.texKey, 'atmo_shadow_a_s32');
    dropShadowsEffect.update(1102, 34, rooms);   // no change: nothing swapped
    assert.equal(st.finish, 'gradient');
});

test('style lit: props are placed at build and re-placed only when the room lights change', () => {
    const objects = { desk: prop({ texture: { key: 'desk' }, x: 0, y: 100, displayWidth: 96, displayHeight: 64 }) };
    const w1 = world({ objects });
    const ls = { on: true, level: 1, panels: [{ x: 48, y: 140, radius: 128, level: 1 }], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, { scene: w1.scene, track: () => true, trackTexture: (k) => k });
    const p = st.props[0];
    assert.ok(p.k < 0.6, `k ${p.k}`);                 // in the pool: weaker
    assert.ok(p.img.y > 163);                         // below the light's centre: leans further down (base row 163)
    const sig = st.lightSig;
    const rooms = new Map([['a', { state: st, ctx: { scene: w1.scene, untrack() {} } }]]);
    p.img.y = -1;                                     // a marker: only a re-place moves it back
    dropShadowsEffect.update(1000, 34, rooms);
    dropShadowsEffect.update(1034, 34, rooms);
    assert.equal(p.img.y, -1);                        // lights unchanged: nothing re-placed per tick
    ls.on = false; ls.level = 0; ls.panels[0].level = 0;
    dropShadowsEffect.update(1068, 34, rooms);
    assert.notEqual(st.lightSig, sig);
    assert.equal(p.k, DARK_ROOM_K);                   // lights off: faint, full length, no lean
    assert.equal(p.img.y, 163);
});

// ---- style lit: review R1 fixes (M1 strike settle, M2 lamps, m1 back wall, dark floors) ----

const litCtx = (w) => ({ scene: w.scene, track: () => true, trackTexture: (k) => k, untrack() {} });
const runUpdate = (st, w, t) => dropShadowsEffect.update(t, 34, new Map([['a', { state: st, ctx: litCtx(w) }]]));
const lampEmitter = (obj, intensity = 0.9) => ({ obj, key: 'office-misc-lamp4', def: { lamp: true, radius: 80, intensity, effect: null, color: 0xffd9a0 } });
const lampObj = (o = {}) => ({ x: 110, y: 110, displayWidth: 16, displayHeight: 32, originX: 0.5, originY: 0.5, active: true, visible: true, texture: { key: 'office-misc-lamp4' }, ...o });

test('lit M1: a tube that strikes last re-weakens the shadow under it once it settles (no stale lights-off look)', () => {
    const crate = prop({ x: 284, y: 100 });                       // base point (300, 143), right under panel 7
    const w1 = world({ objects: { crate } });
    const panels = [];
    for (let i = 0; i < 8; i++) panels.push({ x: 20 + 40 * i, y: 140, radius: 64, level: 1, strikeAt: null });
    panels[7].level = 0; panels[7].strikeAt = 900;                // the motion sensor's last tube has not struck yet
    const ls = { on: true, level: 0.875, panels, extraLights: [] };   // mean 7/8: already in the top quarter
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    const p = st.props[0];
    const before = p.k;
    p.img.y = -1;                                                  // a marker: only a re-place moves it
    for (const [t, lvl] of [[1000, 0.7], [1034, 0.12], [1068, 1]]) {   // the strike's flashes
        panels[7].level = lvl;
        ls.level = (7 + lvl) / 8;
        runUpdate(st, w1, t);
        assert.equal(p.img.y, -1, `no re-place mid-strike (level ${lvl})`);
    }
    panels[7].strikeAt = null;                                     // settled at 1: mean 1, still the top quarter
    ls.level = 1;
    runUpdate(st, w1, 1102);
    assert.ok(p.k < before - 0.2, `k ${before} -> ${p.k}: the late tube now counts`);
    assert.ok(Math.abs(p.k - (1 - LIGHT_WEAKEN)) < 0.03);
});

test('lit M1: the reduced-motion fade also settles, and a faulty tube read inside a dip counts as lit', () => {
    const ls = { on: true, level: 0.5, panels: [{ x: 0, y: 0, radius: 64, level: 0.5, strikeAt: 10, fading: true }], extraLights: [] };
    const fading = lightSig(ls);
    assert.equal(lightSig({ ...ls, level: 0.9, panels: [{ ...ls.panels[0], level: 0.9 }] }), fading, 'holds while fading');
    assert.notEqual(lightSig({ ...ls, level: 1, panels: [{ ...ls.panels[0], level: 1, strikeAt: null }] }), fading);
    const dip = { on: true, level: 1, panels: [{ x: 0, y: 0, radius: 64, level: 0.55, faulty: true, strikeAt: null }] };
    assert.equal(roomLights(dip)[0].strength, 1);
    const off = { on: false, level: 0, panels: [{ x: 0, y: 0, radius: 64, level: 0, faulty: true, strikeAt: null }] };
    assert.deepEqual(roomLights(off), []);
});

test('lit: people\'s shadows follow the lights (weaker, shorter, leaning), and lights off gives the full shadow back', () => {
    const npc = npcOf('n1');                                       // feet point (100, 230)
    const w1 = world({ npcSprites: [npc] });
    const ls = { on: true, level: 1, panels: [{ x: 100, y: 200, radius: 128, level: 1, strikeAt: null }], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    runUpdate(st, w1, 1000);
    const img = st.chars[0].img;
    const base = DEFAULT_ALPHA * LIT_STRENGTH;
    assert.ok(img.alpha < base * 0.7, `alpha ${img.alpha}`);
    assert.ok(Math.abs(img.y - 227) <= PERSON_LEAN_Y, `stays on the boots: ${img.y}`);
    assert.ok(img.scaleY < 0.75, `scaleY ${img.scaleY}`);
    ls.on = false; ls.level = 0; ls.panels[0].level = 0;
    runUpdate(st, w1, 1034);
    assert.ok(Math.abs(img.alpha - base * DARK_ROOM_K) < 1e-9);
    runUpdate(st, w1, 1068);                                         // the lean eases back 1 px a tick
    assert.equal(img.y, 227);
    assert.equal(img.scaleY, 1);
});

test('the default style: lights lean people only; alpha, length and props are unchanged', () => {
    const npc = npcOf('n1');
    const crate = prop();
    const w1 = world({ objects: { crate }, npcSprites: [npc] });
    const ls = { on: true, level: 1, panels: [{ x: 100, y: 200, radius: 128, level: 1, strikeAt: null }, { x: 80, y: 140, radius: 128, level: 1, strikeAt: null }],
        extraLights: [], emitters: [lampEmitter(lampObj({ x: 90, y: 130 }))] };
    let reads = 0;
    globalThis.window.lightingSystem = { rooms: { get: () => { reads++; return ls; } } };
    const st = dropShadowsEffect.build('a', {}, litCtx(w1));
    runUpdate(st, w1, 1000);
    runUpdate(st, w1, 1034);
    assert.equal(st.props[0].k, 1);
    assert.deepEqual([st.props[0].img.x, st.props[0].img.y, st.props[0].img.scaleY], [80, 143, undefined]);
    const img = st.chars[0].img;
    assert.ok(Math.abs(img.alpha - DEFAULT_ALPHA) < 1e-9);
    assert.equal(img.scaleY, undefined);
    assert.ok(img.x !== 100 || img.y !== 227, `leans: ${img.x},${img.y}`);
    assert.ok(Math.abs(img.x - 100) <= PERSON_LEAN_X && Math.abs(img.y - 227) <= PERSON_LEAN_Y);
    // the signature is compared each tick; the light list is rebuilt only when it changes
    const list = st.lights;
    runUpdate(st, w1, 1068);
    assert.equal(st.lights, list);
    assert.ok(reads > 0);
});

for (const [name, ls] of [['no lighting state', null], ['a room with no lights', { on: true, level: 1, panels: [], extraLights: [] }]]) {
    test(`dither: ${name} leaves a person's shadow straight under them`, () => {
        const w1 = world({ npcSprites: [npcOf('n1')] });
        if (ls) globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
        const st = dropShadowsEffect.build('a', {}, litCtx(w1));
        runUpdate(st, w1, 1000);
        assert.deepEqual([st.chars[0].img.x, st.chars[0].img.y], [100, 227]);
    });
}

test('dither: walking past a lamp the shadow leans away, 1 px a tick, and eases back when the lights go off', () => {
    const npc = npcOf('n1', { x: 120, y: 250 });
    const w1 = world({ npcSprites: [npc] });
    w1.rooms.a.map = { widthInPixels: 1280, heightInPixels: 640 };
    w1.scene.cameras.main.worldView = { x: 0, y: 0, right: 1280, bottom: 640 };
    const ls = { on: true, level: 1, panels: [{ x: 300, y: 276, radius: 128, level: 1, strikeAt: null }], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { props: false }, litCtx(w1));
    let t = 1000;
    const step = () => { runUpdate(st, w1, t += 34); return st.chars[0].img.x - npc.x; };
    const seen = [step()];
    for (; npc.x < 500;) { npc.x += 5; seen.push(step()); }
    for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i] - seen[i - 1]) <= 1, seen.join());
    assert.ok(Math.min(...seen) <= -3 && Math.max(...seen) >= 3, seen.join());
    npc.x = 364; step(); step();                                   // a teleport goes straight to the lean
    assert.equal(step(), PERSON_LEAN_X);
    ls.on = false; ls.level = 0; ls.panels[0].level = 0;
    assert.deepEqual([step(), step()], [4, 3]);
});

test('the rule, every style: boots by frame height and sheet kind', () => {
    const feet = 200 + 40 - 6 - 5;
    const s = { x: 100, y: 200, displayHeight: 80, originY: 0.5, isAtlas: true };
    assert.equal(charFootprint(s).cy, feet - FEET_LIFT);
    assert.equal(charFootprint({ ...s, displayHeight: 96, _paddingBottom: 6 }).cy, 200 + 48 - 6 - 5 - LARGE_FEET_LIFT);
    assert.equal(charFootprint({ x: 100, y: 200, displayHeight: 64, originY: 0.5, isAtlas: false }).cy, 200 + 32 - 4 - 5 + LEGACY_FEET_DROP);
    for (const style of ['dither', 'smooth', 'shaped', 'lit']) {
        const w1 = world({ npcSprites: [npcOf('n1')] });
        const st = dropShadowsEffect.build('a', { style }, litCtx(w1));
        runUpdate(st, w1, 1000);
        assert.equal(st.chars[0].img.y, 227, style);
    }
});

test('lit M2: a lamp that is on weakens and leans a nearby chair; switching it off and on re-places it', () => {
    const chair = prop({ x: 60, y: 100, texture: { key: 'chair_office' } });   // base point (76, 147), lamp glow at (110, 110)
    const lamp = lampObj();
    const w1 = world({ objects: { chair } });
    const em = lampEmitter(lamp);
    const ls = { on: true, level: 1, panels: [], extraLights: [], emitters: [em, { obj: lamp, key: 'pc8', def: { radius: 44, intensity: 0.65, effect: 'screen', color: 1 } }] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    assert.equal(st.lights.length, 1, 'the screen is not a light for shadows');
    const p = st.props[0];
    assert.ok(p.k < 0.95 && p.k > 1 - LIGHT_WEAKEN, `k ${p.k}`);
    assert.ok(p.img.x < 76, `leans away from the lamp: ${p.img.x},${p.img.y}`);
    em.def = { ...em.def, intensity: 0 };                          // the room's emitters variant: lamp off
    runUpdate(st, w1, 1000);
    assert.equal(p.k, 1);
    assert.deepEqual([p.img.x, p.img.y, p.img.scaleY], [76, 147 - 3, 1]);   // the oval raised over the base
    em.def = { ...em.def, intensity: 0.9 };
    runUpdate(st, w1, 1034);
    assert.ok(p.k < 0.95);
    lamp.visible = false;                                          // a lamp picked up or hidden is no light
    runUpdate(st, w1, 1068);
    assert.equal(p.k, 1);
});

test('lit M2: a desk with a lamp standing on it is right under that light: pale, short, no lean', () => {
    const desk = prop({ texture: { key: 'desk' }, x: 64, y: 100, displayWidth: 96, displayHeight: 64 });  // band base (112, 163)
    const lamp = lampObj({ x: 84, y: 110 });
    desk._tableItems = new Set([lamp]);
    const w1 = world({ objects: { desk, lamp } });
    const ls = { on: false, level: 0, panels: [], extraLights: [], emitters: [lampEmitter(lamp)] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    assert.equal(st.props.length, 1, 'the lamp on the desk has no shadow of its own');
    const p = st.props[0];
    assert.deepEqual([p.img.x, p.img.y], [112, 163]);
    assert.ok(Math.abs(p.k - (1 - LIGHT_WEAKEN * 0.9) * (DARK_ROOM_K + (1 - DARK_ROOM_K) * 0.9)) < 1e-9);
    assert.ok(Math.abs(p.img.scaleY - (1 - LIGHT_SHORTEN * 0.9)) < 1e-9);
    // a lamp beside the desk (centre off its sprite, not on it) is not over it: the desk leans
    const f = { cx: 112, cy: 163 };
    const beside = roomLights({ ...ls, emitters: [lampEmitter(lampObj({ x: 204, y: 110 }))] });
    assert.equal(lightsForProp(desk, f, beside), beside);
    // a floor lamp's own shadow is right under its light too
    const own = roomLights(ls);
    assert.deepEqual([lightsForProp(lamp, { cx: 84, cy: 125 }, own)[0].x, lightsForProp(lamp, { cx: 84, cy: 125 }, own)[0].y], [84, 125]);
});

test('lampOn: only lit, shown lamps with a steady effect; indicators and screens never count', () => {
    const o = lampObj();
    assert.equal(lampOn(lampEmitter(o)), true);
    assert.equal(lampOn(lampEmitter(o, 0)), false);
    assert.equal(lampOn({ ...lampEmitter(o), indicator: true }), false);
    assert.equal(lampOn({ obj: o, def: { lamp: true, radius: 80, intensity: 0.9, effect: 'blink' } }), false);
    assert.equal(lampOn({ obj: o, def: { radius: 44, intensity: 0.65, effect: 'screen' } }), false);
    assert.equal(lampOn({ obj: { ...o, active: false }, def: lampEmitter(o).def }), false);
    assert.equal(lampOn({ obj: o, def: null }), false);
});

test('lit m1: a prop or person close to the back wall never leans up onto it', () => {
    const crate = prop({ x: 40, y: 32, displayHeight: 40 });       // base row 71, oval top 65: one px of floor to spare
    const npc = npcOf('n1', { x: 56, y: 42 });                     // feet row 71, oval centre 69: no floor to spare
    const w1 = world({ objects: { crate }, npcSprites: [npc] });
    const ls = { on: true, level: 1, panels: [{ x: 56, y: 140, radius: 128, level: 1, strikeAt: null }], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    const p = st.props[0];
    assert.equal(p.img.y, 70, 'only the spare px');          // no raise either: there is no floor above it
    assert.ok(p.k < 1);
    runUpdate(st, w1, 1000);
    assert.equal(st.chars[0].img.y, 70, 'brought down 1 px onto the floor, and never leans up from there');
    assert.equal(fitLean({ kind: 'oval', w: 32, cy: 60 }, { dx: 2, dy: -5 }, 1, 0).dy, 0, 'already on the wall: none');
});

test('lit: the lean is plain to see about half-way out of a pool, grows without a jump, and dies at the edge', () => {
    const lights = [{ x: 0, y: 0, radius: 102, strength: 1 }];
    const at = (d) => lightLean(d, 0, lights).dx;
    assert.ok(at(26) >= 3 && at(26) <= 4, `quarter ${at(26)}`);
    assert.ok(at(51) >= 3 && at(51) <= 4, `half ${at(51)}`);
    assert.ok(at(77) >= 2, `three quarters ${at(77)}`);
    for (let d = 1; d <= 120; d++) assert.ok(Math.abs(at(d) - at(d - 1)) <= 1, `jump at ${d}`);
    assert.equal(at(101), 0);
    assert.equal(lightLean(0, 0, [{ ...lights[0], x: -50 }, { ...lights[0], x: 50 }]).dx, 0, 'two equal lights: none');
});

test('lit: a leaning shadow stays on the base: up or down is trimmed by its shape', () => {
    const far = (dy) => ({ dx: 6, dy });
    for (const w of [16, 24, 32, 48]) {
        for (const sy of [0.65, 0.8, 1]) {
            const half = shadowHeight(w) / 2;
            for (const dy of [-6, 6]) {
                const got = fitLean({ kind: 'oval', w, cy: 200 }, far(dy), sy, 0);
                assert.ok(Math.abs(got.dy) <= 0.775 * half * sy, `oval ${w} ${sy}: ${got.dy}`);   // the base stays covered
                assert.ok(got.dy <= LEAN_DOWN_MAX, `down ${got.dy}`);
                assert.equal(got.dx, 6);
            }
        }
    }
    const band = { kind: 'band', w: 96, down: 12, cy: 200 };
    assert.equal(fitLean(band, far(6), 0.8, 0).dy, 3);
    assert.equal(fitLean(band, far(-6), 0.8, 0).dy, -4);
});

test('lit: a tall plant is sized by its pot, not its leaves; other styles and wide things are unchanged', () => {
    const plant = () => prop({ texture: { key: 'plant-large13' }, displayWidth: 42, displayHeight: 88 });
    assert.equal(baseWidth(plant()), TALL_BASE_WIDTH);
    assert.equal(baseWidth({ ...plant(), body: { width: 20 } }), 20);
    assert.equal(baseWidth(prop({ texture: { key: 'server_rack' }, displayWidth: 32, displayHeight: 64 })), 32);
    assert.equal(baseWidth(prop({ texture: { key: 'plant' }, displayWidth: 32, displayHeight: 32 })), 32);
    for (const [style, key] of [['lit', 'atmo_shadow_a_s24'], ['shaped', 'atmo_shadow_a_s48'], ['dither', 'atmo_shadow_a_s48']]) {
        const w1 = world({ objects: { plant: plant() } });
        dropShadowsEffect.build('a', { style }, litCtx(w1));
        assert.deepEqual(w1.log.created.map(c => c.k), [key], style);
    }
});

test('lit: a dark floor (read once at build) makes shadows a little stronger; pale floors and other styles are unchanged', () => {
    assert.equal(darkFloorBoost(null), 1);
    assert.equal(darkFloorBoost(0.6), 1);
    assert.ok(Math.abs(darkFloorBoost(0.1) - (1 + DARK_FLOOR_BOOST)) < 1e-9);
    assert.ok(darkFloorBoost(0.3) > 1 && darkFloorBoost(0.3) < 1 + DARK_FLOOR_BOOST);
    let gets = 0;
    // as the real tilesets: they have cut-out frames besides '__BASE', so a call without the frame finds nothing
    const shade = (v) => ({
        getPixel: (x, y, key, frame) => { gets++; return frame === '__BASE' ? { red: v, green: v, blue: v, alpha: 255 } : null; },
    });
    const tileset = { image: { key: 'floor_ts' }, tileWidth: 32, tileHeight: 32, getTileTextureCoordinates: () => ({ x: 0, y: 0 }) };
    const points = [];
    const floorLayer = { layer: { name: 'room' }, getTileAtWorldXY: (x, y) => { points.push([x, y]); return { index: 3, tileset }; } };
    const wallsLayer = { layer: { name: 'walls' }, getTileAtWorldXY: () => assert.fail('the walls layer is never sampled') };
    const room = { map: { widthInPixels: 320, heightInPixels: 320 }, position: { x: 0, y: 0 }, layers: { pale_room_walls_1: wallsLayer, pale_room_room_2: floorLayer } };
    assert.ok(Math.abs(floorLuma(room, shade(40)) - 40 / 255) < 1e-6);
    assert.equal(gets, 12);
    for (const [x, y] of points) assert.ok(x > 32 && x < 288 && y > 64 && y < 288, `on the walkable floor: ${x},${y}`);
    // read once and kept on the room; a replaced floor layer is read again
    assert.ok(Math.abs(floorLuma(room, shade(200)) - 40 / 255) < 1e-6);
    assert.equal(gets, 12);
    room.layers.pale_room_room_2 = { ...floorLayer };
    assert.ok(Math.abs(floorLuma(room, shade(200)) - 200 / 255) < 1e-6);
    assert.equal(gets, 24);
    assert.equal(floorLuma({ ...room, layers: {} }, shade(40)), null);
    assert.equal(floorLuma({ ...room, shadowFloorLuma: null }, {}), null);
    // build: lit on dark stone is stronger (capped at 0.6); the default style never samples the floor
    const w1 = world();
    Object.assign(w1.rooms.a, { layers: { a_room_1: { ...floorLayer } } });
    w1.scene.textures.getPixel = shade(30).getPixel;
    gets = 0;
    const plain = dropShadowsEffect.build('a', {}, litCtx(w1));
    assert.equal(gets, 0);
    assert.equal(plain.alpha, DEFAULT_ALPHA);
    const lit = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    assert.equal(gets, 12);
    dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    assert.equal(gets, 12, 'a rebuild does not read the pixels again');
    assert.ok(lit.alpha > DEFAULT_ALPHA * LIT_STRENGTH && lit.alpha <= LIT_ALPHA_MAX, `alpha ${lit.alpha}`);
});

test('lighting.js marks its lamp emitters lamp: true (style lit finds lamps by it)', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/lighting.js', import.meta.url), 'utf8');
    assert.match(src, /\{ re: \/\(lamp\)\/,[^}]*\blamp: true\b[^}]*\}/);
});

test('lit: a prop that moves gets a fresh shadow for where it now stands', () => {
    const crate = prop({ x: 40, y: 92 });                          // base point (56, 139), right under the panel
    const w1 = world({ objects: { crate } });
    const ls = { on: true, level: 1, panels: [{ x: 56, y: 140, radius: 128, level: 1, strikeAt: null }], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const ctx = litCtx(w1);
    const st = dropShadowsEffect.build('a', { style: 'lit' }, ctx);
    const step = (t) => dropShadowsEffect.update(t, TICK_MS, new Map([['a', { state: st, ctx }]]));
    step(1000);
    const img = st.props[0].img;
    const under = { k: img.alpha, s: img.scaleY, x: img.x };
    crate.x = 120;                                                 // 80 px to the right, further from the light
    step(2000);
    assert.ok(img.x > 120 + 16, `leans away to the right: ${img.x}`);
    assert.ok(img.alpha > under.k, 'darker out of the pool');
    assert.ok(img.scaleY > under.s, 'longer out of the pool');
});

// The size of a real object sprite, from its PNG header
const sizeOf = (key) => {
    const png = readFileSync(new URL(`../../public/break_escape/assets/objects/${key}.png`, import.meta.url));
    return { displayWidth: png.readUInt32BE(16), displayHeight: png.readUInt32BE(20) };
};
const real = (key, o = {}) => prop({ texture: { key }, ...sizeOf(key), ...o });

test('lit: the real plant sprites are sized by the pot and centred on it; small plants and lamps are as before', () => {
    // pot columns (left, right) in each PNG's bottom 10 rows
    for (const [key, left, right] of [['plant-large11-top-ani1', 23, 42], ['plant-large12-top-ani1', 25, 44], ['plant-large13-top-ani1', 23, 44]]) {
        const plant = real(key, { x: 100, y: 100 });
        assert.equal(baseWidth(plant), TALL_BASE_WIDTH, key);
        const w1 = world({ objects: { plant } });
        const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
        assert.deepEqual(w1.log.created.map(c => c.k), ['atmo_shadow_a_s24'], key);
        const x = st.props[0].img.x - 100;
        assert.ok(x - 12 < left && x + 12 > right, `${key}: shadow ${x - 12}..${x + 12} shows both sides of pot ${left}..${right}`);
    }
    for (const key of ['office-misc-smallplant', 'office-misc-smallplant5', 'plant-flat-pot2', 'plant-large4', 'office-misc-lamp', 'bankers_lamp1', 'lamp-stand3']) {
        assert.equal(baseWidth(real(key)), sizeOf(key).displayWidth, key);
    }
    // a table with a lamp on it and a stick stand are not leafy: unchanged
    for (const key of ['eh_lodge_reading_table_lamp', 'eh_lodge_stick_stand']) assert.equal(baseWidth(real(key)), sizeOf(key).displayWidth, key);
});

test("lit: standing boots sit in the middle of a person's shadow, at build and on the move, however it leans", () => {
    // Where the boots are in the 80 px frame (first and one past the last row), idle front, back and side views of
    // female_security_guard_v2, male_office_worker_v2, female_hacker_hood_v2, amy_clarke, alf_rudd and agent_hax
    const boots = [[63, 67], [64, 68], [65, 69]];
    const npc = npcOf('n1', { x: 100, y: 200, height: 80 });
    const top = npc.y - 40;
    const w1 = world({ npcSprites: [npc] });
    const ls = { on: true, level: 1, panels: [], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const ctx = litCtx(w1);
    const st = dropShadowsEffect.build('a', { style: 'lit', props: false }, ctx);
    const step = (t) => dropShadowsEffect.update(t, TICK_MS, new Map([['a', { state: st, ctx }]]));
    step(1000);
    const img = st.chars[0].img;
    for (const [from, to] of boots) assert.ok(Math.abs(img.y - top - (from + to) / 2) <= 2, `centre row ${img.y - top}, boots ${from}..${to}`);
    assert.equal(img.y, charFootprint(npc).cy, 'build and update agree');
    for (const sy of [1 - LIGHT_SHORTEN, 1]) {
        for (const dy of [-LEAN_MAX, LEAN_MAX]) {
            const got = fitLean({ kind: 'person', ...charFootprint(npc, 'lit') }, { dx: LEAN_MAX, dy }, sy, 0);
            assert.deepEqual(got, { dx: PERSON_LEAN_X, dy: Math.sign(dy) * PERSON_LEAN_Y });
        }
    }
    assert.ok(11 + PERSON_LEAN_X <= 16, 'the outer boot edge, 11 px off centre, is still within the 32 px oval at the full lean');
});

test("lit: a prop's base sits inside its oval, past any blank rows under the art; plants are not raised", () => {
    const place = (p, textures) => {
        const w1 = world({ objects: { p } });
        Object.assign(w1.scene.textures, textures);
        return dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1)).props[0].img;
    };
    for (const key of ['bin8', 'eh_lodge_stick_stand', 'chair-red-1']) {
        const p = real(key, { x: 100, y: 100 });
        const img = place(p);
        const bottom = p.y + p.displayHeight;
        const half = shadowHeight(bucketFor(p.displayWidth)) / 2;
        assert.ok(img.y <= bottom - 2 && img.y + half >= bottom + 2, `${key}: centre ${img.y}, base ${bottom}, half ${half}`);
    }
    // wheelchair-rotate1.png has 7 blank rows under its wheels
    const chair = real('wheelchair-rotate1', { x: 100, y: 100 });
    chair.frame = { name: '__BASE', width: chair.displayWidth, height: chair.displayHeight };
    const art = chair.displayHeight - 7;
    let reads = 0;
    const textures = { getPixelAlpha: (x, y) => { reads++; return y < art ? 255 : 0; } };
    const img = place(chair, textures);
    assert.equal(img.y, 100 + art - 1 - 4, 'raised past the blank rows, then a quarter of its 18 px oval');
    const once = reads;
    place(chair, textures);
    assert.ok(reads >= once, 'a new textures manager reads again');
    const plant = real('plant-large11-top-ani1', { x: 100, y: 100 });
    assert.equal(place(plant).y, 100 + plant.displayHeight - 1);
});

test("lit: about 1.4 times as dark as before, on pale, mid and dark floors, and never solid", () => {
    const at = (luma, level = 1) => {
        const w1 = world();
        if (luma !== null) {
            const tileset = { image: { key: 'f' }, tileWidth: 32, tileHeight: 32, getTileTextureCoordinates: () => ({ x: 0, y: 0 }) };
            w1.rooms.a.layers = { a_room_1: { layer: { name: 'room' }, getTileAtWorldXY: () => ({ index: 3, tileset }) } };
            w1.scene.textures.getPixel = () => ({ red: luma * 255, green: luma * 255, blue: luma * 255, alpha: 255 });
        }
        return dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1)).alpha;
    };
    const times = (got, before) => assert.ok(got / before >= 1.35 && got / before <= 1.5, `${before} -> ${got}`);
    times(at(0.8), 0.49);                                   // pale
    times(at(0.45), 0.49);                                  // mid
    times(at(0.1), 0.6);                                    // dark: was boosted to 0.637 and clamped
    times(at(0.8) * (1 - LIGHT_WEAKEN), 0.49 * (1 - LIGHT_WEAKEN));   // in a full pool
    assert.ok(at(0.1) <= LIT_ALPHA_MAX && LIT_ALPHA_MAX < 0.9);
});

test('lit: switching the lights off leaves a faint full-length shadow; a lit pool is paler and shorter than outside it', () => {
    const crate = real('bin8', { x: 100, y: 150 });
    const npc = npcOf('n1', { x: 250, y: 200 });
    const w1 = world({ objects: { crate }, npcSprites: [npc] });
    const ls = { on: true, level: 1, panels: [], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    runUpdate(st, w1, 1000);
    const lit = [st.props[0].img.alpha, st.chars[0].img.alpha];
    ls.on = false; ls.level = 0;
    runUpdate(st, w1, 1034);
    for (const [i, img] of [st.props[0].img, st.chars[0].img].entries()) {
        assert.ok(Math.abs(img.alpha - lit[i] * DARK_ROOM_K) < 1e-9, `off ${img.alpha}, on ${lit[i]}`);
    }
    assert.equal(st.props[0].img.scaleY, 1);
    ls.on = true; ls.level = 1;
    runUpdate(st, w1, 1068);
    assert.ok(Math.abs(st.chars[0].img.alpha - lit[1]) < 1e-9, 'back on');
});

test('lit: a card, note or paper lying on the floor gets no oval; other styles and standing things keep theirs', () => {
    const flat = () => ({
        card: real('lw_guest_card'), note: real('found_note_paper', { x: 100 }), keys: real('keycard', { x: 140 }),
        typed: real('notes2', { x: 180, scenarioData: { type: 'notes' } }), box: real('lw_card_index1', { x: 220 }),
    });
    for (const [style, n] of [['lit', 1], ['shaped', 5], ['dither', 5]]) {
        const st = dropShadowsEffect.build('a', { style }, litCtx(world({ objects: flat() })));
        assert.equal(st.props.length, n, style);
    }
});

for (const style of ['dither', 'lit']) {
    test(`${style}: a person who moves between ticks has the shadow under them in the same frame`, () => {
        const npc = npcOf('n1');
        const player = { x: 60, y: 150, displayHeight: 80, originY: 0.5, depth: 170, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true };
        const { reg, log, scene } = world({ npcSprites: [npc], player });
        scene.events.on('postupdate', () => {   // Arcade's copy, subscribed on the scene's START, ahead of any effect
            for (const s of [npc, player]) { s.x += s.vx || 0; s.y += s.vy || 0; s.depth += s.vy || 0; }
        });
        reg.registerEffect('dropShadows', { ...dropShadowsEffect, build: (id, cfg, ctx) => dropShadowsEffect.build(id, { ...cfg, style }, ctx) });
        tick(reg);
        tick(reg, 2000);
        const st = reg.stateOf('dropShadows', 'a');
        const recs = [st.chars[0], st.player];
        const before = recs.map(r => ({ x: r.img.x, y: r.img.y, a: r.img.alpha }));
        npc.vx = 3; npc.vy = 2.6; player.vx = -2.4; player.vy = 0;
        scene.events.emit('postupdate');
        for (const [i, r] of recs.entries()) {
            const s = r.owner, f = charFootprint(s, style);
            assert.deepEqual([r.img.x, r.img.y], [f.cx, f.cy], 'under the sprite, with no lights to lean it');
            assert.ok(Math.abs(r.img.depth - shadowDepth(s)) < 1e-9);
            assert.equal(r.img.alpha, before[i].a);
        }
        assert.notEqual(recs[0].img.y, before[0].y);
        assert.ok(log.images.length === 2);
    });
}

test('lit: between ticks the shadow keeps the lean the tick gave it', () => {
    const npc = npcOf('n1');
    const w = world({ npcSprites: [npc] });
    window.lightingSystem = { rooms: new Map([['a', { on: true, level: 1, panels: [{ x: 60, y: 200, radius: 96, level: 1 }] }]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w));
    runUpdate(st, w, 1000);
    const { img } = st.chars[0];
    const off = [img.x - npc.x, img.y - npc.y];
    assert.notEqual(off[0], 0, 'leaning');
    npc.x += 4; npc.y += 3;
    w.scene.events.emit('postupdate');
    assert.deepEqual([img.x - npc.x, img.y - npc.y], off);
    delete window.lightingSystem;
});

test('the frame listener goes with its instance (level off, room change, shutdown) and never doubles', () => {
    const { reg, scene, rooms } = world({ npcSprites: [npcOf('n1')] });
    const n = () => [scene.events.count('postupdate'), scene.events.count('shutdown')];
    tick(reg);
    tick(reg, 2000);
    assert.deepEqual(n(), [1, 1]);
    reg.setLevel('off');
    assert.deepEqual(n(), [0, 0]);
    reg.setLevel('full');
    tick(reg, 3000);
    assert.deepEqual(n(), [1, 1], 'rebuilt once');
    const a = rooms.a;
    delete rooms.a;
    window.currentPlayerRoom = null;
    reg.update(4000, TICK_MS + 1, []);
    assert.deepEqual(n(), [0, 0], 'room left');
    rooms.a = a;
    reg.update(5000, TICK_MS + 1, ['a']);
    assert.deepEqual(n(), [1, 1]);
    scene.events.emit('shutdown');
    assert.deepEqual(n(), [0, 0]);
    reg.destroyAll();
    assert.deepEqual(n(), [0, 0]);
});

test('between ticks a hidden shadow stays hidden and unmoved: hidden sprite, seated, knocked out, off screen', () => {
    const chair = prop({ x: 90, y: 190, texture: { key: 'chair_office' }, seatedBy: 'seat' });
    const npcs = [npcOf('seat'), npcOf('gone', { visible: false }), npcOf('ko', { x: 140 }), npcOf('far', { x: 2000 })];
    const { reg, scene } = world({ objects: { chair }, npcSprites: npcs, seats: { seat: chair } });
    window.npcHostileSystem = { isNPCKO: (id) => id === 'ko' };
    tick(reg);
    tick(reg, 2000);
    const imgs = reg.stateOf('dropShadows', 'a').chars.map(c => c.img);
    const at = imgs.map(i => [i.x, i.y]);
    for (const s of npcs) { s.x += 5; s.y += 5; }
    scene.events.emit('postupdate');
    assert.deepEqual(imgs.map(i => i.visible), [false, false, false, false]);
    assert.deepEqual(imgs.map(i => [i.x, i.y]), at);
});

// ---- FIX8: people's lean steps, angled furniture, side walls ----

const WIDE = { widthInPixels: 1280, heightInPixels: 640 };
function walkWorld(panels, start, extra = {}) {
    const npc = npcOf('n1', { x: start, y: 250, ...extra });
    const w = world({ npcSprites: [npc] });
    w.rooms.a.map = WIDE;
    w.scene.cameras.main.worldView = { x: 0, y: 0, right: 1280, bottom: 640 };
    const ls = { on: true, level: 1, panels, extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit', props: false }, litCtx(w));
    let t = 1000;
    const step = () => {
        runUpdate(st, w, t += 34);
        const img = st.chars[0].img;
        return [img.x - Math.round(npc.x), img.y - charFootprint(npc, 'lit').cy];
    };
    return { npc, w, ls, st, step };
}
const panel = (x, y = 276, radius = 128) => ({ x, y, radius, level: 1, strikeAt: null });

for (const [name, panels] of [['one pool', [panel(300)]], ['two overlapping pools', [panel(300), panel(460)]], ['two small pools', [panel(300, 246, 64), panel(380, 246, 64)]]]) {
    test(`lit FIX8: walking across ${name}, the lean changes by at most 1 px a tick and passes through zero`, () => {
        const { npc, step } = walkWorld(panels, 120);
        let last = step();
        const seen = [last[0]];
        for (; npc.x < 640; ) {
            npc.x += 5;
            const now = step();
            assert.ok(Math.abs(now[0] - last[0]) <= 1 && Math.abs(now[1] - last[1]) <= 1, `jump at ${npc.x}: ${last} -> ${now}`);
            assert.ok(Math.abs(now[0]) <= PERSON_LEAN_X && Math.abs(now[1]) <= PERSON_LEAN_Y);
            seen.push(now[0]);
            last = now;
        }
        assert.ok(Math.min(...seen) <= -3 && Math.max(...seen) >= 3 && seen.includes(0), seen.join());
        assert.equal(seen[0], 0, 'outside the pool');
        assert.equal(seen.at(-1), 0);
    });
}

test("a person's lean clamps each axis by itself: the vertical part never eats the sideways one", () => {
    const l = { x: 0, y: 0, radius: 128, strength: 1 };
    const lights = [l, l, l];                                       // strong enough for the combined cap to bite
    const fit = (lean) => fitLean({ kind: 'person', w: 32, cy: 500 }, lean, 1, 0);
    assert.equal(fit(lightLean(45, 45, lights, PERSON_LEAN_GAIN)).dx, 4, 'the combined cap (props) shortens both');
    assert.deepEqual(fit(lightLean(45, 45, lights, PERSON_LEAN_GAIN, {}, Infinity)), { dx: PERSON_LEAN_X, dy: PERSON_LEAN_Y });
    assert.equal(PERSON_LEAN_Y, 1);
});

test("at the top of a room a person's oval comes down onto the floor, 3 px at most, placed and between ticks", () => {
    assert.equal(PERSON_FLOOR_NUDGE, 3);
    assert.deepEqual([57, 67, 69, 70, 90].map(r => personRow(r, 0)), [60, 70, 70, 70, 90]);
    assert.equal(personRow(167, 100), 170);
    const npc = npcOf('n1', { x: 56, y: 40 });                      // feet row 69, oval row 67
    const w1 = world({ npcSprites: [npc] });
    const ls = { on: true, level: 1, panels: [{ x: 56, y: 140, radius: 128, level: 1, strikeAt: null }], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { props: false }, litCtx(w1));
    runUpdate(st, w1, 1000);
    const img = st.chars[0].img;
    assert.equal(img.y, 70);
    for (const dy of [1, 1, 1, 1, -2]) {                            // walking across the limit: the frame agrees with the tick
        npc.y += dy;
        w1.scene.events.emit('postupdate');
        assert.equal(img.y, Math.round(personRow(npc.y + 27, 0)), `frame at ${npc.y}`);
    }
    delete window.lightingSystem;
});

test('lit FIX8: one full light leans a person 5 px at 1/4, 1/2 and 3/4 of its radius, none under it, 1 px up or down', () => {
    const lights = [{ x: 0, y: 0, radius: 128, strength: 1 }];
    const at = (x, y) => fitLean({ kind: 'person', w: 32, cy: 500 }, lightLean(x, y, lights, PERSON_LEAN_GAIN), 1, 0);
    assert.deepEqual([at(0, 0).dx, at(32, 0).dx, at(64, 0).dx, at(96, 0).dx, at(-64, 0).dx], [0, 5, 5, 5, -5]);
    assert.deepEqual([at(0, 64).dy, at(0, -64).dy], [PERSON_LEAN_Y, -PERSON_LEAN_Y]);
});

test('lit FIX8: first showing and a teleport go straight to the lean; a light change eases there', () => {
    const { npc, ls, step } = walkWorld([panel(300)], 364);
    assert.equal(step()[0], 5, 'first placement');
    npc.x = 364 - 2 * 64;
    assert.ok(2 * 64 > TELEPORT_PX);
    assert.equal(step()[0], -5, 'teleport');
    npc.x += 4;
    assert.equal(step()[0], -5);
    ls.on = false; ls.level = 0; ls.panels[0].level = 0;
    assert.deepEqual([step()[0], step()[0], step()[0]], [-4, -3, -2], 'no-lights room eases back');
    step(); step();
    assert.deepEqual(step(), [0, 0]);
    // hidden and shown again: no easing from a stale offset
    ls.on = true; ls.level = 1; ls.panels[0].level = 1;
    npc.visible = false; step(); npc.visible = true;
    assert.equal(step()[0], -5);
});

test('lit FIX8: a room with no lights never leans; between ticks the eased offset is kept', () => {
    const { npc, w, step } = walkWorld([], 200);
    for (let i = 0; i < 5; i++) { npc.x += 5; assert.deepEqual(step(), [0, 0]); }
    delete window.lightingSystem;
    const b = walkWorld([panel(300)], 360);
    b.step();
    b.npc.x -= 30;
    const off = b.step();
    b.npc.x += 3; b.w.scene.events.emit('postupdate');
    assert.equal(b.st.chars[0].img.x - b.npc.x, off[0]);
});

test('lit FIX8: a prop at 1/4, 1/2 and 3/4 of a pool leans at least 2 px', () => {
    const lights = [{ x: 0, y: 0, radius: 128, strength: 1 }];
    for (const d of [32, 64, 96]) {
        assert.ok(lightLean(d, 0, lights).dx >= 2, `${d}`);
        assert.ok(lightLean(-d, 0, lights).dx <= -2, `${-d}`);
    }
});

// Art for baseTilt: `bottomOf(column)` is the lowest drawn row of each column
const art = (w1, o, bottomOf) => {
    const p = prop({ ...o, frame: { name: '__BASE', width: o.displayWidth, height: o.displayHeight } });
    if (w1) w1.scene.textures.getPixelAlpha = (x, y) => (y <= bottomOf(x) ? 255 : 0);
    return p;
};

test('lit FIX8: angled furniture takes an oval half-way up its slope, level furniture keeps its band', () => {
    const cot = { x: 100, y: 100, displayWidth: 48, displayHeight: 40, texture: { key: 'camp_bed_x' }, scenarioData: { type: 'camp_bed' } };
    for (const [name, bottomOf, style, kind, y] of [
        ['slope', (x) => Math.round(18 + x * 21 / 47), 'lit', 's48', 100 + 39 - 8],
        ['legs at both ends', (x) => (x < 4 || x > 43 ? 39 : 20), 'lit', 'b48x8', 139],
        ['slope, other style', (x) => Math.round(18 + x * 21 / 47), 'shaped', 'b48x8', 139],
    ]) {
        const objects = {};
        const w1 = world({ objects });
        objects.cot = art(w1, cot, bottomOf);
        const st = dropShadowsEffect.build('a', { style }, litCtx(w1));
        assert.deepEqual(w1.log.created.map(c => c.k), [`atmo_shadow_a_${kind}`], name);
        assert.ok(Math.abs(st.props[0].img.y - y) <= 4, `${name}: ${st.props[0].img.y}`);
        assert.ok(st.props[0].img.y <= 139, name);
    }
    const w1 = world();
    assert.equal(baseTilt(art(w1, cot, () => 39), w1.scene.textures), 0);
});

test('lit FIX8: a prop by a side wall keeps its shadow on the floor; others and other styles are unchanged', () => {
    // the floor of a 320 px room runs 32..288
    const objects = {
        right: prop({ x: 276, texture: { key: 'bin_x' }, displayWidth: 18, displayHeight: 20 }),
        left: prop({ x: 28, texture: { key: 'crate' } }),
        mid: prop({ x: 100 }),
        desk: prop({ x: 200, texture: { key: 'desk' }, displayWidth: 96, displayHeight: 64 }),
    };
    const w1 = world({ objects });
    const ls = { on: true, level: 1, panels: [panel(150, 140)], extraLights: [] };
    globalThis.window.lightingSystem = { rooms: new Map([['a', ls]]) };
    const st = dropShadowsEffect.build('a', { style: 'lit' }, litCtx(w1));
    const widths = [16, 32, 32, 102];
    for (const [i, p] of st.props.entries()) {
        const half = widths[i] * p.img.scaleX / 2;
        assert.ok(p.img.x - half >= 32 - 1e-9 && p.img.x + half <= 288 + 1e-9, `${i}: ${p.img.x} +- ${half}`);
        assert.ok(p.img.scaleX >= 0.5);
    }
    assert.equal(st.props[2].img.scaleX, 1);
    delete window.lightingSystem;
    const w2 = world({ objects });
    const plain = dropShadowsEffect.build('a', { style: 'shaped' }, litCtx(w2));
    assert.equal(plain.props[0].img.x, 285);
    assert.equal(plain.props[0].img.scaleX, undefined);
});

const withPlayer = () => ({ x: 150, y: 200, displayHeight: 80, height: 80, originY: 0.5, depth: 220, scene: {}, active: true, visible: true, alpha: 1, isAtlas: true });
const finishCtx = (w1) => ({ scene: w1.scene, track: () => true, trackTexture: (k) => k, untrack() {} });

test('lit, checkered: the dither is never scaled and stays off the side walls; soft takes the lit scale back', () => {
    const objects = { crate: prop({ x: 26, y: 96 }) };   // over the left side wall, under a light
    const w1 = world({ objects, player: withPlayer() });
    const light = { x: 90, y: 150, radius: 128, level: 1 };
    globalThis.window.lightingSystem = { rooms: new Map([['a', { on: true, level: 1, panels: [light, { x: 150, y: 215, radius: 128, level: 1 }], extraLights: [] }]]) };
    globalThis.window.beShadowStyle = 'gradient';
    const ctx = finishCtx(w1);
    const st = dropShadowsEffect.build('a', { style: 'lit' }, ctx);
    const rooms = new Map([['a', { state: st, ctx }]]);
    dropShadowsEffect.update(1000, 34, rooms);
    const soft = [st.props[0].img.scaleX, st.props[0].img.scaleY, st.player.img.scaleY];
    assert.ok(soft.every(v => v < 1), `soft scales ${soft}`);
    const unscaled = () => {
        for (const img of [st.props[0].img, st.player.img]) assert.deepEqual([img.scaleX, img.scaleY], [1, 1]);
        assert.ok(st.props[0].img.x - 16 >= st.xMin, `x ${st.props[0].img.x}`);
    };
    globalThis.window.beShadowStyle = 'checkered';
    dropShadowsEffect.redraw(rooms);   // the paused menu: no tick
    unscaled();
    dropShadowsEffect.update(1034, 34, rooms);
    unscaled();
    globalThis.window.beShadowStyle = 'gradient';
    dropShadowsEffect.redraw(rooms);
    assert.deepEqual([st.props[0].img.scaleX, st.props[0].img.scaleY, st.player.img.scaleY], soft);
});

test('finish switch: the player\'s room and rooms on screen swap at once, an off-screen room when next shown', () => {
    const w1 = world({ objects: { crate: prop() } });
    w1.rooms.far = { ...w1.rooms.a, position: { x: 2000, y: 0 }, objects: { crate: prop({ x: 2064 }) } };
    globalThis.window.beShadowStyle = 'gradient';
    const rooms = new Map(['a', 'far'].map(id => { const ctx = finishCtx(w1); return [id, { state: dropShadowsEffect.build(id, {}, ctx), ctx }]; }));
    const far = rooms.get('far').state;
    globalThis.window.beShadowStyle = 'checkered';
    const made = w1.log.created.length;
    dropShadowsEffect.redraw(rooms);
    assert.equal(rooms.get('a').state.finish, 'checkered');
    assert.equal(far.finish, 'gradient');
    assert.equal(w1.log.created.length, made + 1);
    dropShadowsEffect.update(1000, 34, rooms);
    assert.equal(far.finish, 'gradient', 'still off screen');
    w1.scene.cameras.main.worldView = { x: 1900, y: 0, right: 2540, bottom: 480 };
    dropShadowsEffect.update(1034, 34, rooms);
    assert.equal(far.props[0].img.texKey, 'atmo_shadow_far_32');
});

test('a settings change redraws through the registry, without a tick', () => {
    const w1 = world({ objects: { crate: prop() } });
    globalThis.window.beShadowStyle = 'gradient';
    tick(w1.reg);
    const img = w1.log.images[0];
    globalThis.window.beShadowStyle = 'checkered';
    w1.reg.redraw();
    assert.equal(img.texKey, 'atmo_shadow_a_32');
    const src = readFileSync(new URL('../../public/break_escape/js/systems/atmosphere/index.js', import.meta.url), 'utf8');
    assert.match(src, /'be:display-settings-changed',[^}]*registry\.redraw\(\)/);
});
