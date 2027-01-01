// Atmosphere effects (Eldritch Hacker lodge): the carried lantern, drifting fog with water
// shimmer, and emissive glows above the light map. All opt-in per room, flash-safe, steady or
// frozen under prefers-reduced-motion.
// Run with: node --test test/js/lighting-atmosphere.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lighting-atmo-'));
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
writeFileSync(join(dir, 'npc-sprite-style.mjs'), readFileSync(join(js, 'systems/npc-sprite-style.js'), 'utf8'));
writeFileSync(join(dir, 'room-hearing.mjs'), readFileSync(join(js, 'systems/room-hearing.js'), 'utf8'));
writeFileSync(join(dir, 'workstation-state.mjs'), readFileSync(join(js, 'systems/workstation-state.js'), 'utf8'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));

globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Textures: { FilterMode: { LINEAR: 1 } },
  Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class { set(x, y) { this.x = x; this.y = y; return this; } } } };
globalThis.window = { gameState: { globalVariables: {} }, rooms: {} };
const L = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);
const {
  LightingSystem, resolveLantern, lanternFlicker, lanternFollow, atmosphereRects, resolveFog, resolveShimmer,
  fogPuffs, fogPuffAt, shimmerGlints, shimmerGlintAt, resolveGlows, glowLevel, hash01, seedOf,
  fogSpriteAlpha, glowCrop,
} = L;

// Flashes in a sampled signal (hysteresis `min`); two turning points make one flash.
function maxFlashesPerSecond(sample, ms = 20000, step = 2, min = 0.1) {
  const turns = [];
  let hi = sample(0), lo = hi, hiT = 0, loT = 0, dir = 0;
  for (let t = step; t <= ms; t += step) {
    const v = sample(t);
    if (v > hi) { hi = v; hiT = t; }
    if (v < lo) { lo = v; loT = t; }
    if (dir >= 0 && hi - v >= min) { if (dir > 0) turns.push(hiT); dir = -1; lo = v; loT = t; }
    else if (dir <= 0 && v - lo >= min) { if (dir < 0) turns.push(loT); dir = 1; hi = v; hiT = t; }
  }
  let worst = 0;
  for (let i = 0; i < turns.length; i++) {
    let n = 0;
    for (let j = i; j < turns.length && turns[j] - turns[i] < 1000; j++) n++;
    worst = Math.max(worst, Math.floor(n / 2));
  }
  return worst;
}

// A stand-in scene: images record what is done to them.
function fakeScene() {
  const images = [];
  const make = (x, y, key) => {
    const img = { x, y, key, alpha: 1, visible: true, tint: null, scale: 1, depth: 0, blend: null, destroyed: false };
    const self = new Proxy(img, {
      get(t, p) {
        if (p in t) return t[p];
        return (...a) => {
          if (p === 'setPosition') { t.x = a[0]; t.y = a[1]; }
          else if (p === 'setAlpha') t.alpha = a[0];
          else if (p === 'setVisible') t.visible = a[0];
          else if (p === 'setTint') t.tint = a[0];
          else if (p === 'setScale') t.scale = a[0];
          else if (p === 'setDepth') t.depth = a[0];
          else if (p === 'setBlendMode') t.blend = a[0];
          else if (p === 'setCrop') t.crop = a;
          else if (p === 'destroy') t.destroyed = true;
          return self;
        };
      },
    });
    images.push(img);
    return self;
  };
  // Textures: made on demand and counted, so a test can see when the wisp and glint textures are created.
  const made = new Set();
  const anything = new Proxy(function () {}, { get: () => anything, apply: () => anything });
  const textures = {
    made,
    exists: (key) => made.has(key),
    createCanvas: (key) => { made.add(key); return { getContext: () => anything, refresh() {}, setFilter() {} }; },
  };
  return { images, textures, add: { image: make }, cameras: { main: { worldView: { x: 0, y: 0, right: 800, bottom: 600 } } } };
}
function fakeRoom(w = 14, h = 10, objects = {}) {
  return { position: { x: 0, y: 0 }, map: { widthInPixels: w * 32, heightInPixels: h * 32 }, objects };
}
function system(scene = fakeScene(), reduced = false) {
  const s = Object.create(LightingSystem.prototype);
  Object.assign(s, { scene, rooms: new Map(), reducedMotion: reduced });
  return s;
}

test('no atmosphere keys: nothing is built and the room is untouched', () => {
  const s = system();
  const state = { roomId: 'r' };
  s.buildAtmosphere(state, fakeRoom(), { mode: 'on', ambient: '#5c6c92' });
  assert.equal(state.atmo ?? null, null);
  assert.equal(state.lantern, null);
  assert.equal(s.scene.images.length, 0);
});

// ---- lantern ----
test('lantern: defaults, clamps and off', () => {
  assert.equal(resolveLantern(undefined), null);
  assert.equal(resolveLantern(false), null);
  assert.equal(resolveLantern('yes'), null);
  assert.deepEqual(resolveLantern(true), { color: 0xffb066, radius: 70, intensity: 0.5, flicker: true });
  const l = resolveLantern({ color: '#ff0000', radius: 999, intensity: -2, flicker: false });
  assert.equal(l.color, 0xff0000);
  assert.equal(l.radius, 200);
  assert.equal(l.intensity, 0);
  assert.equal(l.flicker, false);
  assert.equal(resolveLantern({ radius: 1 }).radius, 16);
  assert.equal(resolveLantern({ radius: 'big' }).radius, 70);
});

test('lantern flicker is gentle, slow and steady when told to be', () => {
  let lo = 9, hi = 0;
  for (let t = 0; t < 20000; t += 7) { const f = lanternFlicker(t).k; lo = Math.min(lo, f); hi = Math.max(hi, f); }
  assert.ok(lo > 0.88 && hi < 1.12, `range ${lo}..${hi}`);
  assert.ok(maxFlashesPerSecond(t => lanternFlicker(t).k) <= 3);
  assert.ok(maxFlashesPerSecond(t => lanternFlicker(t).k, 20000, 2, 0.02) <= 3);
  assert.deepEqual(lanternFlicker(1234, 0, true), lanternFlicker(99999, 5, true));
});

test('lantern follow eases towards the player and jumps across a room change', () => {
  assert.deepEqual(lanternFollow(null, { x: 10, y: 20 }), { x: 10, y: 20 });
  const near = lanternFollow({ x: 0, y: 0 }, { x: 40, y: 0 });
  assert.ok(near.x > 0 && near.x < 40);
  assert.deepEqual(lanternFollow({ x: 0, y: 0 }, { x: 400, y: 0 }), { x: 400, y: 0 });
  assert.deepEqual(lanternFollow({ x: 0, y: 0 }, { x: 40, y: 0 }, true), { x: 40, y: 0 });
});

test('buildAtmosphere resolves the lantern into the room state', () => {
  const s = system();
  const state = { roomId: 'r' };
  s.buildAtmosphere(state, fakeRoom(), { playerLantern: { radius: 80 } });
  assert.equal(state.lantern.radius, 80);
  assert.equal(state.atmo ?? null, null);   // a lantern needs no sprites
});

test('stampLantern stamps a warm light at the player, and holds steady under reduced motion', () => {
  const calls = [];
  const stamp = (...a) => calls.push(a);
  const s = system();
  const state = { lantern: resolveLantern({ radius: 70, intensity: 0.5 }) };
  s.stampLantern(stamp, state, { x: 100, y: 200 }, 1000);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 100);
  assert.equal(calls[0][2], 70);
  assert.ok(calls[0][4] > 0.4 && calls[0][4] < 0.6);
  const r = system(fakeScene(), true);
  const a = [], b = [];
  r.stampLantern((...x) => a.push(x), state, { x: 5, y: 5 }, 100);
  r.stampLantern((...x) => b.push(x), state, { x: 5, y: 5 }, 7777);
  assert.deepEqual(a[0], b[0]);
  s.stampLantern(stamp, { lantern: null }, { x: 1, y: 1 }, 0);
  s.stampLantern(stamp, state, null, 0);
  assert.equal(calls.length, 1);
});

test('the lantern is stamped beside the phone torch, not instead of it', () => {
  assert.match(lightingSrc, /this\.stampTorch\(drawTarget[^\n]*\n\s*if \(state === here\) this\.stampLantern\(stamp, state, player, time, steady\);/);
});

test('the draw loop calls the atmosphere light hook for each room it draws', () => {
  assert.match(lightingSrc, /this\.stampNpcGlows\(stamp, state\);\n(\s*\/\/[^\n]*\n)*\s*this\.stampAtmosphereLight\(state, drawTarget, ox, oy\);/);
});

// ---- rects ----
test('rects: tiles to clamped pixels, bad ones dropped, none given is the whole room', () => {
  assert.deepEqual(atmosphereRects(undefined, 448, 320), [{ x: 0, y: 0, w: 448, h: 320 }]);
  assert.deepEqual(atmosphereRects([[2, 3, 4, 5]], 448, 320), [{ x: 64, y: 96, w: 128, h: 160 }]);
  assert.deepEqual(atmosphereRects([[10, 8, 99, 99]], 448, 320), [{ x: 320, y: 256, w: 128, h: 64 }]);
  assert.deepEqual(atmosphereRects([[1, 2, 0, 5], [1, 2, 'a', 5], [1], 'x', null], 448, 320), []);
  assert.deepEqual(atmosphereRects([[20, 20, 3, 3]], 448, 320), []);
});

// ---- fog ----
test('fog config: defaults, clamps, null without it', () => {
  assert.equal(resolveFog(undefined, 448, 320), null);
  const f = resolveFog({}, 448, 320);
  assert.equal(f.color, 0x9ab8d8);
  assert.equal(f.alpha, 0.18);
  assert.equal(f.speed, 6);
  assert.equal(f.above, false);
  assert.deepEqual(f.rects, [{ x: 0, y: 0, w: 448, h: 320 }]);
  const g = resolveFog({ alpha: 5, speed: 900, rects: [[1, 1, 2, 2]], above: true }, 448, 320);
  assert.equal(g.alpha, 0.5);
  assert.equal(g.speed, 40);
  assert.equal(g.above, true);
  assert.equal(g.rects.length, 1);
});

test('fog wisps are deterministic and sized to the rect', () => {
  const rect = { x: 0, y: 0, w: 448, h: 320 };
  const a = fogPuffs(rect, 5), b = fogPuffs(rect, 5), c = fogPuffs(rect, 6);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(a.length >= 3 && a.length <= 14);
  assert.equal(fogPuffs({ x: 0, y: 0, w: 32, h: 32 }, 1).length, 3);
  assert.ok(fogPuffs({ x: 0, y: 0, w: 4000, h: 4000 }, 1).length <= 14);
  assert.ok(fogPuffs({ x: 0, y: 0, w: 96, h: 96 }, 1).every(p => p.scale * 128 <= 96 * 0.9 + 1e-6 || p.scale * 128 <= 48 + 1e-6));
});

test('fog wisps drift, wrap inside the rect and fade to nothing at its edges', () => {
  const rect = { x: 64, y: 64, w: 256, h: 128 };
  const [p] = fogPuffs(rect, 9);
  const t0 = fogPuffAt(p, rect, 0, 10, 0), t1 = fogPuffAt(p, rect, 4000, 10, 0);
  assert.notEqual(t0.x, t1.x);
  for (let t = 0; t < 120000; t += 997) {
    const q = fogPuffAt(p, rect, t, 30, 35);
    assert.ok(q.x >= rect.x && q.x <= rect.x + rect.w, 'x inside');
    assert.ok(q.y >= rect.y - 4 && q.y <= rect.y + rect.h + 4, 'y inside (bob)');
    assert.ok(q.alpha >= 0 && q.alpha <= 1);
  }
  // A wisp exactly on the left edge is invisible: it never pops in.
  const edge = { u: 0, v: 0.5, speedK: 1, phase: 0 };
  assert.equal(fogPuffAt(edge, rect, 0, 10, 0, true).alpha, 0);
  const mid = { u: 0.5, v: 0.5, speedK: 1, phase: 0 };
  assert.ok(fogPuffAt(mid, rect, 0, 10, 0, true).alpha > 0.8);
});

test('fog freezes under reduced motion and at speed 0', () => {
  const rect = { x: 0, y: 0, w: 256, h: 128 };
  const [p] = fogPuffs(rect, 3);
  assert.deepEqual(fogPuffAt(p, rect, 0, 20, 0, true), fogPuffAt(p, rect, 50000, 20, 0, true));
  const a = fogPuffAt(p, rect, 0, 0, 0), b = fogPuffAt(p, rect, 50000, 0, 0);
  assert.equal(a.x, b.x);
});

test('fog alpha changes slowly: no flashing', () => {
  const rect = { x: 0, y: 0, w: 256, h: 128 };
  for (const p of fogPuffs(rect, 4)) {
    assert.ok(maxFlashesPerSecond(t => fogPuffAt(p, rect, t, 6, 10).alpha, 60000, 20, 0.02) <= 1);
  }
});

// ---- shimmer ----
test('shimmer needs rects; defaults and clamps', () => {
  assert.equal(resolveShimmer(undefined, 448, 320), null);
  assert.equal(resolveShimmer({}, 448, 320), null);
  assert.equal(resolveShimmer({ rects: [[1, 1, 0, 0]] }, 448, 320), null);
  const s = resolveShimmer({ rects: [[9, 2, 5, 8]] }, 448, 320);
  assert.equal(s.color, 0xc8d8f0);
  assert.equal(s.alpha, 0.4);
  assert.deepEqual(s.rects, [{ x: 288, y: 64, w: 160, h: 256 }]);
  assert.equal(resolveShimmer({ rects: [[0, 0, 2, 2]], alpha: 9 }, 448, 320).alpha, 0.8);
});

test('shimmer glints stay in the water, fade softly and never flash', () => {
  const rect = { x: 288, y: 64, w: 160, h: 256 };
  const gl = shimmerGlints(rect, 77);
  assert.ok(gl.length >= 3 && gl.length <= 40);
  assert.deepEqual(gl, shimmerGlints(rect, 77));
  for (const g of gl) {
    assert.ok(g.period >= 1800 && g.period <= 4200);
    for (let t = 0; t < 60000; t += 331) {
      const p = shimmerGlintAt(g, rect, t);
      assert.ok(p.x >= rect.x - 4 && p.x <= rect.x + rect.w + 4, 'x in rect');
      assert.ok(p.y >= rect.y && p.y <= rect.y + rect.h, 'y in rect');
      assert.ok(p.alpha >= 0 && p.alpha <= 1);
    }
    assert.ok(maxFlashesPerSecond(t => shimmerGlintAt(g, rect, t).alpha, 40000, 5, 0.1) <= 1);
  }
  // It moves on: a later cycle puts the glint elsewhere.
  const g = gl[0];
  assert.notEqual(shimmerGlintAt(g, rect, 100).x, shimmerGlintAt(g, rect, 100 + g.period * 3).x);
});

test('shimmer stands still at half strength under reduced motion', () => {
  const rect = { x: 0, y: 0, w: 160, h: 160 };
  const g = shimmerGlints(rect, 2)[0];
  const a = shimmerGlintAt(g, rect, 0, true), b = shimmerGlintAt(g, rect, 88888, true);
  assert.deepEqual(a, b);
  assert.ok(Math.abs(a.alpha - g.peak * 0.5) < 1e-9);
});

// ---- glow ----
test('glow config: points, prefixes and ids; bad entries drop; clamps', () => {
  assert.deepEqual(resolveGlows(undefined), []);
  assert.deepEqual(resolveGlows([null, 4, {}, { x: 'a', y: 1 }, { prefix: '' }]), []);
  const [a, b, c] = resolveGlows([
    { x: 5, y: 2, color: '#5cff9a', radius: 24, effect: 'breathe' },
    { prefix: 'rune', radius: 900, intensity: 4, effect: 'strobe' },
    { id: 'font', offsetY: -4, condition: 'globalVars.open === true' },
  ]);
  assert.equal(a.x, 5); assert.equal(a.color, 0x5cff9a); assert.equal(a.effect, 'breathe');
  assert.equal(b.prefix, 'rune'); assert.equal(b.radius, 160); assert.equal(b.intensity, 1); assert.equal(b.effect, null);
  assert.equal(c.id, 'font'); assert.equal(c.offsetY, -4); assert.equal(c.condition, 'globalVars.open === true');
  assert.equal(resolveGlows([{ x: 0, y: 0 }])[0].x, 0);
});

test('glow brightness: slow effects, within range, steady when still', () => {
  for (const effect of ['breathe', 'pulse', 'fire']) {
    let lo = 9, hi = -1;
    for (let t = 0; t < 30000; t += 5) { const v = glowLevel(effect, t, 1); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    assert.ok(lo >= 0.3 && hi <= 1, `${effect} ${lo}..${hi}`);
    assert.ok(maxFlashesPerSecond(t => glowLevel(effect, t, 1)) <= 3, effect);
    assert.equal(glowLevel(effect, 123, 1, true), glowLevel(effect, 98765, 4, true));
  }
  assert.equal(glowLevel(null, 5), 1);
  assert.equal(glowLevel('nope', 5), 1);
});

test('glow sprites: points sit above the light map, prefixes follow objects, conditions gate them', () => {
  const sprite = (key, x, y, id) => ({ active: true, visible: true, x, y, texture: { key }, objectId: id, scenarioData: { id },
    getCenter() { return { x: this.x, y: this.y }; } });
  const rune1 = sprite('rune_a', 100, 80, 'r1'), rune2 = sprite('rune_b', 200, 80, 'r2'), other = sprite('chair', 50, 50, 'c1');
  const room = fakeRoom(14, 10, { r1: rune1, r2: rune2, c1: other });
  window.rooms = { r: room };
  window.gameState.globalVariables = { open: false };
  const s = system();
  const state = { roomId: 'r' };
  s.buildAtmosphere(state, room, { glow: [
    { x: 5, y: 2, color: '#5cff9a', radius: 24, effect: 'breathe' },
    { prefix: 'rune', color: '#9a5cff', offsetY: -4 },
    { id: 'c1', condition: 'globalVars.open === true' },
  ] });
  s.rooms.set('r', state);
  s.updateAtmosphere(1000);
  s.updateAtmosphere(1400);   // past the 0.4 s swell-in
  const items = state.atmo.glowItems;
  assert.equal(items.length, 3, 'one point and two runes; the conditional chair glow waits');
  const point = items.find(i => !i.obj).img;
  assert.equal(point.x, 5 * 32);
  assert.equal(point.y, 2 * 32);
  assert.equal(point.blend, Phaser.BlendModes.ADD);
  assert.ok(point.depth > 100000, 'above the light map');
  assert.equal(point.visible, true);
  const r1 = items.find(i => i.obj === rune1).img;
  assert.equal(r1.x, 100); assert.equal(r1.y, 76);
  assert.ok(r1.alpha > 0 && r1.alpha <= 1);
  // The condition opens (after the resolve interval) and the chair glows.
  window.gameState.globalVariables.open = true;
  s.updateAtmosphere(1700);
  assert.equal(state.atmo.glowItems.length, 4);
  // And closes again: the sprite is destroyed.
  window.gameState.globalVariables.open = false;
  s.updateAtmosphere(2200);
  assert.equal(state.atmo.glowItems.length, 3);
  assert.equal(s.scene.images.filter(i => i.destroyed).length, 1);
  // An object that is gone hides its glow.
  rune2.active = false;
  s.updateAtmosphere(2300);
  assert.equal(items.find(i => i.obj === rune2).img.visible, false);
  s.destroyAtmosphere(state);
  assert.ok(s.scene.images.every(i => i.destroyed));
});

test('glow breathes between frames, and holds still under reduced motion', () => {
  const room = fakeRoom();
  window.rooms = { r: room };
  const mk = (reduced) => {
    const s = system(fakeScene(), reduced);
    const state = { roomId: 'r' };
    s.buildAtmosphere(state, room, { glow: [{ x: 1, y: 1, effect: 'pulse' }] });
    s.rooms.set('r', state);
    return { s, state };
  };
  const { s, state } = mk(false);
  s.updateAtmosphere(0);
  const a = state.atmo.glowItems[0].img.alpha;
  s.updateAtmosphere(450);
  assert.notEqual(state.atmo.glowItems[0].img.alpha, a);
  const r = mk(true);
  r.s.updateAtmosphere(0);
  const b = r.state.atmo.glowItems[0].img.alpha;
  r.s.updateAtmosphere(450);
  assert.equal(r.state.atmo.glowItems[0].img.alpha, b);
});

test('fog and shimmer sprites are placed, drift between frames and hide when the room is out of view', () => {
  const room = fakeRoom();
  room.position = { x: 640, y: 0 };
  window.rooms = { r: room };
  const s = system();
  const state = { roomId: 'r' };
  s.buildAtmosphere(state, room, {
    fog: { alpha: 0.2, speed: 20, rects: [[0, 0, 14, 10]] },
    shimmer: { rects: [[9, 2, 5, 8]] },
  });
  s.rooms.set('r', state);
  s.scene.cameras.main.worldView = { x: 640, y: 0, right: 1440, bottom: 600 };
  const fogDepth = state.atmo.fog[0].items[0].img.depth;
  assert.ok(fogDepth < 100000 && fogDepth > 0, 'fog under the light map');
  assert.ok(state.atmo.shimmer[0].items[0].img.depth > 100000, 'glints above it');
  s.updateAtmosphere(0);
  const img = state.atmo.fog[0].items[0].img;
  const x0 = img.x;
  assert.ok(x0 >= 640);
  assert.ok(img.alpha <= 0.2);
  s.updateAtmosphere(5000);
  assert.notEqual(img.x, x0);
  s.scene.cameras.main.worldView = { x: 0, y: 0, right: 600, bottom: 600 };
  s.updateAtmosphere(5100);
  assert.ok(state.atmo.fog[0].items.every(i => i.img.visible === false));
  assert.ok(state.atmo.shimmer[0].items.every(i => i.img.visible === false));
  s.scene.cameras.main.worldView = { x: 640, y: 0, right: 1440, bottom: 600 };
  s.updateAtmosphere(5200);
  assert.ok(state.atmo.fog[0].items.some(i => i.img.visible));
});

test('fog frozen under reduced motion', () => {
  const room = fakeRoom();
  window.rooms = { r: room };
  const s = system(fakeScene(), true);
  const state = { roomId: 'r' };
  s.buildAtmosphere(state, room, { fog: { speed: 30 } });
  s.rooms.set('r', state);
  s.updateAtmosphere(0);
  const img = state.atmo.fog[0].items[0].img;
  const x = img.x, a = img.alpha;
  s.updateAtmosphere(9000);
  assert.equal(img.x, x);
  assert.equal(img.alpha, a);
});

test('rebuilding (a variant change) frees the old sprites', () => {
  const room = fakeRoom();
  const s = system();
  const state = { roomId: 'r' };
  s.buildAtmosphere(state, room, { fog: {} });
  const old = s.scene.images.slice();
  assert.ok(old.length >= 3);
  s.buildAtmosphere(state, room, { mode: 'on' });
  assert.ok(old.every(i => i.destroyed));
  assert.equal(state.atmo, null);
});

test('hash01 and seedOf are stable and spread', () => {
  assert.equal(hash01(1, 2), hash01(1, 2));
  assert.notEqual(hash01(1, 2), hash01(1, 3));
  for (let i = 0; i < 200; i++) { const v = hash01(i, i * 3); assert.ok(v >= 0 && v < 1); }
  assert.equal(seedOf('room_lodge_terrace'), seedOf('room_lodge_terrace'));
  assert.notEqual(seedOf('a'), seedOf('b'));
});

test('docs: the lighting.js header documents all three effects', () => {
  for (const key of ['"playerLantern"', '"fog"', '"shimmer"', '"glow"']) assert.ok(lightingSrc.includes(key), key);
});

// Whole-sprite extents: a fog puff is 128x64 at its scale and a glint 32x8 at scale * 1.2.
function puffBox(p, pos) {
  return { l: pos.x - p.hw, r: pos.x + p.hw, t: pos.y - p.hh, b: pos.y + p.hh };
}
const inside = (box, rect) => box.l >= rect.x - 1e-6 && box.r <= rect.x + rect.w + 1e-6
  && box.t >= rect.y - 1e-6 && box.b <= rect.y + rect.h + 1e-6;

test('fog puffs never extend past their rect, wrap included, for any size or direction', () => {
  const rects = [
    { x: 0, y: 0, w: 448, h: 320 }, { x: 96, y: 64, w: 320, h: 64 }, { x: 288, y: 64, w: 160, h: 256 },
    { x: 10, y: 20, w: 40, h: 30 }, { x: 0, y: 0, w: 32, h: 32 },
  ];
  for (const rect of rects) {
    for (const p of fogPuffs(rect, 11)) {
      assert.ok(p.hw * 2 <= rect.w + 1e-6 && p.hh * 2 <= rect.h + 1e-6, 'puff fits the rect');
      for (const dir of [0, 10, 90, 180, 270, 333]) {
        for (let t = 0; t < 400000; t += 1999) {
          assert.ok(inside(puffBox(p, fogPuffAt(p, rect, t, 40, dir)), rect), `rect ${JSON.stringify(rect)} dir ${dir} t ${t}`);
        }
      }
      assert.ok(inside(puffBox(p, fogPuffAt(p, rect, 0, 6, 10, true)), rect), 'still frame inside');
    }
  }
});

test('shimmer glints sit fully inside their rects, cycle changes included', () => {
  const rects = [{ x: 288, y: 64, w: 160, h: 256 }, { x: 0, y: 0, w: 40, h: 12 }, { x: 5, y: 5, w: 16, h: 16 }, { x: 0, y: 0, w: 320, h: 32 }];
  for (const rect of rects) {
    for (const g of shimmerGlints(rect, 123)) {
      for (let t = 0; t < 120000; t += 313) {
        const p = shimmerGlintAt(g, rect, t);
        const box = { l: p.x - g.hw, r: p.x + g.hw, t: p.y - g.hh, b: p.y + g.hh };
        assert.ok(inside(box, rect), `rect ${JSON.stringify(rect)} t ${t}`);
      }
      const still = shimmerGlintAt(g, rect, 0, true);
      assert.ok(inside({ l: still.x - g.hw, r: still.x + g.hw, t: still.y - g.hh, b: still.y + g.hh }, rect));
    }
  }
});

// ---- round 1 fixes: unit ----
test('rects: a negative origin trims the rect, never grows it; at most 8 are kept', () => {
  const r = atmosphereRects([[-2, 1, 4, 3]], 14 * 32, 10 * 32);
  assert.deepEqual(r, [{ x: 0, y: 32, w: 64, h: 96 }]);
  assert.deepEqual(atmosphereRects([[-5, 0, 2, 2], [0, -4, 3, 2]], 448, 320), [], 'wholly outside the room: dropped');
  assert.deepEqual(atmosphereRects([[10, 8, 20, 20]], 448, 320), [{ x: 320, y: 256, w: 128, h: 64 }]);
  const many = Array.from({ length: 20 }, (_, i) => [i % 10, 0, 1, 1]);
  assert.equal(atmosphereRects(many, 448, 320).length, 8);
});

test('fog alpha is a ceiling for three overlapping wisps at their brightest', () => {
  for (const alpha of [0.05, 0.18, 0.3, 0.5, 9]) {
    const one = fogSpriteAlpha(alpha, 1) * 0.93;       // 0.93 bounds the wisp texture's brightest texel
    const capped = Math.min(alpha, 0.5);
    assert.ok(1 - Math.pow(1 - one, 3) <= capped + 1e-9, `three wisps at alpha ${alpha}`);
  }
  assert.equal(fogSpriteAlpha(0.3, 0), 0);
  assert.ok(fogSpriteAlpha(0.5, 1) < 0.3, 'a single wisp is faint even at the cap');
});

test('fog alpha is a ceiling for three wisps under ADD blending too (above: true)', () => {
  for (const alpha of [0.05, 0.18, 0.3, 0.5, 9]) {
    const one = fogSpriteAlpha(alpha, 1, true) * 0.93;
    const capped = Math.min(alpha, 0.5);
    assert.ok(3 * one <= capped + 1e-9, `three added wisps at alpha ${alpha}: ${3 * one}`);
    assert.ok(Math.abs(3 * one - capped) < 1e-9, 'and it is reached, not undershot');
  }
  assert.equal(fogSpriteAlpha(0.3, 0, true), 0);
  assert.ok(fogSpriteAlpha(0.5, 1, true) < fogSpriteAlpha(0.5, 1, false), 'ADD stacks harder, so each wisp is fainter');
});

test('an above:true fog sprite takes the ADD alpha, a normal one the normal alpha', () => {
  const room = fakeRoom();
  window.rooms = { r: room };
  const s = system();
  const st = { roomId: 'r' };
  const cfg = above => ({ fog: { alpha: 0.5, speed: 0, above, rects: [[0, 0, 14, 10]] } });
  s.buildAtmosphere(st, room, cfg(true));
  s.rooms.set('r', st);
  s.scene.cameras.main.worldView = { x: 0, y: 0, right: 1000, bottom: 1000 };
  s.updateAtmosphere(0);
  const addMax = Math.max(...st.atmo.fog[0].items.map(i => i.img.alpha));
  assert.ok(addMax > 0 && addMax <= fogSpriteAlpha(0.5, 1, true) + 1e-9, `ADD sprite alpha ${addMax}`);
  const st2 = { roomId: 'r' };
  s.buildAtmosphere(st2, room, cfg(false));
  s.rooms.set('r', st2);
  s.updateAtmosphere(0);
  const normMax = Math.max(...st2.atmo.fog[0].items.map(i => i.img.alpha));
  assert.ok(normMax > addMax, 'a normal-blend sprite is brighter than an ADD one');
  assert.ok(normMax <= fogSpriteAlpha(0.5, 1, false) + 1e-9);
});

test('glowCrop keeps a glow inside its room', () => {
  const room = { x: 0, y: 0, w: 320, h: 320 };
  assert.equal(glowCrop(160, 160, 40, room), null, 'fully inside');
  const east = glowCrop(300, 160, 40, room);     // spills 20 px past the east edge: half the sprite is texture px 0..96
  assert.ok(east && !east.empty);
  assert.equal(east.x, 0);
  assert.ok(Math.abs(east.w - 96) < 1e-9, `kept width ${east.w}`);
  assert.equal(east.h, 128);
  const west = glowCrop(10, 160, 40, room);
  assert.ok(west.x > 0 && west.x + west.w === 128);
  assert.deepEqual(glowCrop(400, 160, 40, room), { empty: true }, 'wholly outside');
  const off = glowCrop(100, 100, 40, { x: 320, y: 0, w: 320, h: 320 });
  assert.deepEqual(off, { empty: true });
});

test('fogPuffAt and shimmerGlintAt fill a caller-supplied object, and give the same answer fresh', () => {
  const rect = { x: 0, y: 0, w: 320, h: 160 };
  const puff = fogPuffs(rect, 7)[0];
  const out = {};
  assert.equal(fogPuffAt(puff, rect, 5000, 6, 10, false, out), out);
  assert.deepEqual(out, fogPuffAt(puff, rect, 5000, 6, 10));
  const g = shimmerGlints(rect, 7)[0];
  const o2 = {};
  assert.equal(shimmerGlintAt(g, rect, 4000, false, o2), o2);
  assert.deepEqual(o2, shimmerGlintAt(g, rect, 4000));
});

test('lantern follow closes the same gap per second at any frame rate', () => {
  const target = { x: 100, y: 0 };
  let a = { x: 0, y: 0 };
  for (let i = 0; i < 30; i++) a = L.lanternFollow(a, target, false, 33);      // about 1 s at 30 steps a second
  let b = { x: 0, y: 0 };
  for (let i = 0; i < 60; i++) b = L.lanternFollow(b, target, false, 16.5);    // about 1 s at 60
  assert.ok(Math.abs(a.x - b.x) < 0.5, `${a.x} vs ${b.x}`);
  assert.ok(a.x > 90, 'it has nearly arrived');
});

test('lantern easing restarts on entering a lantern room and is dropped on leaving it', () => {
  const s = system();
  const stamp = () => {};
  const st = { roomId: 'a', lantern: resolveLantern(true) };
  s.stampLantern(stamp, st, { x: 50, y: 50 }, 0);
  s.stampLantern(stamp, st, { x: 60, y: 50 }, 33);
  assert.ok(s.lanternPos.x < 60 && s.lanternPos.x > 50, 'eased inside the room');
  s.stampLantern(stamp, { roomId: 'plain', lantern: null }, { x: 60, y: 50 }, 66);
  assert.equal(s.lanternPos, null, 'a room without a lantern drops the old position');
  s.stampLantern(stamp, st, { x: 70, y: 50 }, 99);
  assert.equal(s.lanternPos.x, 70, 'back in: starts at the player, no swing from the door');
  const other = { roomId: 'b', lantern: resolveLantern(true) };
  s.stampLantern(stamp, other, { x: 80, y: 50 }, 132);
  assert.equal(s.lanternPos.x, 80, 'a room change starts afresh');
});

test('sprite caps: wisps, glints and glow sprites per room', () => {
  const rects = Array.from({ length: 8 }, (_, i) => [0, i, 14, 1.5]);
  const bigRects = [[0, 0, 14, 10], [0, 0, 14, 10], [0, 0, 14, 10], [0, 0, 14, 10], [0, 0, 14, 10]];
  const s = system();
  const st = { roomId: 'cap' };
  s.buildAtmosphere(st, fakeRoom(14, 10), { fog: { rects: bigRects }, shimmer: { rects: bigRects } });
  const fogN = st.atmo.fog.reduce((n, f) => n + f.items.length, 0);
  const shimN = st.atmo.shimmer.reduce((n, f) => n + f.items.length, 0);
  assert.ok(fogN <= 48 && fogN > 0, `wisps ${fogN}`);
  assert.ok(shimN <= 80 && shimN > 0, `glints ${shimN}`);
  void rects;
  const objs = {};
  for (let i = 0; i < 60; i++) objs['o' + i] = { active: true, visible: true, x: i * 4, y: 40, depth: 1, texture: { key: 'rune' }, objectId: 'o' + i, getCenter() { return { x: this.x, y: this.y }; } };
  const room = fakeRoom(40, 10, objs);
  window.rooms = { cap: room };
  const st2 = { roomId: 'cap' };
  s.buildAtmosphere(st2, room, { glow: [{ prefix: 'rune' }] });
  s.rooms.set('cap', st2);
  s.updateAtmosphere(1000);
  assert.equal(st2.atmo.glowItems.length, 32);
});

test('fog and shimmer textures are made only for rooms that ask for them', () => {
  const s = system();
  s.buildAtmosphere({ roomId: 'g' }, fakeRoom(), { glow: [{ x: 2, y: 2 }], playerLantern: true });
  assert.equal(s.scene.textures.made.size, 0, 'glows and lanterns need no atmosphere textures');
  s.buildAtmosphere({ roomId: 'f' }, fakeRoom(), { fog: {} });
  assert.ok(s.scene.textures.made.size >= 3);
  const before = s.scene.textures.made.size;
  s.buildAtmosphere({ roomId: 'h' }, fakeRoom(), { shimmer: { rects: [[1, 3, 4, 3]] } });
  assert.ok(s.scene.textures.made.has('be_atmo_glint'));
  assert.ok(s.scene.textures.made.size >= before);
});

test('glow keys survive an earlier object going: same sprite, same phase', () => {
  const mk = (id, x) => ({ active: true, visible: true, x, y: 60, depth: 1, texture: { key: 'rune' }, objectId: id, getCenter() { return { x: this.x, y: this.y }; } });
  const a = mk('a', 40), b = mk('b', 90), c = mk('c', 140);
  const room = fakeRoom(14, 10, { a, b, c });
  window.rooms = { r: room };
  const s = system();
  const st = { roomId: 'r' };
  s.buildAtmosphere(st, room, { glow: [{ prefix: 'rune' }] });
  s.rooms.set('r', st);
  s.updateAtmosphere(1000);
  const before = st.atmo.glowItems.find(i => i.obj === c);
  const { phase, img } = before;
  delete room.objects.a;
  a.active = false;
  s.updateAtmosphere(1400);
  const after = st.atmo.glowItems.find(i => i.obj === c);
  assert.equal(after, before, 'the same item');
  assert.equal(after.phase, phase);
  assert.equal(after.img, img);
  assert.equal(img.destroyed, false);
  assert.equal(st.atmo.glowItems.length, 2);
});

test('a glow whose condition comes true swells in rather than popping', () => {
  window.gameState.globalVariables = { lit: false };
  const room = fakeRoom();
  window.rooms = { r: room };
  const s = system();
  const st = { roomId: 'r' };
  s.buildAtmosphere(st, room, { glow: [{ x: 3, y: 3, intensity: 1, condition: 'globalVars.lit === true' }] });
  s.rooms.set('r', st);
  s.updateAtmosphere(1000);
  assert.equal(st.atmo.glowItems.length, 0);
  window.gameState.globalVariables.lit = true;
  s.updateAtmosphere(1300);
  const img = st.atmo.glowItems[0].img;
  assert.equal(img.alpha, 0, 'first frame: nothing yet');
  s.updateAtmosphere(1500);
  assert.ok(img.alpha > 0.2 && img.alpha < 0.9, `mid swell ${img.alpha}`);
  s.updateAtmosphere(1800);
  assert.ok(Math.abs(img.alpha - 1) < 1e-9);
  const r = system(fakeScene(), true);
  const st2 = { roomId: 'r' };
  r.buildAtmosphere(st2, room, { glow: [{ x: 3, y: 3, intensity: 1 }] });
  r.rooms.set('r', st2);
  r.updateAtmosphere(5000);
  assert.ok(st2.atmo.glowItems[0].img.alpha > 0.99, 'reduced motion: no swell-in');
});

// ---- round 1 fixes: glows against walls, figures and room edges ----
function stage(extra = {}) {
  const s = system();
  const room = fakeRoom(14, 10, extra.objects || {});
  window.rooms = { r: room };
  const st = { roomId: 'r' };
  s.buildAtmosphere(st, room, extra.cfg);
  s.rooms.set('r', st);
  return { s, room, st };
}
const settle = (s) => { s.updateAtmosphere(1000); s.updateAtmosphere(1500); };

test('a point glow in the back wall rows fades with the room\'s back wall, one lower does not', () => {
  const { s, st } = stage({ cfg: { glow: [{ x: 3, y: 1, intensity: 1 }, { x: 6, y: 5, intensity: 1 }] } });
  window.behindWallFade = { kOf: (id) => (id === 'r' ? 0.5 : 1) };
  settle(s);
  const wall = st.atmo.glowItems.find(i => i.def.y === 1).img, floor = st.atmo.glowItems.find(i => i.def.y === 5).img;
  assert.ok(Math.abs(wall.alpha - 0.5) < 1e-9, `wall glow ${wall.alpha}`);
  assert.ok(Math.abs(floor.alpha - 1) < 1e-9, `floor glow ${floor.alpha}`);
  window.behindWallFade = undefined;
  s.updateAtmosphere(1600);
  assert.ok(Math.abs(wall.alpha - 1) < 1e-9, 'no fade controller: full');
});

test('a glow on an object follows that object\'s behind-wall fade and a character standing in front', () => {
  const rune = { active: true, visible: true, x: 100, y: 100, depth: 5, texture: { key: 'rune' }, objectId: 'r1', behindWallK: 0.5, getCenter() { return { x: this.x, y: this.y }; } };
  const { s, st } = stage({ objects: { r1: rune }, cfg: { glow: [{ prefix: 'rune', intensity: 1, radius: 20 }] } });
  s.collectFigures = () => [];
  settle(s);
  const img = st.atmo.glowItems[0].img;
  assert.ok(Math.abs(img.alpha - 0.5) < 1e-9, `behind the wall ${img.alpha}`);
  rune.behindWallK = undefined;
  s.collectFigures = () => [{ x0: 90, x1: 110, y0: 80, y1: 130, depth: 50 }];
  for (let t = 1600; t < 2600; t += 50) s.updateAtmosphere(t);
  assert.ok(img.alpha < 0.45, `covered by a figure ${img.alpha}`);
  s.collectFigures = () => [];
  for (let t = 2600; t < 3600; t += 50) s.updateAtmosphere(t);
  assert.ok(img.alpha > 0.95, `uncovered again ${img.alpha}`);
});

test('a big glow beside the room edge is cropped to its own room', () => {
  const { s, st } = stage({ cfg: { glow: [{ x: 13.5, y: 5, radius: 120, intensity: 1 }, { x: 7, y: 5, radius: 40 }] } });
  settle(s);
  const edge = st.atmo.glowItems.find(i => i.def.radius === 120).img;
  const mid = st.atmo.glowItems.find(i => i.def.radius === 40).img;
  assert.ok(edge.crop && edge.crop.length === 4, 'cropped');
  assert.ok(edge.crop[2] < 128, 'narrower than the whole texture');
  assert.equal(mid.crop === undefined || mid.crop.length === 0, true, 'a glow inside its room is not cropped');
  const off = stage({ cfg: { glow: [{ x: 20, y: 5, radius: 20 }] } });
  settle(off.s);
  assert.equal(off.st.atmo.glowItems[0].img.visible, false, 'wholly outside its room: hidden');
});

// ---- round 1 fixes: through the real LightingSystem (registerRoom, variants, update, stampLantern, destroy) ----
function realSystem() {
  const s = system();
  s.config = { defaultMode: 'on' };
  s.defaultMode = 'on';
  s.flashes = new Map();
  return s;
}
const LODGE = {
  mode: 'on', panels: false, ambient: '#5c6c92',
  playerLantern: { radius: 70 },
  fog: { alpha: 0.2 },
  shimmer: { rects: [[1, 3, 4, 3]] },
  glow: [{ x: 4, y: 4, color: '#5cff9a' }],
  variants: [{ condition: 'globalVars.atmosphere_off === true', playerLantern: null, fog: null, shimmer: null, glow: [] }],
};

test('registerRoom: a room without the keys builds no atmosphere at all (the guard in configureRoom)', () => {
  window.gameState.globalVariables = {};
  window.rooms = { plain: fakeRoom() };
  const s = realSystem();
  s.registerRoom('plain', { lighting: { mode: 'on', panels: false, ambient: '#5c6c92' }, npcs: [] });
  const st = s.rooms.get('plain');
  assert.equal(st.atmo ?? null, null);
  assert.equal(st.lantern ?? null, null);
  assert.equal(s.scene.images.length, 0);
  assert.equal(s.scene.textures.made.size, 0);
  // Nothing at all to do per frame either.
  s.updateAtmosphere(1000);
  assert.equal(s.scene.images.length, 0);
});

test('registerRoom with the keys builds them; atmosphere_off removes them and clearing it restores them', () => {
  window.gameState.globalVariables = { atmosphere_off: false };
  window.rooms = { lodge: fakeRoom() };
  const s = realSystem();
  s.registerRoom('lodge', { lighting: LODGE, npcs: [] });
  const st = s.rooms.get('lodge');
  assert.equal(st.lantern.radius, 70);
  assert.ok(st.atmo.fog.length && st.atmo.shimmer.length && st.atmo.glowDefs.length === 1);
  s.updateAtmosphere(1000);
  s.updateAtmosphere(1400);
  const made = s.scene.images.length;
  assert.ok(made > 0 && st.atmo.glowItems.length === 1);
  // atmosphere_off: the variant takes everything away on the next resolve, and frees the sprites.
  window.gameState.globalVariables.atmosphere_off = true;
  s.resolveRoomVariant(st, 5000);
  assert.equal(st.lantern, null);
  assert.equal(st.atmo, null);
  // Only the old glow is left, fading out (a variant change cross-fades its glows); it goes when the fade ends.
  assert.equal(s.scene.images.filter(i => !i.destroyed).length, 1, 'fog and shimmer freed at once');
  s.updateAtmosphere(5100);
  s.updateAtmosphere(5400);
  assert.ok(s.scene.images.every(i => i.destroyed), 'every old sprite freed once the fade is over');
  assert.equal(s.scene.images.length, made, 'no new sprites while off');
  // The lantern stamps nothing while off.
  const calls = [];
  s.stampLantern((...a) => calls.push(a), st, { x: 5, y: 5 }, 5200);
  assert.equal(calls.length, 0);
  // And back on.
  window.gameState.globalVariables.atmosphere_off = false;
  s.resolveRoomVariant(st, 6000);
  assert.equal(st.lantern.radius, 70);
  assert.ok(st.atmo.fog.length > 0);
  s.updateAtmosphere(6100);
  assert.ok(s.scene.images.filter(i => !i.destroyed).length > 0);
  // A flip that changes nothing (same variant) rebuilds nothing.
  const n = s.scene.images.length;
  s.resolveRoomVariant(st, 7000);
  assert.equal(s.scene.images.length, n);
});

test('stampLantern stamps with the lights on and off, and nothing in a room without one', () => {
  window.gameState.globalVariables = { atmosphere_off: false };
  window.rooms = { lit: fakeRoom(), dark: fakeRoom(), plain: fakeRoom() };
  const s = realSystem();
  s.registerRoom('lit', { lighting: { ...LODGE, mode: 'on' }, npcs: [] });
  s.registerRoom('dark', { lighting: { ...LODGE, mode: 'dark' }, npcs: [] });
  s.registerRoom('plain', { lighting: { mode: 'on', panels: false }, npcs: [] });
  for (const [id, expected] of [['lit', 1], ['dark', 1], ['plain', 0]]) {
    const st = s.rooms.get(id);
    st.on = id === 'lit';
    st.level = st.on ? 1 : 0;
    const calls = [];
    s.stampLantern((...a) => calls.push(a), st, { x: 40, y: 40 }, 1000);
    assert.equal(calls.length, expected, id);
    if (expected) { assert.equal(calls[0][2], 70); assert.ok(calls[0][4] > 0.3); }
  }
  // The draw loop calls it for the player's room whatever its light level (not under a lights-on guard).
  assert.match(lightingSrc, /if \(state === here\) this\.stampLantern\(stamp, state, player, time, steady\);/);
  const loop = lightingSrc.slice(lightingSrc.indexOf('for (const state of visible) {'), lightingSrc.indexOf('this.stampLantern(stamp, state, player, time, steady)'));
  assert.ok(!/if \(state\.(on|level)/.test(loop.split('stampTorch')[0].slice(-400)), 'no lights-on guard before the lantern');
});

test('update() moves the atmosphere every frame, ahead of the light map\'s own throttle', () => {
  window.gameState.globalVariables = { atmosphere_off: false };
  window.rooms = { lodge: fakeRoom() };
  const s = realSystem();
  s.registerRoom('lodge', { lighting: LODGE, npcs: [] });
  s.subscribe = () => {};
  s.checkNpcMotion = () => {};
  s.lightMap = { x: -1000, y: -1000, displayWidth: 9000, displayHeight: 9000 };
  s.lastDraw = 1000;               // a redraw just happened: the throttle returns early
  s.update(1010);
  s.update(1020);
  const st = s.rooms.get('lodge');
  const wisp = st.atmo.fog[0].items[0].img;
  const at = { x: wisp.x, y: wisp.y };
  s.lastDraw = 7990;
  s.update(8000);                  // 10 ms after the last redraw: the light map is throttled
  assert.ok(wisp.x !== at.x || wisp.y !== at.y, 'the wisp moved although the light map did not redraw');
  assert.equal(s.lastDraw, 7990, 'and the light map did not');
  assert.match(lightingSrc, /this\.updateAtmosphere\(time, level\);\s*const covered[\s\S]{0,200}REDRAW_MS\) return;/);
});

test('destroy() frees every atmosphere sprite and forgets the rooms', () => {
  window.gameState.globalVariables = { atmosphere_off: false };
  window.rooms = { a: fakeRoom(), b: fakeRoom() };
  const s = realSystem();
  s.registerRoom('a', { lighting: LODGE, npcs: [] });
  s.registerRoom('b', { lighting: LODGE, npcs: [] });
  s.updateAtmosphere(1000);
  s.updateAtmosphere(1400);
  assert.ok(s.scene.images.filter(i => !i.destroyed).length > 0);
  s.destroy();
  assert.ok(s.scene.images.every(i => i.destroyed), 'nothing left');
  assert.equal(s.rooms.size, 0);
});

// ── Atmosphere light hook (stampAtmosphereLight / atmosphereLightApi) ───────────
test('stampAtmosphereLight draws nothing when no atmosphere effect has light in the room', () => {
  const stamps = [];
  const target = { stamp: (...a) => stamps.push(a) };
  const fake = {};
  const saved = window.atmosphere;
  try {
    window.atmosphere = undefined;
    LightingSystem.prototype.stampAtmosphereLight.call(fake, { roomId: 'a' }, target, 0, 0);
    let called = 0;
    window.atmosphere = { hasRoomLight: () => false, stampRoomLight: () => { called++; } };
    LightingSystem.prototype.stampAtmosphereLight.call(fake, { roomId: 'a' }, target, 0, 0);
    assert.equal(called, 0);
    assert.equal(stamps.length, 0);
    assert.equal(fake.atmoLightApi, undefined);   // not even the api object is made
  } finally { window.atmosphere = saved; }
});

test('stampAtmosphereLight hands effects one reused api that stamps ADD at light-map scale, world px offset by the map origin', () => {
  const stamps = [];
  const target = { stamp: (key, frame, x, y, opts) => stamps.push({ key, x, y, ...opts }) };
  const fake = {};
  const saved = window.atmosphere;
  let firstApi = null;
  try {
    window.atmosphere = {
      hasRoomLight: (id) => id === 'a',
      stampRoomLight: (id, api) => {
        firstApi = firstApi || api;
        assert.equal(api, firstApi);
        assert.equal(api.roomId, 'a');
        api.soft(120, 80, 64, 0x88aaff, 0.3);
        api.image('patch', 100, 60, 2, 3, 0xfff0d0, 1.5);
        api.soft(0, 0, 10, 0xffffff, 0);           // too faint: skipped
      },
    };
    LightingSystem.prototype.stampAtmosphereLight.call(fake, { roomId: 'a' }, target, 20, 40);
    LightingSystem.prototype.stampAtmosphereLight.call(fake, { roomId: 'a' }, target, 20, 40);
  } finally { window.atmosphere = saved; }
  assert.equal(stamps.length, 4);
  const [soft, img] = stamps;
  assert.equal(soft.key, 'be_light_soft');
  assert.equal(soft.blendMode, 1);
  assert.equal(soft.x, 50); assert.equal(soft.y, 20);
  assert.equal(soft.scale, 0.5);                   // radius 64 * RES 0.5 over the 64 px half-texture
  assert.equal(soft.tint, 0x88aaff); assert.equal(soft.alpha, 0.3);
  assert.equal(img.key, 'patch');
  assert.equal(img.x, 40); assert.equal(img.y, 10);
  assert.equal(img.scaleX, 1); assert.equal(img.scaleY, 1.5);
  assert.equal(img.originX, 0); assert.equal(img.alpha, 1);   // capped at 1
  assert.equal(fake.atmoLightApi.target, null);    // let go after the pass
});
