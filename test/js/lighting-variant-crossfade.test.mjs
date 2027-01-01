// A room lighting variant change (systems/lighting.js resolveRoomVariant) cross-fades the room's glows and `lights`:
// the old stay and fade out while the new fade in, so the room is never without its light for a frame (R'lyeh's
// Door, eh04, blinked black at every doom band). Reduced motion and atmosphere Off swap in the same frame. Old glows
// are always cleared: after the fade, after two changes inside one fade, and when the room leaves the view mid-fade.
// Run: node test/js/lighting-variant-crossfade.test.mjs
// LIGHTING_JS=<path> runs the same checks on another copy of lighting.js (the "never without lights" test fails on
// the code before the cross-fade).
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lighting-xfade-'));
writeFileSync(join(dir, 'constants.mjs'), readFileSync(join(js, 'utils/constants.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'conditional-text.mjs'), readFileSync(join(js, 'utils/conditional-text.js'), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(process.env.LIGHTING_JS || join(js, 'systems/lighting.js'), 'utf8')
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
const { LightingSystem, resolveRoomLighting } = L;

function fakeScene() {
  const images = [];
  const make = (x, y, key) => {
    const img = { x, y, key, alpha: 1, visible: true, destroyed: false };
    const self = new Proxy(img, {
      get(t, p) {
        if (p in t) return t[p];
        return (...a) => {
          if (p === 'setPosition') { t.x = a[0]; t.y = a[1]; }
          else if (p === 'setAlpha') t.alpha = a[0];
          else if (p === 'setVisible') t.visible = a[0];
          else if (p === 'destroy') t.destroyed = true;
          return self;
        };
      },
    });
    images.push(img);
    return self;
  };
  return { images, add: { image: make }, textures: { exists: () => true }, cameras: { main: { worldView: { x: 0, y: 0, right: 800, bottom: 600 } } } };
}

// The Door in small: a dim glow and light at level 35, a bright pair from 55.
const block = {
  mode: 'on', panels: false,
  glow: [{ x: 7, y: 5, color: '#60ff90', radius: 40, intensity: 0.4 }],
  lights: [{ x: 7, y: 6, color: '#60ff90', radius: 60, intensity: 0.4 }],
  variants: [{ condition: 'globalVars.doom >= 55',
    glow: [{ x: 7, y: 5, color: '#80ffb0', radius: 70, intensity: 0.8 }],
    lights: [{ x: 7, y: 6, color: '#80ffb0', radius: 90, intensity: 0.8 }] }],
};

function rig({ reduced = false, level = 'full', lighting = block } = {}) {
  window.gameState.globalVariables = { doom: 35 };
  let atmo = level;
  window.atmosphere = { effectiveLevel: () => atmo };
  window.currentPlayerRoom = 'r';
  const room = { position: { x: 0, y: 0 }, map: { widthInPixels: 14 * 32, heightInPixels: 10 * 32 }, objects: {} };
  window.rooms = { r: room };
  const s = Object.create(LightingSystem.prototype);
  Object.assign(s, { scene: fakeScene(), rooms: new Map(), reducedMotion: reduced, config: {}, defaultMode: 'on' });
  const state = { roomId: 'r', block: lighting, on: true, level: 1, emitters: [], lastRoomResolve: -Infinity, lastResolve: -Infinity };
  const r = resolveRoomLighting(lighting, window.gameState.globalVariables);
  state.variantIdx = r.index;
  s.configureRoom(state, room, r.cfg);
  s.rooms.set('r', state);
  // One frame as update() runs it: the atmosphere step, then the variant check (then the light map, not drawn here).
  const frame = (t) => { s.nowMs = t; s.updateAtmosphere(t, atmo); s.resolveRoomVariant(state, t); };
  const live = () => s.scene.images.filter(i => !i.destroyed);
  const glowSum = () => live().reduce((n, i) => n + (i.visible ? i.alpha : 0), 0);
  // The `lights` as update() stamps them this frame (it calls the same helper): [x, strength] of each.
  const lightStamps = (t) => {
    const out = [];
    L.eachExtraLight(state, t, 1, (l, a) => { if (a > 0.01) out.push([l.x, a]); });
    return out;
  };
  const lightSum = (t) => lightStamps(t).reduce((n, [, a]) => n + a, 0);
  const setLevel = (v) => { atmo = v; };
  return { s, state, frame, live, glowSum, lightSum, lightStamps, setLevel };
}

const run = (r, from, to) => { for (let t = from; t <= to; t += 16) r.frame(t); };

test('the room is never without its lights while the variant changes (rising and falling)', () => {
  const r = rig();
  run(r, 0, 1000);
  const dim = r.glowSum();
  assert.ok(dim > 0.3, `the dim glow is up (${dim})`);
  for (const [doom, from] of [[55, 1016], [35, 3016]]) {
    window.gameState.globalVariables.doom = doom;
    let low = Infinity, lowLight = Infinity, highLight = 0;
    for (let t = from; t <= from + 1200; t += 16) {
      r.frame(t);
      low = Math.min(low, r.glowSum());
      lowLight = Math.min(lowLight, r.lightSum(t));
      highLight = Math.max(highLight, r.lightSum(t));
    }
    assert.ok(low >= dim - 0.02, `doom ${doom}: glow never drops below the dimmer level (lowest ${low.toFixed(3)}, dim ${dim})`);
    assert.ok(lowLight >= 0.4 - 0.02, `doom ${doom}: lights never drop below the dimmer level (lowest ${lowLight.toFixed(3)})`);
    assert.ok(highLight <= 0.8 + 0.02, `doom ${doom}: old and new lights never add up past the brighter (${highLight.toFixed(3)})`);
    run(r, from + 1216, from + 1984);
  }
});

test('after a change the old glows are gone: one glow sprite left, at the new level', () => {
  const r = rig();
  run(r, 0, 1000);
  window.gameState.globalVariables.doom = 55;
  run(r, 1016, 2000);
  assert.equal(r.live().length, 1);
  assert.ok(Math.abs(r.glowSum() - 0.8) < 0.01, `bright glow in full (${r.glowSum()})`);
  assert.equal(r.state.glowFading ?? null, null);
  // lightsFade is dropped by the next light-map draw; by now it is over, the old lights stamp nothing.
  assert.ok(Math.abs(r.lightSum(2000) - 0.8) < 0.01, `new lights in full (${r.lightSum(2000)})`);
});

test('two changes inside one fade: no leftovers, and nothing drops to black', () => {
  const r = rig();
  run(r, 0, 1000);
  const dim = r.glowSum();
  window.gameState.globalVariables.doom = 55;
  run(r, 1016, 1200);
  window.gameState.globalVariables.doom = 35;
  let low = Infinity;
  for (let t = 1216; t <= 1500; t += 16) { r.frame(t); low = Math.min(low, r.glowSum()); }
  assert.ok(low >= dim - 0.02, `lowest ${low}`);
  run(r, 1516, 2500);
  assert.equal(r.live().length, 1, 'one glow sprite');
  assert.ok(Math.abs(r.glowSum() - dim) < 0.01);
  for (let i = 0; i < 20; i++) { window.gameState.globalVariables.doom = i % 2 ? 35 : 55; run(r, 3000 + i * 260, 3000 + i * 260 + 250); }
  run(r, 9000, 10000);
  assert.equal(r.live().length, 1, 'many quick changes leave one glow sprite');
});

test('the room leaves the view halfway through a fade: the old glows go at once', () => {
  const r = rig();
  run(r, 0, 1000);
  window.gameState.globalVariables.doom = 55;
  run(r, 1016, 1200);
  r.s.scene.cameras.main.worldView = { x: 2000, y: 2000, right: 2800, bottom: 2600 };
  r.frame(1216);
  assert.equal(r.live().length, 1, 'only the new glow sprite');
  assert.equal(r.state.glowFading ?? null, null);
  r.s.unregisterRoom('r');
  assert.equal(r.live().length, 0, 'unregistering frees everything');
});

// Apply the doom 55 variant; returns the time of the frame that applied it.
function change(r) {
  window.gameState.globalVariables.doom = 55;
  let t = 1016;
  for (; r.state.variantIdx !== 0 && t < 2000; t += 16) r.frame(t);
  assert.equal(r.state.variantIdx, 0);
  return t - 16;
}

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.03, `${msg}: ${a.toFixed(3)}, want ${b}`);

test('a variant with no `lights`: the old light fades out over the fade', () => {
  const r = rig({ lighting: { ...block, variants: [{ condition: 'globalVars.doom >= 55', lights: [] }] } });
  run(r, 0, 1000);
  const t0 = change(r);
  near(r.lightSum(t0), 0.4, 'still in full on the frame of the change');
  near(r.lightSum(t0 + L.VARIANT_FADE_MS / 2), 0.2, 'half way');
  near(r.lightSum(t0 + L.VARIANT_FADE_MS), 0, 'gone');
});

test('a light that moves: it fades out where it was while it fades in where it goes', () => {
  const moved = { condition: 'globalVars.doom >= 55', lights: [{ x: 12, y: 6, color: '#60ff90', radius: 60, intensity: 0.4 }] };
  const r = rig({ lighting: { ...block, variants: [moved] } });
  run(r, 0, 1000);
  const from = r.lightStamps(1000)[0][0];
  const t0 = change(r);
  const at = (t) => {
    const all = r.lightStamps(t);
    const sum = (old) => all.filter(([x]) => (x === from) === old).reduce((n, [, a]) => n + a, 0);
    return { old: sum(true), fresh: sum(false) };
  };
  near(at(t0).old, 0.4, 'old place on the frame of the change');
  near(at(t0).fresh, 0, 'new place on the frame of the change');
  near(at(t0 + L.VARIANT_FADE_MS / 2).old, 0.2, 'old place half way');
  near(at(t0 + L.VARIANT_FADE_MS / 2).fresh, 0.2, 'new place half way');
  near(at(t0 + L.VARIANT_FADE_MS).old, 0, 'old place after');
  near(at(t0 + L.VARIANT_FADE_MS).fresh, 0.4, 'new place after');
});

for (const [name, choose] of [
  ['reduced motion', (r) => { r.s.osReducedMotion = true; r.s.applyMotionSetting(); }],
  ['atmosphere Off', (r) => r.setLevel('off')],
]) {
  test(`${name} chosen during a fade: the fade ends on the next frame`, () => {
    const r = rig();
    run(r, 0, 1000);
    const t0 = change(r);
    r.frame(t0 + 96);
    assert.equal(r.live().length, 2, 'mid-fade');
    choose(r);
    r.frame(t0 + 112);
    assert.equal(r.live().length, 1, 'the old glow is gone');
    near(r.glowSum(), 0.8, 'new glow in full');
    assert.equal(r.state.glowFading ?? null, null);
    assert.equal(r.state.lightsFade ?? null, null);
    near(r.lightSum(t0 + 112), 0.8, 'new lights in full');
  });
}

test('destroy() during a fade frees every glow', () => {
  const r = rig();
  run(r, 0, 1000);
  change(r);
  assert.equal(r.live().length, 2, 'mid-fade');
  Object.assign(r.s, { flashes: new Map() });
  r.state.emitters = [];
  r.s.destroy();
  assert.equal(r.live().length, 0);
});

test('a long gap during a fade (a background tab): the fade is over on the next frame', () => {
  const r = rig();
  run(r, 0, 1000);
  const t0 = change(r);
  r.frame(t0 + 60000);
  assert.equal(r.live().length, 1);
  near(r.glowSum(), 0.8, 'new glow in full');
  assert.equal(r.state.glowFading ?? null, null);
  near(r.lightSum(t0 + 60000), 0.8, 'new lights in full');
});

for (const [name, opts] of [['reduced motion', { reduced: true }], ['atmosphere Off', { level: 'off' }]]) {
  test(`${name}: a straight swap in the same frame, with no black frame`, () => {
    const r = rig(opts);
    run(r, 0, 1000);
    const dim = r.glowSum();
    window.gameState.globalVariables.doom = 55;
    // The variant is checked every RESOLVE_MS: step to the frame that applies it, and look at that frame.
    let t = 1016;
    for (; r.state.variantIdx !== 0 && t < 2000; t += 16) r.frame(t);
    assert.equal(r.state.variantIdx, 0);
    assert.equal(r.live().length, 1, 'the old glow is gone in the same frame');
    assert.ok(r.glowSum() > dim, `the new glow is up in full at once (${r.glowSum()} > ${dim})`);
    assert.equal(r.state.lightsFade ?? null, null, 'lights swap at once');
  });
}
