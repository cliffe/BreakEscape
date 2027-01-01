// The player's phone light (systems/player-torch.js; README_scenario_design.md, "The player's phone light"):
// shown only while lighting.js stamped the phone torch beam, never in a playerLantern room; hidden while
// the hand is busy; raised into the use pose after RAISE_MS still; the beam starts at the light.
// Lit rooms do no work. Run with: node test/js/player-torch.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// lighting.js in a temp dir with its imports (as the other lighting tests do), for stampTorch
const dir = mkdtempSync(join(tmpdir(), 'player-torch-'));
const lightingSrc = readFileSync(join(js, 'systems/lighting.js'), 'utf8');
writeFileSync(join(dir, 'constants.mjs'), readFileSync(join(js, 'utils/constants.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'conditional-text.mjs'), readFileSync(join(js, 'utils/conditional-text.js'), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
writeFileSync(join(dir, 'lighting.mjs'), lightingSrc
    .replace("'../utils/constants.js'", "'./constants.mjs'")
    .replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
    .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'")
    .replace("'./room-hearing.js'", "'./room-hearing.mjs'")
    .replace("'./workstation-state.js'", "'./workstation-state.mjs'")
    .replace("'./npc-los.js'", "'./npc-los.mjs'"));
for (const f of ['npc-sprite-style', 'room-hearing', 'workstation-state', 'npc-los']) {
    writeFileSync(join(dir, `${f}.mjs`), readFileSync(join(js, `systems/${f}.js`), 'utf8'));
}
// player-torch.js with its one import, utils/constants.js
writeFileSync(join(dir, 'player-torch.mjs'), readFileSync(join(js, 'systems/player-torch.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants.mjs'"));

globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, Textures: { FilterMode: { LINEAR: 1 } }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), DegToRad: (d) => d * Math.PI / 180 } };
globalThis.window = globalThis;
const T = await import(pathToFileURL(join(dir, 'player-torch.mjs')).href);
const { LightingSystem } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);
const { LIGHT_DEPTH } = await import(pathToFileURL(join(dir, 'constants.mjs')).href);
const { decideLight, lightShape, frameCompass, usableGun, PlayerTorch, installPlayerTorch, RAISE_MS, EASE_MS, COVER_ALPHA, LIGHT_SHAPES } = T;
const { PlayerPoses, USE_MS } = await import(pathToFileURL(join(js, 'systems/player-poses.js')).href);

const ANCH = { 'walk_east_frame_000': [41, 52], 'breathing-idle_south_frame_000': [30, 50] };
const base = (o = {}) => ({ beamOn: true, lantern: false, anchors: ANCH, frameName: 'walk_east_frame_000', flipX: false,
    pose: null, moving: true, stillMs: 0, gunEntry: undefined, blocked: false, ...o });

test('decideLight: shows at the frame hand point while the beam is on', () => {
    const d = decideLight(base());
    assert.deepEqual({ ...d }, { show: true, held: false, raise: false, hx: 41, hy: 52, compass: 'east' });
});

test('decideLight: hidden with no beam (lit room), in a lantern room, and while the hand is busy', () => {
    assert.equal(decideLight(base({ beamOn: false })).show, false);
    assert.equal(decideLight(base({ lantern: true })).show, false);
    for (const name of ['use', 'drink', 'phone', 'fire']) {
        assert.equal(decideLight(base({ pose: { name, key: 'k' } })).show, false, name);
    }
});

test('decideLight: unknown look, missing frame or a hidden frame shows nothing and never throws', () => {
    assert.equal(decideLight(base({ anchors: null })).show, false);
    assert.equal(decideLight(base({ frameName: 'walk_east_frame_009' })).show, false);
    assert.equal(decideLight(base({ anchors: { 'walk_east_frame_000': 'hidden' } })).show, false);
    assert.equal(decideLight(base({ frameName: 'punch_east_frame_000', anchors: { 'punch_east_frame_000': [1, 1] } })).show, false, 'not a walk or idle frame');
    assert.equal(decideLight(base({ anchors: { 'walk_east_frame_000': [80, 5] } })).show, false, 'outside the 80 x 80 frame');
    assert.equal(decideLight(base({ frameName: undefined })).show, false);
});

test('decideLight: a flipped sprite mirrors the point and the facing', () => {
    const d = decideLight(base({ flipX: true }));
    assert.equal(d.hx, 79 - 41);
    assert.equal(d.compass, 'west');
});

test('decideLight: raise only still for RAISE_MS, not blocked, with a usable gun entry', () => {
    const still = base({ frameName: 'breathing-idle_south_frame_000', moving: false, stillMs: RAISE_MS, gunEntry: [44, 50] });
    assert.equal(decideLight(still).raise, true);
    assert.equal(decideLight({ ...still, stillMs: RAISE_MS - 1 }).raise, false, 'a short stop does not raise');
    assert.equal(decideLight({ ...still, moving: true }).raise, false);
    assert.equal(decideLight({ ...still, blocked: true }).raise, false);
    assert.equal(decideLight({ ...still, gunEntry: undefined }).raise, false, 'gun data not loaded');
    assert.equal(decideLight({ ...still, gunEntry: 'unsuitable' }).raise, false);
    assert.equal(decideLight({ ...still, gunEntry: { hand: [1, 2], atlas: 'gun_only', pose: 'south' } }).raise, false, 'gun-only atlas: lowered hand');
    assert.equal(decideLight({ ...still, gunEntry: { hand: [1, 2], pose: 'east' } }).raise, true, 'borrowed pose');
    assert.ok(RAISE_MS >= 400 && RAISE_MS <= 1500);
});

test('decideLight: a torch hold shows at its own hand and facing; a bad one hides', () => {
    const d = decideLight(base({ pose: { name: 'torch', torch: true, hand: [44, 50], compass: 'south' } }));
    assert.deepEqual([d.show, d.held, d.hx, d.hy, d.compass], [true, true, 44, 50, 'south']);
    assert.equal(decideLight(base({ pose: { name: 'torch', torch: true, hand: null, compass: 'south' } })).show, false);
});

test('decideLight reuses its out object (no allocation per frame)', () => {
    const out = {};
    assert.equal(decideLight(base(), out), out);
    assert.equal(decideLight(base({ beamOn: false }), out), out);
    assert.equal(out.show, false);
});

test('shapes: every facing has one, west side mirrors east, no grey: only a dark phone and the light', () => {
    for (const c of ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']) {
        const s = lightShape(c);
        assert.ok(s && s.rows.join('').includes('L'), c);
        assert.equal(lightShape(c), s, 'made once');
    }
    assert.deepEqual(lightShape('west').rows, LIGHT_SHAPES.east.rows.map(r => [...r].reverse().join('')));
    assert.deepEqual(lightShape('west').grip, [1, 0]);
    const src = readFileSync(join(js, 'systems/player-torch.js'), 'utf8');
    const phone = /PHONE_RGB = \[(\d+), (\d+), (\d+)\]/.exec(src).slice(1).map(Number);
    assert.ok(Math.max(...phone) <= 24, 'the phone never reads as grey');
    assert.equal(frameCompass('walk_south-west_frame_002'), 'south-west');
    assert.equal(frameCompass('pose_use_east_frame_000'), 'east');
    assert.equal(usableGun([1, 2]), true);
    assert.equal(usableGun(null), false);
});

// ---- PlayerTorch.update with a fake scene ----
function fakeScene() {
    const images = [];
    const img = () => {
        const o = { visible: true, x: 0, y: 0, depth: 0, alpha: 1, frameName: null,
            setOrigin() { return o; }, setVisible(v) { o.visible = v; return o; }, setFrame(f) { o.frameName = f; return o; },
            setPosition(x, y) { o.x = x; o.y = y; return o; }, setScale() { return o; }, setDepth(d) { o.depth = d; return o; },
            setAlpha(a) { o.alpha = a; return o; }, destroy() { o.gone = true; } };
        images.push(o);
        return o;
    };
    const handlers = {};
    let made = 0;
    const scene = {
        time: { now: 0 }, images, children: { list: images },
        textures: { exists: () => made > 0, createCanvas: () => { made++; return { getContext: () => ({ fillRect() {} }), add() {}, refresh() {} }; } },
        add: { image: img },
        events: { on: (e, f) => { (handlers[e] ||= []).push(f); }, once: (e, f) => { (handlers[e] ||= []).push(f); } },
        fire: (e) => (handlers[e] || []).forEach(f => f()),
        handlers, made: () => made
    };
    return scene;
}
function rigTorch({ on = true, lantern = false } = {}) {
    const scene = fakeScene();
    window.lightingSystem = { playerTorchOn: on, playerTorchK: 0.85, playerTorchLantern: lantern };
    window.player = { x: 100, y: 200, depth: 50, visible: true, active: true, direction: 'right', isMoving: true, body: { velocity: { x: 80, y: 0 } },
        texture: { key: 'look' }, frame: { name: 'walk_east_frame_000' }, flipX: false, scaleX: 1, scaleY: 1, displayOriginX: 40, displayOriginY: 40 };
    window.playerPoses = { cur: null, blocked: () => null, release() { this.cur = null; this.released = true; }, torchHold: () => false };
    let fetched = 0;
    window.fetch = (url) => { fetched++; return Promise.resolve({ ok: true, json: () => (String(url).includes('torch') ? { look: ANCH } : {}) }); };
    const t = new PlayerTorch(scene);
    return { t, scene, fetched: () => fetched };
}

test('a lit room: no fetch, no texture, no images, nothing per frame', () => {
    const { t, scene, fetched } = rigTorch({ on: false });
    for (let i = 0; i < 10; i++) t.update();
    assert.equal(fetched(), 0);
    assert.equal(scene.made(), 0);
    assert.equal(scene.images.length, 0);
    assert.equal(t.beamOrigin(), null);
});

test('a dark room: loads once, then the light sits on the hand above the light map and the beam starts there', async () => {
    const { t, scene, fetched } = rigTorch();
    t.update();
    await new Promise(r => setTimeout(r, 0));
    await new Promise(r => setTimeout(r, 0));
    t.update();
    t.update();
    assert.equal(fetched(), 2, 'torch_anchors.json and gun_anchors.json, once');
    assert.equal(scene.made(), 1);
    const [body, light] = scene.images;
    // east: rows PL/PL, grip [0, 0] on the hand point (41, 52) -> world (100 + 41 - 40, 200 + 52 - 40)
    assert.deepEqual([body.x, body.y, light.x, light.y], [101, 212, 101, 212]);
    assert.equal(light.depth, LIGHT_DEPTH + 1, 'above the light map');
    assert.equal(body.depth, 50.4, 'the phone darkens with the player');
    assert.equal(light.visible, true);
    assert.deepEqual({ ...t.beamOrigin() }, { dx: 2.5, dy: 13, on: true }, 'an offset from the player');
    window.lightingSystem.playerTorchOn = false;
    t.update();
    assert.equal(light.visible, false);
    assert.equal(t.beamOrigin(), null, 'the beam goes back to the player');
});

test('a lantern room draws no phone; a busy hand hides it; something in front covers only the light', async () => {
    let r = rigTorch({ lantern: true });
    r.t.update(); await new Promise(res => setTimeout(res, 0)); await new Promise(res => setTimeout(res, 0)); r.t.update();
    assert.equal(r.scene.images.length, 0);
    r = rigTorch();
    r.t.update(); await new Promise(res => setTimeout(res, 0)); await new Promise(res => setTimeout(res, 0)); r.t.update();
    window.playerPoses.cur = { name: 'use', key: 'pose_use_east' };
    r.t.update();
    assert.equal(r.scene.images[1].visible, false, 'hidden while the hand is busy');
    window.playerPoses.cur = null;
    // a wall layer drawn in front of the player covers the light's pixel
    r.scene.children.list.push({ type: 'TilemapLayer', depth: 60, visible: true, alpha: 1, getTileAtWorldXY: () => ({ index: 3 }) });
    r.t.update();
    assert.equal(r.scene.images[0].visible, true, 'the dark phone still draws (it sits under the wall by depth)');
    assert.equal(r.scene.images[1].visible, false, 'the light is covered');
});

test('cover test: a trimmed frame reads its mask at spriteSourceSize inside the full size', () => {
    const t = new PlayerTorch(fakeScene());
    // 10 x 10 frame trimmed to a 4 x 4 cut placed at (3, 5); the cut is opaque only at its (1, 1)
    const alpha = new Uint8ClampedArray(4 * 4 * 4); alpha[(1 * 4 + 1) * 4 + 3] = 255;
    globalThis.document = { createElement: () => ({ getContext: () => ({ clearRect() {}, drawImage() {}, getImageData: () => ({ data: alpha }) }) }) };
    const f = { name: 'f', cutX: 40, cutY: 60, cutWidth: 4, cutHeight: 4, width: 4, height: 4, realWidth: 10, realHeight: 10, x: 40, y: 60,
        source: { image: {} }, data: { trim: true, spriteSourceSize: { x: 3, y: 5, w: 4, h: 4 } } };
    const tex = { key: 'desk' };
    assert.equal(t.opaqueAt(tex, f, 4, 6), true, 'cut (1, 1) is frame (4, 6)');
    assert.equal(t.opaqueAt(tex, f, 1, 1), false);
    assert.equal(t.opaqueAt(tex, f, 9, 9), false, 'outside the cut');
    // and the object test takes the untrimmed size: a point in the lower right of the 10 x 10 box is tested
    const desk = { depth: 60, visible: true, alpha: 1, x: 0, y: 0, displayOriginX: 0, displayOriginY: 0, scaleX: 1, scaleY: 1, texture: tex, frame: f };
    t.scene.children.list.push(desk);
    assert.equal(t.covered(4.5, 6.5, 50), true);
    assert.equal(t.covered(8.5, 8.5, 50), false);
    delete globalThis.document;
});

test('standing: the phone comes up through torchHold after RAISE_MS', async () => {
    const { t, scene } = rigTorch();
    const p = window.player;
    window.playerPoses.anchors = { look: { east: [44, 48] } };
    t.update(); await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
    p.isMoving = false; p.body.velocity.x = 0; p.frame.name = 'walk_east_frame_000';
    let asked = null;
    window.playerPoses.torchHold = (e) => { asked = e; window.playerPoses.cur = { name: 'torch', torch: true, hand: [44, 48], compass: 'east' }; return true; };
    scene.time.now = 1000; t.update();
    assert.equal(asked, null, 'not at once');
    scene.time.now = 1000 + RAISE_MS; t.update();
    assert.deepEqual(asked, [44, 48]);
    assert.equal(scene.images[1].x, 100 + 44 - 40);
    window.lightingSystem.playerTorchOn = false;
    t.update();
    assert.equal(window.playerPoses.released, true, 'leaving the dark drops the hold');
});

test('install: one postupdate listener; a restart of the same scene revives the instance', () => {
    const scene = fakeScene();
    const a = installPlayerTorch(scene);
    scene.fire('shutdown');
    assert.equal(a.dead, true);
    const b = installPlayerTorch(scene);
    assert.equal(a, b);
    assert.equal(b.dead, false);
    assert.equal(scene.handlers.postupdate.length, 1);
});

// ---- lighting.js stampTorch ----
function stampRig(lantern = null) {
    const s = Object.create(LightingSystem.prototype);
    s.torchAngle = 0;
    s.lintelCone = () => {};
    const stamps = [], cones = [];
    window.rooms = { r: { position: { x: 0, y: 0 }, map: { widthInPixels: 640, heightInPixels: 480 } } };
    const rt = { stamp: (tex, f, x, y, o) => cones.push({ x, y }) };
    const stamp = (x, y) => stamps.push({ x, y });
    const here = { roomId: 'r', level: 0.2, lantern };
    return { s, rt, stamp, here, stamps, cones };
}

test('stampTorch: flags the beam for player-torch.js; the cone starts at the light, the pool stays at the player', () => {
    const player = { x: 100, y: 200 };
    window.playerTorch = { beamOrigin: () => ({ dx: 3, dy: 13, on: true }) };
    let r = stampRig();
    r.s.stampTorch(r.rt, r.stamp, 0, 0, r.here, player);
    assert.equal(r.s.playerTorchOn, true);
    assert.equal(r.s.playerTorchK, 0.8);
    assert.equal(r.s.playerTorchLantern, false);
    assert.deepEqual(r.stamps[0], { x: 100, y: 206 }, 'the pool as before');
    const RES = r.cones[0].x / 103;
    assert.deepEqual(r.cones[0], { x: 103 * RES, y: 213 * RES });
    // the player moved since the light was placed: the cone goes with this frame's position
    r = stampRig();
    r.s.stampTorch(r.rt, r.stamp, 0, 0, r.here, { x: 108, y: 197 });
    assert.deepEqual(r.cones[0], { x: 111 * RES, y: 210 * RES });
    // a lantern room keeps today's start
    r = stampRig({ radius: 70 });
    r.s.stampTorch(r.rt, r.stamp, 0, 0, r.here, player);
    assert.equal(r.s.playerTorchLantern, true);
    assert.deepEqual(r.cones[0], { x: 100 * RES, y: 204 * RES });
    // no phone light: today's start
    window.playerTorch = undefined;
    r = stampRig();
    r.s.stampTorch(r.rt, r.stamp, 0, 0, r.here, player);
    assert.deepEqual(r.cones[0], { x: 100 * RES, y: 204 * RES });
    // a lit room: nothing stamped, the flag stays as update() reset it
    r = stampRig();
    r.here.level = 1;
    r.s.playerTorchOn = false;
    r.s.stampTorch(r.rt, r.stamp, 0, 0, r.here, player);
    assert.equal(r.s.playerTorchOn, false);
    assert.equal(r.cones.length, 0);
});

test('lighting.js resets the flag at every redraw, after the throttle; sight and stealth never read the light', () => {
    assert.match(lightingSrc, /REDRAW_MS\) return;[\s\S]{0,2500}this\.playerTorchOn = false;\s*this\.playerTorchOffered = false;\s*this\.playerTorchLift = false;\s*rt\.clear\(\);/);
    for (const f of ['npc-los.js', 'npc-sight-challenge.js', 'npc-sight-occlusion.js']) {
        // a missing or renamed file throws: the list has to follow the real ones
        assert.ok(!/playerTorch|beamOrigin|player-torch/.test(readFileSync(join(js, 'systems', f), 'utf8')), f);
    }
});

// ---- cover: only solid things in front hide the light ----
const tick = () => new Promise(r => setTimeout(r, 0));
async function lit() {
    const r = rigTorch();
    r.t.update(); await tick(); await tick(); r.t.update();
    return r;
}
const solidMask = (alpha = 255) => {
    const data = new Uint8ClampedArray(4 * 8 * 8).fill(alpha);
    globalThis.document = { createElement: () => ({ getContext: () => ({ clearRect() {}, drawImage() {}, getImageData: () => ({ data }) }) }) };
};
// an 8 x 8 picture over the light's pixel, in front of the player
const inFront = (key, o = {}) => ({ depth: 60, visible: true, alpha: 1, blendMode: 0, x: 98, y: 209, displayOriginX: 0, displayOriginY: 0,
    scaleX: 1, scaleY: 1, texture: { key }, frame: { name: key, cutX: 0, cutY: 0, cutWidth: 8, cutHeight: 8, width: 8, height: 8, source: { image: {} } }, ...o });
async function covers(object, maskAlpha) {
    solidMask(maskAlpha);
    const r = await lit();
    r.scene.children.list.push(object);
    r.t.update();
    delete globalThis.document;
    return !r.scene.images[1].visible;
}

test('cover: a solid object in front hides the light', async () => {
    assert.equal(await covers(inFront('desk')), true);
});

test('cover: fog, dust and rain hide nothing', async () => {
    assert.equal(await covers(inFront('fog', { depth: LIGHT_DEPTH - 0.5 })), false, 'atmosphere depth, even if opaque');
    assert.equal(await covers(inFront('fog_low', { alpha: 0.25 })), false, 'thin object');
    assert.equal(await covers(inFront('mote', { blendMode: 1 })), false, 'ADD blend');
    assert.equal(await covers(inFront('veil'), 100), false, 'thin pixels');
    assert.equal(await covers(inFront('glass', { alpha: 0.7 }), 180), false, 'object x pixel alpha under the threshold');
    assert.ok(COVER_ALPHA > 0.5 && COVER_ALPHA <= 0.7);
    // no readable mask (the box counts): a thin object still hides nothing
    const r = await lit();
    globalThis.document = { createElement: () => { throw new Error('no canvas'); } };
    r.scene.children.list.push(inFront('unread', { alpha: 0.25 }));
    r.t.update();
    delete globalThis.document;
    assert.equal(r.scene.images[1].visible, true, 'thin object with no mask');
});

test('cover: a floor shadow hides nothing, however dark it is set', async () => {
    assert.equal(await covers(inFront('atmo_shadow_r_32', { alpha: 0.6 })), false);
});

test('cover: a wall hides the light; one faded by behind-wall-fade (tile or layer) does not', async () => {
    const wall = (tileAlpha, layerAlpha = 1) => ({ type: 'TilemapLayer', depth: 60, visible: true, alpha: layerAlpha, blendMode: 0,
        getTileAtWorldXY: () => ({ index: 3, alpha: tileAlpha, visible: true }) });
    assert.equal(await covers(wall(1)), true);
    assert.equal(await covers(wall(0.5)), false, 'faded tile');
    assert.equal(await covers(wall(1, 0.5)), false, 'faded layer');
});

// ---- the beam's start ----
test('beam start: eases between hand and body over EASE_MS', async () => {
    const { t, scene } = await lit();
    const at = (time) => { scene.time.now = time; t.update(); const o = t.beamOrigin(); return o && [o.dx, o.dy]; };
    assert.deepEqual(at(0), [2.5, 13]);
    window.playerPoses.cur = { name: 'use', key: 'k' };
    assert.deepEqual(at(EASE_MS / 2), [1.25, 8.5], 'half way to the body');
    assert.equal(scene.images[1].visible, false);
    assert.equal(at(EASE_MS), null, 'at the body: the old start');
    window.playerPoses.cur = null;
    assert.deepEqual(at(EASE_MS * 1.5), [1.25, 8.5], 'and back');
    assert.deepEqual(at(EASE_MS * 2), [2.5, 13]);
});

test('beam start: a teleport or room change snaps', async () => {
    const { t, scene } = await lit();
    window.playerPoses.cur = { name: 'use', key: 'k' };
    window.player.x += 200;
    scene.time.now = 10; t.update();
    assert.equal(t.beamOrigin(), null, 'teleport');
    window.playerPoses.cur = null; window.player.x += 200;
    scene.time.now = 20; t.update();
    assert.equal(t.beamOrigin().dx, 2.5);
    window.playerPoses.cur = { name: 'use', key: 'k' };
    window.currentPlayerRoom = 'next';
    scene.time.now = 30; t.update();
    assert.equal(t.beamOrigin(), null, 'room change');
    delete window.currentPlayerRoom;
});

// ---- hop and jump (player-effects.js) ----
test('hop: the light and phone follow the copy; with no copy they hide', async () => {
    const { t, scene } = await lit();
    const p = window.player, [body, light] = scene.images;
    const copy = { active: true, x: 100, y: 185, depth: 51, visible: true, alpha: 1, scaleX: 1, scaleY: 1, flipX: false,
        displayOriginX: 40, displayOriginY: 40, type: 'Sprite', texture: { key: 'hopper' },
        frame: { name: 'walk_east_frame_000', width: 80, height: 80, realWidth: 80, realHeight: 80 } };
    p.depth = 50;   // the copy is drawn in front and has no readable mask, so only `o === self` keeps it from hiding the light
    p.alpha = 0; p.hopCopy = copy;
    scene.children.list.push(copy);
    p.frame = { name: 'walk_east_frame_009' };   // the player animates on under the copy
    t.update();
    assert.deepEqual([body.visible, light.visible, body.y, light.y, body.depth], [true, true, 197, 197, 51.4]);
    assert.equal(t.beamOrigin().dy, -2);
    copy.active = false;
    t.update();
    assert.deepEqual([body.visible, light.visible, t.beamOrigin()], [false, false, null]);
});

test('player-effects.js hands both hop copies to the light', () => {
    const src = readFileSync(join(js, 'systems/player-effects.js'), 'utf8');
    assert.equal(src.match(/playerVisualOverlay = gameRef\.add\.sprite/g).length, 2);
    assert.equal(src.match(/player\.hopCopy = playerVisualOverlay;/g).length, 2);
});

// ---- the real PlayerPoses and PlayerTorch loops together ----
test('poses and torch together: raise, walk, use and release', async () => {
    const { t, scene } = rigTorch();
    const p = window.player;
    let plays = 0;
    scene.anims = { get: () => ({ frames: [{}] }) };
    p.scene = scene;
    p.setCrop = () => p;
    p.anims = { currentAnim: { key: 'walk-right' }, isPlaying: true,
        play(k) { plays++; this.currentAnim = { key: k }; p.frame.name = k.startsWith('pose_') ? `${k}_frame_000` : 'walk_east_frame_000'; } };
    window.gameScenario = {}; window.seating = { isSeated: () => false }; window.playerIsKnockedOut = () => false;
    window.npcBehaviorManager = { behaviors: new Map() }; window.inventory = { items: [] };
    const poses = new PlayerPoses(scene);
    window.playerPoses = poses;
    poses.anchors = { look: { east: [44, 48] } };
    const frame = (time) => { scene.time.now = time; poses.update(); t.update(); };
    frame(0); await tick(); await tick();
    const stop = () => { p.isMoving = false; p.body.velocity.x = 0; };
    stop(); frame(0); frame(RAISE_MS);
    assert.equal(poses.cur?.name, 'torch', 'raised');
    const raised = plays;
    for (let i = 1; i <= 5; i++) frame(RAISE_MS + i * 16);
    assert.deepEqual([poses.cur?.name, plays, scene.images[1].visible], ['torch', raised, true], 'held: no release and raise loop');
    p.isMoving = true; p.body.velocity.x = 80; p.anims.play('walk-right');
    frame(900);
    assert.deepEqual([poses.cur, p.anims.currentAnim.key, scene.images[1].visible], [null, 'walk-right', true], 'walking');
    stop(); p.anims.play('idle-right'); frame(1000); frame(1000 + RAISE_MS);
    assert.equal(poses.cur?.name, 'torch');
    assert.equal(poses.use({ scenarioData: { type: 'pc' } }), true);
    frame(1000 + RAISE_MS + 16);
    assert.deepEqual([poses.cur?.name, scene.images[1].visible], ['use', false], 'the use wins');
    frame(1000 + RAISE_MS + USE_MS + 20);
    assert.equal(poses.cur?.name, 'torch', 'raised again after the use');
    assert.equal(scene.images[1].visible, true);
    window.lightingSystem.playerTorchOn = false;
    frame(4000);
    assert.deepEqual([poses.cur, p.anims.currentAnim.key, scene.images[1].visible], [null, 'idle-right', false], 'released');
});
