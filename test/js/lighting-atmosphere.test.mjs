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
writeFileSync(join(dir, 'conditional-text.mjs'), readFileSync(join(js, 'utils/conditional-text.js'), 'utf8'));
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

globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 },
  Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class { set(x, y) { this.x = x; this.y = y; return this; } } } };
globalThis.window = { gameState: { globalVariables: {} }, rooms: {} };
const L = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);
const {
  LightingSystem, resolveLantern, lanternFlicker, lanternFollow, atmosphereRects, resolveFog, resolveShimmer,
  fogPuffs, fogPuffAt, shimmerGlints, shimmerGlintAt, resolveGlows, glowLevel, hash01, seedOf,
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
          else if (p === 'destroy') t.destroyed = true;
          return self;
        };
      },
    });
    images.push(img);
    return self;
  };
  return { images, add: { image: make }, cameras: { main: { worldView: { x: 0, y: 0, right: 800, bottom: 600 } } } };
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
  assert.match(lightingSrc, /this\.stampTorch\(drawTarget[^\n]*\n\s*if \(state === here\) this\.stampLantern\(stamp, state, player, time\);/);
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
  s.updateAtmosphere(1500);
  assert.equal(state.atmo.glowItems.length, 4);
  // And closes again: the sprite is destroyed.
  window.gameState.globalVariables.open = false;
  s.updateAtmosphere(2000);
  assert.equal(state.atmo.glowItems.length, 3);
  assert.equal(s.scene.images.filter(i => i.destroyed).length, 1);
  // An object that is gone hides its glow.
  rune2.active = false;
  s.updateAtmosphere(2100);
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
