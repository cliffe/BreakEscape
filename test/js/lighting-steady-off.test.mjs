// Atmosphere effects Off: every light holds steady at its average level, through the real LightingSystem.update().
// Full and Reduced still move. Run with: node test/js/lighting-steady-off.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 },
  Textures: { FilterMode: { NEAREST: 1, LINEAR: 0 } },
  Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class { constructor() { this.x = 0; this.y = 0; } } } };

const dir = mkdtempSync(join(tmpdir(), 'lighting-steady-'));
// STYLE_SRC=<file> does the same for npc-sprite-style.js
writeFileSync(join(dir, 'npc-sprite-style.mjs'), readFileSync(process.env.STYLE_SRC || join(js, 'systems/npc-sprite-style.js'), 'utf8'));
for (const [out, src] of [['room-hearing', 'systems/room-hearing.js'], ['workstation-state', 'systems/workstation-state.js'],
  ['npc-los', 'systems/npc-los.js'], ['constants', 'utils/constants.js'], ['conditional-text', 'utils/conditional-text.js']]) {
  writeFileSync(join(dir, `${out}.mjs`), readFileSync(join(js, src), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
}
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
// LIGHTING_SRC=<file> runs the tests against another copy of lighting.js (to show a test fails on old code)
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(process.env.LIGHTING_SRC || join(js, 'systems/lighting.js'), 'utf8')
  .replace("'../utils/constants.js'", "'./constants.mjs'").replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
  .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'").replace("'./room-hearing.js'", "'./room-hearing.mjs'")
  .replace("'./workstation-state.js'", "'./workstation-state.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'"));
const L = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);
const { LightingSystem } = L;
const { createRoomDormancy } = await import(pathToFileURL(process.env.DORMANCY_SRC || join(js, 'systems/room-dormancy.js')).href);
const S = await import(pathToFileURL(join(dir, 'npc-sprite-style.mjs')).href);


const T = 32;
const EFFECTS = ['screen', 'blink', 'pulse', 'breathe', 'fire'];
let level = 'full';
let levelReads = 0;

// An image that remembers its last state.
function fakeImg() {
  const s = { alpha: 1, visible: true, tint: null, scale: 1, x: 0, y: 0 };
  const self = new Proxy(s, { get: (t, p) => (p in t ? t[p] : (...a) => {
    if (p === 'setAlpha') s.alpha = a[0]; else if (p === 'setVisible') s.visible = a[0]; else if (p === 'setTint') s.tint = a[0];
    else if (p === 'setScale') s.scale = a[0]; else if (p === 'setPosition') { s.x = a[0]; s.y = a[1]; }
    return self;
  }) });
  return self;
}
const look = (i) => [i.alpha, i.visible, i.tint, i.scale, i.x, i.y];

/** One lit room with every kind of light: panels (the first faulty), emitters, LEDs, flames, glows and a lantern. */
function build({ on = true, reducedMotion = false, flicker = true } = {}) {
  let log = [];
  const rt = { x: 0, y: 0, width: 2000, height: 1000, displayWidth: 4000, displayHeight: 4000,
    ox: -64, oy: -64, setPosition(x, y) { rt.ox = x; rt.oy = y; }, clear() {}, beginDraw() {}, endDraw() {},
    stamp(key, frame, x, y, o) { log.push({ key, x: rt.ox + x * 2, y: rt.oy + y * 2, alpha: o.alpha ?? 1, tint: o.tint, scale: o.scale }); return rt; } };
  const sys = Object.create(LightingSystem.prototype);
  sys.scene = { cameras: { main: { worldView: { x: 0, y: 0, right: 640, bottom: 480 } } }, time: { now: 0 },
    textures: { exists: () => true, createCanvas() {}, remove() {} } };
  Object.assign(sys, { config: {}, flashes: new Map(), reducedMotion, lightMap: rt, tmpCentre: new Phaser.Math.Vector2(),
    stripCmds: [], stripCmdCount: 0, stripNorth: new Set(), stripSegments: [], stripDebug: { at: 0, segments: [] } });
  const mkEmitter = (def, i, extra = {}) => {
    const obj = { active: true, visible: true, x: 40 + i * 30, y: 160, displayWidth: 32, displayHeight: 32, originX: 0.5, originY: 0.5, depth: 5 };
    return { obj, def: { color: 0xff8030, intensity: 0.3, radius: 20, ...def }, glow: fakeImg(), leds: [], flames: [], ledsMax: 0, phase: 0.4 + i, stampK: 1, glowK: 1, ...extra };
  };
  const emitters = EFFECTS.map((effect, i) => mkEmitter({ effect }, i));
  emitters[4].flames = [0, 1].map(i => ({ img: fakeImg(), period: 700 + i * 90, offset: i * 211, size: 1, dx: i * 0.3 }));
  emitters.push(mkEmitter({ effect: 'blink', above: true }, 5));
  emitters.push(mkEmitter({ effect: 'breathe', above: true }, 6, { indicator: true, dotPx: 6 }));
  emitters.push(mkEmitter({ effect: null, leds: 1 }, 7, { ledsMax: 1,
    leds: [[900, 0.25], [1300, 0.6], [1100, 1]].map(([period, duty], i) => ({ img: fakeImg(), dx: i * 4, dy: 4, period, duty, offset: i * 97 })) }));
  const panel = (x, faulty) => ({ x, y: 128, radius: 60, level: on ? 1 : 0, strikeAt: null, faulty, dips: null, flickerPlan: { stock: true } });
  const glowItems = ['breathe', 'pulse', 'fire'].map((effect, i) => ({ def: { x: i + 1, y: 5, offsetX: 0, offsetY: 0, effect, color: 0x5cff9a, radius: 20, intensity: 0.5 },
    obj: null, img: fakeImg(), phase: i, fade: 1, born: -1e6 }));
  const state = { roomId: 'a', mode: 'on', on, level: on ? 1 : 0, emitters, panelAdd: 0.3, glowLitFade: 0.5, darkAmbient: 0x101820, litAmbient: 0xc0c8d0,
    panelColor: 0xfff0e0, panels: [panel(64, true), panel(224, false)], extraLights: [], dither: 0,
    lantern: { color: 0xffb066, radius: 70, intensity: 0.5, flicker }, atmo: { fog: [], shimmer: [], glowItems, shown: true, fxOff: false } };
  sys.rooms = new Map([['a', state]]);
  for (const m of ['subscribe', 'checkNpcMotion', 'resolveRoomVariant', 'refreshEmitters', 'resolveGlowItems', 'stampNpcGlows', 'stampNpcTorches', 'playStrikeClick', 'stampTorch']) sys[m] = () => {};
  sys.collectFigures = () => [];
  window.rooms = { a: { position: { x: 0, y: 0 }, map: { width: 10, height: 8, widthInPixels: 10 * T, heightInPixels: 8 * T }, doorSprites: [] } };
  window.player = { x: 150, y: 200, active: true }; window.currentPlayerRoom = 'a'; window.gameState = { globalVariables: {} }; window.gameScenario = {};
  window.atmosphere = { effectConfig: () => null, effectiveLevel: () => { levelReads++; return level; } };
  /** Draw at `t`: the stamps, and every glow sprite's state. */
  const frame = (t) => {
    log = [];
    sys.scene.time.now = t;
    sys.lastDraw = undefined;
    sys.update(t);
    const imgs = {};
    emitters.forEach((e, i) => { imgs[`emitter${i}`] = look(e.glow); e.flames.forEach((f, j) => { imgs[`flame${j}`] = look(f.img); }); e.leds.forEach((l, j) => { imgs[`led${j}`] = look(l.img); }); });
    glowItems.forEach((g) => { imgs[`glow-${g.def.effect}`] = look(g.img); });
    return { stamps: log, imgs };
  };
  /** What one update really draws at `t`: nothing while the redraw throttle holds. */
  const draw = (t) => { log = []; sys.update(t); return log; };
  return { sys, state, frame, draw };
}
const lanternOf = (f) => f.stamps.find(s => s.x === 150 && s.y === 202);

test('Off: nothing moves, over a minute of redraws (stamps and glow sprites the same)', () => {
  for (const reducedMotion of [false, true]) {
    level = 'off';
    const g = build({ reducedMotion });
    const first = g.frame(1000);
    assert.ok(first.stamps.length > 8 && lanternOf(first), 'the room, its emitters and the lantern are drawn');
    for (let t = 1033; t < 61000; t += 97) assert.deepEqual(g.frame(t), first, `moved at ${t}`);
  }
});

test('Full and Reduced: each kind of light still moves, and Off holds its average', () => {
  // Reduced draws the same stamps as Off (no wall washes); the sprites are the same at Full bar the tongues.
  const N = 24000, STEP = 41;
  level = 'off';
  const off = build().frame(1000);
  for (const l of ['reduced', 'full']) {
    level = l;
    const g = build();
    const sums = {}, seen = {};
    const add = (k, v) => { sums[k] = (sums[k] || 0) + v; const r = seen[k] || (seen[k] = [v, v]); r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); };
    const parts = (f) => {
      const out = {};
      if (l === 'reduced') f.stamps.forEach((s, i) => { out[`stamp${i}`] = s.alpha; });
      for (const [k, [alpha, visible, , scale]] of Object.entries(f.imgs)) {
        if (k.startsWith('flame') && l !== 'full') continue;   // still at Reduced
        out[k] = (visible ? alpha : 0) * (k.startsWith('flame') ? scale * scale : 1);
      }
      return out;
    };
    for (let i = 0; i < N; i++) for (const [k, v] of Object.entries(parts(g.frame(1000 + i * STEP)))) add(k, v);
    const steady = parts(off);
    assert.deepEqual(Object.keys(sums).sort(), Object.keys(steady).sort());
    for (const k of Object.keys(steady)) {
      const mean = sums[k] / N;
      assert.ok(Math.abs(mean - steady[k]) <= 0.02 * steady[k] + 1e-6, `${k} at ${l}: average ${mean}, Off ${steady[k]}`);
    }
    for (const k of ['emitter0', 'emitter1', 'emitter2', 'emitter3', 'emitter4', 'emitter5', 'emitter6', 'led0', 'led1', 'glow-breathe', 'glow-pulse', 'glow-fire',
      ...(l === 'full' ? ['flame0', 'flame1'] : [])]) assert.ok(seen[k][1] - seen[k][0] > 0.05 * seen[k][1], `${k} moves at ${l}`);
    const a = g.frame(5000), b = g.frame(5600);
    assert.notDeepEqual(lanternOf(a), lanternOf(b), `the lantern moves at ${l}`);
  }
});

test('a faulty panel dark at the moment Off is chosen comes back lit, stays lit, and dips again later at Full', () => {
  level = 'full';
  const { state, frame } = build();
  const p = state.panels[0];
  let t = 1000;
  for (; t < 60000; t += 20) { frame(t); if (p.level < 1) break; }
  assert.ok(p.level < 1, 'caught mid-dip');
  level = 'off';
  for (let u = t + 1; u < t + 30000; u += 50) { frame(u); assert.equal(p.level, 1); }
  t += 30000;
  level = 'full';
  let firstDip = null;
  for (let u = t; u < t + 20000; u += 20) { frame(u); if (p.level < 1) { firstDip = u - t; break; } }
  assert.ok(firstDip !== null, 'dips again');
  assert.ok(firstDip >= 2000, `no dip straight away (${firstDip} ms)`);
});

test('a dark room stays dark at Off, its faulty panel too', () => {
  level = 'full';
  const { sys, state, frame } = build();
  frame(1000);
  sys.switchOff('a');
  level = 'off';
  for (let t = 1100; t < 20000; t += 100) { frame(t); assert.equal(state.level, 0); assert.ok(state.panels.every(p => p.level === 0)); }
});

test('lights coming on at Off fade up without the strike flashes, also when the level changes part-way', () => {
  for (const [from, to, at] of [['off', 'off', 0], ['full', 'off', 90], ['full', 'off', 300], ['off', 'full', 200]]) {
    level = from;
    const { sys, state, frame } = build({ on: false });
    frame(1000);
    sys.switchOn('a');
    state.panels.forEach(p => { p.strikeAt = 1200; });
    let last = null;
    for (let t = 1010; t < 2000; t += 10) {
      if (t - 1200 >= at) level = to;
      frame(t);
      if (level === 'off' || from === 'off') { if (last !== null) assert.ok(state.panels[1].level >= last - 1e-9, `${from} to ${to}: dimmed at ${t}`); last = state.panels[1].level; }
    }
    assert.equal(state.level, 1);
    assert.ok(state.panels.every(p => p.strikeAt === null));
  }
  // back at Full the next strike flashes as before
  level = 'full';
  const { sys, state, frame } = build({ on: false });
  sys.switchOn('a');
  state.panels.forEach(p => { p.strikeAt = 1200; });
  frame(1260); const flash = state.panels[1].level;
  frame(1400);
  assert.ok(flash > 0.6 && state.panels[1].level < 0.2);
});

test('Off drops a brownout dip, running or asked for', () => {
  level = 'full';
  const { sys } = build();
  assert.equal(sys.dip(), true);
  sys.dipFactor(1000);
  assert.ok(sys.dipFactor(1500) < 1);
  level = 'off';
  assert.equal(sys.dip(), false);
  assert.equal(sys.dipFactor(1510, true), 1);
  assert.equal(sys.dipFactor(1520), 1, 'and it does not come back');
});

test('a lantern set to flicker false looks the same at every level; the pool still eases after the player', () => {
  const at = (l) => { level = l; return lanternOf(build({ flicker: false }).frame(1000)); };
  assert.ok(at('off'));
  assert.deepEqual(at('off'), at('reduced'));
  level = 'off';
  const { sys, frame } = build();
  frame(1000);
  window.player.x = 190;
  frame(1033);
  assert.ok(sys.lanternPos.x > 150 && sys.lanternPos.x < 190);
});

test('the level is read once per update', () => {
  for (const l of ['full', 'off']) {
    level = l;
    const { frame } = build();
    levelReads = 0;
    frame(1000);
    assert.equal(levelReads, 1);
  }
});

/** A flickering, glowing NPC in the room, drawn by the real applySpriteStyle and stampNpcGlows. */
function buildHologram(opts) {
  const g = build();
  delete g.sys.stampNpcGlows;                       // the real one, from the prototype
  let onUpdate = null;
  const scene = { time: { now: 0 }, events: { on: (e, f) => { onUpdate = f; }, off() {} } };
  const fx = { outerStrength: 0 };
  const sprite = { active: true, visible: true, alpha: 1, x: 200, y: 200, setAlpha(a) { this.alpha = a; }, once() {}, postFX: { addGlow: (colour, strength) => { fx.outerStrength = strength; return fx; }, remove() {} } };
  window.npcManager = { npcs: new Map([['ghost', { id: 'ghost', _sprite: sprite }]]) };
  S.applySpriteStyle(scene, sprite, { alpha: 0.8, glow: '#7fe8ff', flicker: true }, { random: () => 0.5, ...opts });
  const frame = (t) => {
    onUpdate(t);
    const pool = g.frame(t).stamps.filter(s => s.tint === 0x7fe8ff).map(s => s.alpha);
    return { alpha: sprite.alpha, glow: fx.outerStrength, pool };
  };
  return { frame };
}

test('Off: a flickering NPC, its glow and its light hold steady at their average; changing the level mid-game works', (t) => {
  t.after(() => { delete window.npcManager; });
  level = 'full';
  const g = buildHologram({ reducedMotion: false });
  const N = 24000, STEP = 41;
  let at = 0;
  const run = (ms) => { const out = []; for (const end = at + ms; at < end; at += STEP) out.push(g.frame(at)); return out; };
  const column = (frames) => [frames.map(f => f.alpha), frames.map(f => f.pool[0]), frames.map(f => f.pool[1]), frames.map(f => f.glow)];
  const spread = (v) => Math.max(...v) - Math.min(...v);

  const moving = run(N * STEP);
  assert.equal(moving[0].pool.length, 2, 'the pool and the core over the figure');
  for (const v of column(moving)) assert.ok(spread(v) > 0.1 * Math.max(...v), 'sprite, light and glow move at Full');

  level = 'off';
  const off = run(60000);
  column(off).forEach((v, i) => {
    assert.ok(spread(v) === 0, `column ${i} moved at Off`);
    const mean = column(moving)[i].reduce((a, b) => a + b, 0) / moving.length;
    assert.ok(Math.abs(mean - v[0]) <= 0.005 * mean, `column ${i}: average ${mean}, Off ${v[0]}`);
  });
  assert.ok(off[0].alpha > 0.78, 'clearly visible');

  level = 'full';
  const back = run(20000);
  assert.ok(spread(back.map(f => f.alpha)) > 0.1, 'flickers again');
  assert.ok(back.findIndex(f => f.alpha < off[0].alpha - 0.05) * STEP >= 2000, 'not straight away');

  // reduced motion is unchanged at Off: full strength, glow left as made
  level = 'off';
  const still = buildHologram({ reducedMotion: true }).frame(1000);
  assert.equal(still.alpha, 0.8);
  assert.equal(still.glow, 2);
});

test('a room that wakes between two redraws is dark on the very next frame, not fully lit until the map redraws', () => {
  level = 'full';
  for (const how of ['wake', 'open door as its build ends']) {
    const g = build();
    Object.assign(window, { npcManager: undefined, roomPreload: undefined, lightingSystem: g.sys });
    const d = window.roomDormancy = createRoomDormancy({ win: window });
    try {
      d.beginBuild('a');
      if (how === 'wake') d.endBuild('a');
      const asleep = g.draw(1000).length;
      assert.equal(g.draw(1010).length, 0, 'throttled: nothing has changed');
      if (how === 'wake') d.wake('a'); else { d.requestWake('a'); d.endBuild('a'); }
      assert.equal(d.isAwake('a'), true);
      assert.ok(g.draw(1016).length > asleep, `${how}: the woken room's light is drawn on the next frame`);
      assert.equal(g.draw(1026).length, 0, 'then throttled again');
    } finally { window.roomDormancy = window.lightingSystem = undefined; }
  }
});

test('a room registered between two redraws is drawn on the next frame', () => {
  level = 'full';
  const g = build();
  g.draw(1000);
  assert.equal(g.draw(1010).length, 0, 'throttled');
  g.sys.configureRoom = (state) => Object.assign(state, { ...g.state, roomId: 'b', emitters: [], atmo: null });
  window.rooms.b = { ...window.rooms.a, position: { x: 320, y: 0 } };
  g.sys.registerRoom('b', {});
  const inB = g.draw(1016).filter(s => s.x >= 320);
  assert.ok(inB.length > 0, "the new room's light is drawn");
  assert.equal(g.draw(1026).length, 0, 'then throttled again');
});

test('a room just outside the view is already drawn, so it is not lit at the screen edge as it scrolls in', () => {
  level = 'full';
  for (const [side, x, y, near, far] of [['right', 640, 0, 40, 100], ['bottom', 0, 480, 40, 100], ['left', -320, 0, -40, -100], ['top', 0, -320, -40, -100]]) {
    for (const [gap, drawn] of [[near, true], [far, false]]) {
      const g = build();
      const down = side === 'bottom' || side === 'top';
      const map = { ...window.rooms.a.map, width: 10, height: 10, widthInPixels: 320, heightInPixels: 320 };
      const position = { x: x + (down ? 0 : gap), y: y + (down ? gap : 0) };
      window.rooms = { b: { ...window.rooms.a, map, position } };
      g.sys.rooms = new Map([['b', { ...g.state, roomId: 'b', emitters: [], atmo: null, panels: [] }]]);
      const inB = g.draw(1000).filter(s => s.x >= position.x && s.x < position.x + 320 && s.y >= position.y && s.y < position.y + 320);
      assert.equal(inB.length > 0, drawn, `${side}, ${Math.abs(gap)} px outside the view`);
    }
  }
});
