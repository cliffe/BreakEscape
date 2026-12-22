// Atmosphere level gates in systems/lighting.js (EH2 slice A6): Full leaves fog and shimmer as they were;
// Reduced holds them in the prefers-reduced-motion still frame; Off destroys their sprites and keeps their defs,
// and Full or Reduced makes them again. Glows are never gated. Run with: node test/js/lighting-gates.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lighting-gates-'));
writeFileSync(join(dir, 'constants.mjs'), readFileSync(join(js, 'utils/constants.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'conditional-text.mjs'), readFileSync(join(js, 'utils/conditional-text.js'), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(join(js, 'systems/lighting.js'), 'utf8')
  .replace("'../utils/constants.js'", "'./constants.mjs'")
  .replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
  .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'")
  .replace("'./room-hearing.js'", "'./room-hearing.mjs'")
  .replace("'./workstation-state.js'", "'./workstation-state.mjs'")
  .replace("'./npc-los.js'", "'./npc-los.mjs'"));
for (const f of ['npc-sprite-style', 'room-hearing', 'workstation-state', 'npc-los']) {
  writeFileSync(join(dir, `${f}.mjs`), readFileSync(join(js, `systems/${f}.js`), 'utf8'));
}

globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Textures: { FilterMode: { LINEAR: 1 } },
  Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class { set(x, y) { this.x = x; this.y = y; return this; } } } };
globalThis.window = { gameState: { globalVariables: {} }, rooms: {} };
const { LightingSystem } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

// A stand-in scene (as in lighting-atmosphere.test.mjs): images record what is done to them.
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
          else if (p === 'setFlipX') t.flip = a[0];
          else if (p === 'setCrop') t.crop = a;
          else if (p === 'destroy') t.destroyed = true;
          return self;
        };
      },
    });
    images.push(img);
    return self;
  };
  const made = new Set();
  const anything = new Proxy(function () {}, { get: () => anything, apply: () => anything });
  const textures = { made, exists: (key) => made.has(key), createCanvas: (key) => { made.add(key); return { getContext: () => anything, refresh() {}, setFilter() {} }; } };
  return { images, textures, add: { image: make }, cameras: { main: { worldView: { x: 0, y: 0, right: 800, bottom: 600 } } } };
}
function fakeRoom(w = 14, h = 10) {
  return { position: { x: 0, y: 0 }, map: { widthInPixels: w * 32, heightInPixels: h * 32 }, objects: {} };
}
const CFG = { fog: { speed: 30 }, shimmer: { rects: [[1, 3, 6, 4]] }, glow: [{ x: 2, y: 2, effect: 'breathe' }] };

let level = 'full';
function setLevel(l) { level = l; window.atmosphere = { effectiveLevel: () => level }; }

function build({ reduced = false, cfg = CFG } = {}) {
  const scene = fakeScene();
  const s = Object.create(LightingSystem.prototype);
  Object.assign(s, { scene, rooms: new Map(), reducedMotion: reduced });
  const room = fakeRoom();
  window.rooms = { r: room };
  const state = { roomId: 'r' };
  s.buildAtmosphere(state, room, cfg);
  s.rooms.set('r', state);
  return { s, scene, state };
}
const fxImgs = (a) => [...a.fog.flatMap(f => f.items.map(i => i.img)), ...a.shimmer.flatMap(f => f.items.map(i => i.img))];
const snap = (a) => fxImgs(a).map(i => (i ? [i.x, i.y, i.alpha, i.visible] : null));
const live = (scene) => scene.images.filter(i => !i.destroyed);

test('Full with the facade present is the same as no facade (main)', () => {
  window.atmosphere = undefined;
  const plain = build();
  plain.s.updateAtmosphere(1000); plain.s.updateAtmosphere(4000);
  setLevel('full');
  const full = build();
  full.s.updateAtmosphere(1000); full.s.updateAtmosphere(4000);
  assert.deepEqual(snap(full.state.atmo), snap(plain.state.atmo));
  assert.equal(full.scene.images.length, plain.scene.images.length);
  window.atmosphere = undefined;
});

test('Reduced: fog and shimmer hold the prefers-reduced-motion still frame', () => {
  setLevel('full');
  const rm = build({ reduced: true });
  rm.s.updateAtmosphere(1000);
  setLevel('reduced');
  const r = build();
  r.s.updateAtmosphere(1000);
  const first = snap(r.state.atmo);
  assert.ok(first.length > 3 && first.every(Boolean));
  assert.deepEqual(first, snap(rm.state.atmo), 'same look as reduced motion on main');
  r.s.updateAtmosphere(9000);
  assert.deepEqual(snap(r.state.atmo), first, 'frozen');
  window.atmosphere = undefined;
});

test('Reduced: a still wisp is never above the moving swell peak (alpha 0.9 of the rect fade, moving peak 1.0)', () => {
  setLevel('reduced');
  const r = build({ cfg: { fog: { speed: 30 } } });
  r.s.updateAtmosphere(1000);
  setLevel('full');
  const m = build({ cfg: { fog: { speed: 30 } } });
  let peak = 0;
  for (let t = 0; t < 60000; t += 250) { m.s.updateAtmosphere(t); for (const i of fxImgs(m.state.atmo)) peak = Math.max(peak, i.alpha); }
  for (const i of fxImgs(r.state.atmo)) assert.ok(i.alpha <= peak + 1e-9);
  window.atmosphere = undefined;
});

test('Off: fog and shimmer sprites destroyed, defs kept, glow kept and shown', () => {
  setLevel('full');
  const { s, scene, state } = build();
  s.updateAtmosphere(1400);
  const a = state.atmo;
  const fx = fxImgs(a);
  const nFog = a.fog[0].items.length, nGlint = a.shimmer[0].items.length;
  assert.equal(a.glowItems.length, 1);
  const glow = a.glowItems[0].img;
  setLevel('off');
  s.updateAtmosphere(1500);
  assert.ok(fx.every(i => i.destroyed), 'every wisp and glint destroyed');
  assert.ok(fxImgs(a).every(i => i === null));
  assert.equal(a.fog[0].items.length, nFog, 'wisp defs kept');
  assert.equal(a.shimmer[0].items.length, nGlint, 'glint defs kept');
  assert.equal(a.glowItems.length, 1);
  assert.equal(a.glowItems[0].img, glow);
  assert.ok(!glow.destroyed && glow.visible && glow.alpha > 0, 'glow untouched');
  const count = scene.images.length;
  for (let t = 1600; t < 3000; t += 100) s.updateAtmosphere(t);
  assert.equal(scene.images.length, count, 'nothing made while Off');
  window.atmosphere = undefined;
});

test('Full, Reduced, Off, Full mid-game: no leftover sprites, fog moves again', () => {
  setLevel('full');
  const { s, scene, state } = build();
  s.updateAtmosphere(1000);
  const liveAtStart = live(scene).length;
  setLevel('reduced'); s.updateAtmosphere(2000); s.updateAtmosphere(3000);
  assert.equal(live(scene).length, liveAtStart);
  setLevel('off'); s.updateAtmosphere(4000);
  assert.equal(live(scene).length, state.atmo.glowItems.length);
  setLevel('reduced'); s.updateAtmosphere(5000);
  assert.equal(live(scene).length, liveAtStart, 'Reduced after Off makes them again');
  setLevel('off'); s.updateAtmosphere(5500);
  setLevel('full'); s.updateAtmosphere(6000);
  assert.equal(live(scene).length, liveAtStart, 'Full after Off: the same number, none left over');
  const a = snap(state.atmo);
  s.updateAtmosphere(9000);
  assert.notDeepEqual(snap(state.atmo), a, 'moving again at Full');
  s.destroyAtmosphere(state);
  assert.equal(live(scene).length, 0, 'teardown leaves nothing');
  window.atmosphere = undefined;
});

test('built at Off: no wisps made; they appear when the level comes back; teardown at Off is safe', () => {
  setLevel('off');
  const { s, scene, state } = build();
  assert.equal(state.atmo.fxOff, true);
  assert.ok(fxImgs(state.atmo).every(i => i === null));
  assert.ok(scene.textures.made.size > 0, 'shared textures made once at build, so coming back costs no texture work');
  s.updateAtmosphere(1000);
  assert.equal(live(scene).length, state.atmo.glowItems.length);
  setLevel('full'); s.updateAtmosphere(1100);
  assert.ok(fxImgs(state.atmo).every(i => i && !i.destroyed));
  setLevel('off'); s.updateAtmosphere(1200);
  s.destroyAtmosphere(state);
  assert.equal(live(scene).length, 0);
  window.atmosphere = undefined;
});

test('a glow-only room is never touched by the gate', () => {
  setLevel('off');
  const { s, scene, state } = build({ cfg: { glow: [{ x: 2, y: 2 }] } });
  s.updateAtmosphere(1000);
  const n = scene.images.length;
  s.updateAtmosphere(1100);
  assert.equal(state.atmo.fxOff, true);
  assert.equal(scene.images.length, n);
  assert.ok(state.atmo.glowItems[0].img.visible);
  window.atmosphere = undefined;
});

test('out of view at Off then back at Full: new sprites start hidden and show once in view', () => {
  setLevel('full');
  const { s, scene, state } = build();
  s.updateAtmosphere(1000);
  scene.cameras.main.worldView = { x: 5000, y: 5000, right: 5800, bottom: 5600 };
  setLevel('off'); s.updateAtmosphere(1100);
  setLevel('full'); s.updateAtmosphere(1200);
  assert.ok(fxImgs(state.atmo).every(i => i && !i.visible), 'hidden while out of view');
  scene.cameras.main.worldView = { x: 0, y: 0, right: 800, bottom: 600 };
  s.updateAtmosphere(1300);
  assert.ok(fxImgs(state.atmo).some(i => i.visible));
  window.atmosphere = undefined;
});
