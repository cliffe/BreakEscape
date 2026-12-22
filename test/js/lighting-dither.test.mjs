// Dithered light falloff (EH2 slice A6, systems/lighting.js): with the scenario's atmosphere.ditherFalloff set,
// light-map pools stamp an ordered-dither (Bayer 4x4) texture made once per pool size, instead of the soft one.
// Unset, every stamp is the same as before A6 (pinned by a hash of a redraw's stamp log taken from the
// pre-A6 lighting.js). Run with: node test/js/lighting-dither.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 },
  Textures: { FilterMode: { NEAREST: 1, LINEAR: 0 } },
  Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class { constructor() { this.x = 0; this.y = 0; } } } };

const dir = mkdtempSync(join(tmpdir(), 'lighting-dither-'));
for (const [out, src] of [['npc-sprite-style', 'systems/npc-sprite-style.js'], ['room-hearing', 'systems/room-hearing.js'], ['workstation-state', 'systems/workstation-state.js'],
  ['npc-los', 'systems/npc-los.js'], ['constants', 'utils/constants.js'], ['conditional-text', 'utils/conditional-text.js']]) {
  writeFileSync(join(dir, `${out}.mjs`), readFileSync(join(js, src), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
}
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(join(js, 'systems/lighting.js'), 'utf8')
  .replace("'../utils/constants.js'", "'./constants.mjs'").replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
  .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'").replace("'./room-hearing.js'", "'./room-hearing.mjs'")
  .replace("'./workstation-state.js'", "'./workstation-state.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'"));
const L = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);
const { LightingSystem } = L;

// ---- a redraw harness: two rooms with panels, extra lights, a fire emitter and an open door between them ----
const T = 32;
function fakeImg(log) {
  const self = new Proxy({}, { get: (t, p) => (p in t ? t[p] : (...a) => { log.push([p, ...a]); return self; }) });
  return self;
}
function fakeTextures() {
  const made = new Map();
  return {
    made,
    builds: 0,
    exists(k) { return made.has(k); },
    createCanvas(k, w, h) {
      this.builds++;
      const data = { w, h, img: null, filter: null };
      made.set(k, data);
      return {
        getContext: () => ({
          createImageData: (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }),
          putImageData: (img) => { data.img = img; },
        }),
        refresh() {}, setFilter(f) { data.filter = f; },
      };
    },
    remove(k) { made.delete(k); },
  };
}

function redraw({ scenario = {}, atmosphere = undefined, textures = fakeTextures(), viewX = 0 } = {}) {
  const log = [];
  const rt = {
    x: 0, y: 0, width: 2000, height: 1000, displayWidth: 4000, displayHeight: 4000,
    setPosition() {}, clear() {}, beginDraw() {}, endDraw() {},
    stamp(key, frame, x, y, o) { log.push({ key, x, y, opts: { ...o } }); return rt; },
  };
  const rs = {
    a: { position: { x: 0, y: 0 }, map: { width: 10, height: 8, widthInPixels: 10 * T, heightInPixels: 8 * T }, doorSprites: [] },
    b: { position: { x: 0, y: 8 * T - 2 * T }, map: { width: 10, height: 8, widthInPixels: 10 * T, heightInPixels: 8 * T }, doorSprites: [] },
  };
  rs.b.doorSprites.push({ x: 160, y: 6 * T, doorProperties: { connectedRoom: 'a', direction: 'north', open: true } });
  const sys = Object.create(LightingSystem.prototype);
  sys.scene = { cameras: { main: { worldView: { x: viewX, y: 0, right: viewX + 640, bottom: 480 } } }, textures };
  sys.config = {}; sys.flashes = new Map(); sys.reducedMotion = false; sys.tmpCentre = new Phaser.Math.Vector2(); sys.lightMap = rt;
  sys.stripCmds = []; sys.stripCmdCount = 0; sys.stripNorth = new Set(); sys.stripSegments = []; sys.stripDebug = { at: 0, segments: [] };
  const imgLog = [];
  const fireObj = { active: true, visible: true, x: 100, y: 100, displayWidth: 32, displayHeight: 32, originX: 0.5, originY: 0.5, depth: 5,
    getCenter: (v) => { v.x = 100; v.y = 100; return v; } };
  const emitter = { obj: fireObj, def: { effect: 'fire', color: 0xff8030, intensity: 0.9, radius: 40 }, glow: fakeImg(imgLog), leds: [],
    flames: [0, 1, 2].map(i => ({ img: fakeImg(imgLog), period: 700 + i * 90, offset: i * 211, size: 1, dx: (i - 1) * 0.3 })),
    phase: 1.1, stampK: 1, glowK: 1 };
  const mk = (id, level, extra) => ({ roomId: id, level, on: level > 0, emitters: id === 'a' ? [emitter] : [], panelAdd: 0.3, glowLitFade: 0.5,
    darkAmbient: 0x101820, litAmbient: 0xc0c8d0, panelColor: 0xfff0e0,
    panels: [{ x: 64, y: 96 + (id === 'b' ? 6 * T : 0), radius: 96, level }, { x: 224, y: 96 + (id === 'b' ? 6 * T : 0), radius: 96, level }],
    extraLights: extra, dither: undefined });
  sys.rooms = new Map([['a', mk('a', 1, [{ x: 40, y: 40, radius: 37, color: 0xffcc88, intensity: 0.7 }])],
    ['b', mk('b', 0.2, [{ x: 200, y: 300, radius: 130, color: 0x88ccff, intensity: 0.6 }, { x: 50, y: 320, radius: 12, color: 0xffffff, intensity: 1 }])]]);
  for (const m of ['subscribe', 'checkNpcMotion', 'resolveRoomVariant', 'updatePanels', 'refreshEmitters', 'stampNpcGlows', 'updateAtmosphere', 'stampNpcTorches']) sys[m] = () => {};
  sys.roomLevel = (s) => s.level;
  sys.collectFigures = () => [];
  window.rooms = rs; window.player = null; window.currentPlayerRoom = null; window.behindWallFade = undefined; window.gameState = { globalVariables: {} };
  window.gameScenario = scenario;
  window.atmosphere = atmosphere;
  window.roomDormancy = undefined;
  // configureRoom's dither choice, without the rest of configureRoom
  for (const st of sys.rooms.values()) if (typeof sys.ditherStepsFor === 'function') st.dither = sys.ditherStepsFor(st.roomId);
  sys.lastDraw = undefined;
  sys.update(1000);
  window.atmosphere = undefined;
  return { log, imgLog, sys, textures };
}

const hashOf = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);

// Taken from the pre-A6 lighting.js (main at 5e6364b731) with this harness.
const MAIN_STAMPS = '4456236c0bd23f4e';   // 14 stamps
const MAIN_IMAGES = '94a0b88142508afb';   // 23 calls on the fire's glow and flame-tongue sprites

test('unset: the redraw is the same as before A6 (stamps and emitter sprites)', () => {
  const { log, imgLog, textures } = redraw();
  assert.equal(log.length, 14);
  assert.equal(hashOf(log), MAIN_STAMPS);
  assert.equal(hashOf(imgLog), MAIN_IMAGES);
  assert.equal(textures.builds, 0, 'no dither texture is made');
});

test('unset with the atmosphere facade present (level full, no ditherFalloff key): still the same as before A6', () => {
  const atmosphere = { effectConfig: () => null, effectiveLevel: () => 'full' };
  const { log, imgLog, textures } = redraw({ scenario: { atmosphere: { vignette: true } }, atmosphere });
  assert.equal(hashOf(log), MAIN_STAMPS);
  assert.equal(hashOf(imgLog), MAIN_IMAGES);
  assert.equal(textures.builds, 0);
});

// ---- the generator ----
const SIZES = [8, 12, 16, 20, 24, 32, 36, 44, 64, 96, 128, 132, 256, 512];

test('generator: only steps + 1 alpha levels, centre full, nothing past the radius', () => {
  for (const steps of [4, 5, 6]) {
    const levels = new Set(Array.from({ length: steps + 1 }, (_, k) => Math.round((k / steps) * 255)));
    for (const size of SIZES) {
      const a = L.ditherFalloffAlphas(size, steps);
      assert.equal(a.length, size * size);
      const c = size / 2;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const v = a[y * size + x];
          const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
          assert.ok(levels.has(v), `level ${v} at ${size}/${steps}`);
          if (d <= 1) assert.equal(v, 255, `centre ${size}/${steps}`);
          if (d >= c) assert.equal(v, 0, `past the edge ${size}/${steps}`);
        }
      }
    }
  }
});

test('generator: ring means fall outwards (within a fifth of a step of Bayer noise) and the mean matches the soft falloff', () => {
  for (const steps of [4, 5, 6]) {
    for (const size of SIZES) {
      const a = L.ditherFalloffAlphas(size, steps);
      const c = size / 2;
      const sum = [], n = [];
      let dith = 0, soft = 0, inside = 0;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
          const r = Math.floor(d);
          sum[r] = (sum[r] || 0) + a[y * size + x]; n[r] = (n[r] || 0) + 1;
          if (d > c) continue;
          dith += a[y * size + x] / 255; soft += d <= 1 ? 1 : L.softFalloff(d / c); inside++;
        }
      }
      for (let r = 1; r < sum.length; r++) {
        assert.ok(sum[r] / n[r] <= sum[r - 1] / n[r - 1] + 255 / steps / 5, `ring ${r} rises at ${size}/${steps}`);
      }
      assert.ok(Math.abs(dith - soft) / inside < 0.01, `mean off at ${size}/${steps}`);
    }
  }
});

test('ditherSteps and ditherSizeFor clamp', () => {
  assert.equal(L.ditherSteps(true), 5);
  assert.equal(L.ditherSteps({ steps: 2 }), 4);
  assert.equal(L.ditherSteps({ steps: 9 }), 6);
  assert.equal(L.ditherSizeFor(1), 8);
  assert.equal(L.ditherSizeFor(100000), 512);
  assert.equal(L.ditherSizeFor(96) % 4, 0);
});

// ---- dither on ----
const DITHER_ON = () => ({ effectConfig: (k) => (k === 'ditherFalloff' ? true : null), effectiveLevel: () => 'full' });

test('dither on: pool stamps use the dither textures at whole light-map pixels and about scale 1', () => {
  const { log, textures } = redraw({ scenario: { atmosphere: { ditherFalloff: true } }, atmosphere: DITHER_ON() });
  const pools = log.filter(s => s.key.startsWith('be_light_dither_'));
  assert.ok(pools.length >= 8, 'every pool stamp is dithered');
  assert.ok(!log.some(s => s.key === 'be_light_soft'), 'no soft pool stamp left');
  for (const s of pools) {
    assert.ok(Number.isInteger(s.x) && Number.isInteger(s.y), `whole position ${s.x},${s.y}`);
    assert.ok(s.opts.scale >= 0.9 && s.opts.scale <= 1.1, `scale ${s.opts.scale}`);
  }
  for (const [k, t] of textures.made) {
    assert.match(k, /^be_light_dither_5_\d+$/);
    assert.equal(t.filter, Phaser.Textures.FilterMode.NEAREST);
  }
});

test('dither on: no second build on a second redraw, a room rebuild or a new system (scene restart)', () => {
  const textures = fakeTextures();
  const scenario = { atmosphere: { ditherFalloff: true } };
  const first = redraw({ scenario, atmosphere: DITHER_ON(), textures });
  const built = textures.builds;
  const firstHash = hashOf(first.log);
  assert.ok(built > 0);
  // a second redraw of the same system
  window.atmosphere = DITHER_ON();
  first.sys.lastDraw = undefined;
  first.sys.update(2000);
  assert.equal(textures.builds, built);
  // a room rebuild: fresh room states, dither picked again
  for (const [id, st] of first.sys.rooms) first.sys.rooms.set(id, { ...st, dither: first.sys.ditherStepsFor(id) });
  first.sys.lastDraw = undefined;
  first.sys.update(3000);
  window.atmosphere = undefined;
  assert.equal(textures.builds, built);
  // a scene restart: a new LightingSystem on the same TextureManager
  const again = redraw({ scenario, atmosphere: DITHER_ON(), textures });
  assert.equal(textures.builds, built);
  assert.equal(hashOf(again.log), firstHash, 'the restarted scene stamps the same');
});

test('level Off and Reduced: light-map stamps unchanged, emitter glow and flame sprites kept (tongues still)', () => {
  for (const level of ['reduced', 'off']) {
    const atmosphere = { effectConfig: () => null, effectiveLevel: () => level };
    const { log, imgLog, sys } = redraw({ scenario: { atmosphere: { vignette: true } }, atmosphere });
    assert.equal(hashOf(log), MAIN_STAMPS, `stamps at ${level}`);
    const e = sys.rooms.get('a').emitters[0];
    assert.equal(e.flames.length, 3);
    assert.ok(imgLog.some(c => c[0] === 'setVisible' && c[1] === true), `glow still shown at ${level}`);
    assert.ok(!imgLog.some(c => c[0] === 'destroy'), `nothing destroyed at ${level}`);
  }
  // the tongues stand still: the same sprite calls at two times
  const at = (t, level = 'off') => {
    const atmosphere = { effectConfig: () => null, effectiveLevel: () => level };
    const r = redraw({ scenario: {}, atmosphere });
    const before = r.imgLog.length;
    window.atmosphere = atmosphere;
    r.sys.lastDraw = undefined;
    r.sys.update(t);
    window.atmosphere = undefined;
    return r.imgLog.slice(before).filter(c => c[0] === 'setPosition');
  };
  assert.deepEqual(at(1350), at(1777));
  assert.deepEqual(at(1350, 'reduced'), at(1777, 'reduced'));
  assert.notDeepEqual(at(1350, 'full'), at(1777, 'full'), 'the tongues move at Full');
});
