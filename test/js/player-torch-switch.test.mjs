// The player's torch switch (point 13): lighting.js playerTorchStrength and stampTorch (when the beam shows, when
// the switch is offered), the redraw on a settings change, and the HUD button (ui/torch-button.js) in jsdom:
// shown only while offered, toggles through window.beSetPlayerTorch, aria-pressed, the T key's toggle().
// Run with: node test/js/player-torch-switch.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 },
  Textures: { FilterMode: { NEAREST: 1, LINEAR: 0 } },
  Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), DegToRad: (d) => d * Math.PI / 180, Vector2: class { constructor() { this.x = 0; this.y = 0; } } } };

const dir = mkdtempSync(join(tmpdir(), 'player-torch-switch-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'npc-sprite-style.mjs'), readFileSync(join(js, 'systems/npc-sprite-style.js'), 'utf8'));
for (const [out, src] of [['room-hearing', 'systems/room-hearing.js'], ['workstation-state', 'systems/workstation-state.js'],
  ['npc-los', 'systems/npc-los.js'], ['constants', 'utils/constants.js'], ['conditional-text', 'utils/conditional-text.js']]) {
  writeFileSync(join(dir, `${out}.mjs`), readFileSync(join(js, src), 'utf8').replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
}
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'lighting.mjs'), readFileSync(join(js, 'systems/lighting.js'), 'utf8')
  .replace("'../utils/constants.js'", "'./constants.mjs'").replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
  .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'").replace("'./room-hearing.js'", "'./room-hearing.mjs'")
  .replace("'./workstation-state.js'", "'./workstation-state.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'"));
mkdirSync(join(dir, 'ui'), { recursive: true });
writeFileSync(join(dir, 'ui/info-label.js'), 'export function setHudLabel(t) { globalThis.__label = t; }\nexport function clearHudLabel() { globalThis.__label = null; }\n');
writeFileSync(join(dir, 'ui/torch-button.js'), readFileSync(join(js, 'ui/torch-button.js'), 'utf8'));
const L = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);
const B = await import(pathToFileURL(join(dir, 'ui/torch-button.js')).href);

const LIT = 0xc0c8d0;    // an ordinary lit office: no dim strength
const DIM = 0x303840;    // a lodge-style room with its lights on but a dark ambient
const DARK = 0x101820;

const lumaOf = (c) => (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255;
const grey = (l) => { const v = Math.round(l * 255); return (v << 16) | (v << 8) | v; };

test('threshold: a named constant from the default lit ambient; at, just above and just below', () => {
  assert.ok(Math.abs(L.TORCH_DIM_LUMA - (lumaOf(0xc4cad8) - 0.04)) < 1e-9);
  assert.ok(L.TORCH_DIM_LUMA > 0.74 && L.TORCH_DIM_LUMA < 0.79, `threshold ${L.TORCH_DIM_LUMA}`);
  // Find greys either side of the threshold (8-bit steps)
  const below = grey(Math.floor(L.TORCH_DIM_LUMA * 255) / 255);
  const above = grey(Math.ceil(L.TORCH_DIM_LUMA * 255 + 1e-9) / 255);
  assert.ok(lumaOf(below) < L.TORCH_DIM_LUMA && lumaOf(above) >= L.TORCH_DIM_LUMA);
  assert.equal(L.playerTorchOffered(true, below), true);
  assert.equal(L.playerTorchOffered(true, above), false);
  // Moody lit rooms from the live check (0.62 and 0.74) are offered; the default office is not
  assert.equal(L.playerTorchOffered(true, grey(0.62)), true);
  assert.equal(L.playerTorchOffered(true, grey(0.74)), true);
  assert.equal(L.playerTorchOffered(true, 0xc4cad8), false);
  assert.equal(L.playerTorchOffered(false, 0xc4cad8), true);   // lights off: always offered
});

test('not chosen: exactly main beam (1 - level), nothing in a dim room with its lights on', () => {
  for (const level of [0, 0.2, 0.4, 0.6, 0.8, 0.999]) {
    assert.deepEqual(L.playerTorchStrength(level, null, true, false), { k: 1 - level, lift: false, beam: false });
    assert.deepEqual(L.playerTorchStrength(level, undefined, false, true), { k: 1 - level, lift: false, beam: false });
  }
  assert.deepEqual(L.playerTorchStrength(1, null, true, true), { k: 0, lift: false, beam: false });
  assert.deepEqual(L.playerTorchStrength(0, null, true, false, true), { k: 1, lift: false, beam: false });   // lantern: main's
});

test('switched on: picture beam in dim lit rooms, lift in lantern rooms, main beam in plain dark rooms, nothing in bright rooms', () => {
  assert.deepEqual(L.playerTorchStrength(1, true, true, true), { k: 0, lift: false, beam: true });
  assert.deepEqual(L.playerTorchStrength(0, true, true, false, true), { k: 0, lift: true, beam: false });
  assert.deepEqual(L.playerTorchStrength(1, true, true, true, true), { k: 0, lift: true, beam: false });   // lantern wins
  assert.deepEqual(L.playerTorchStrength(0, true, true, false), { k: 1, lift: false, beam: false });
  assert.deepEqual(L.playerTorchStrength(1, true, false, true), { k: 0, lift: false, beam: false });
  // A bright room's strike-up with the switch on: main's beam while it is dark, as when not chosen
  assert.deepEqual(L.playerTorchStrength(0.3, true, false, true), { k: 0.7, lift: false, beam: false });
});

test('switched off: nothing', () => {
  assert.deepEqual(L.playerTorchStrength(0, false, true, false), { k: 0, lift: false, beam: false });
  assert.deepEqual(L.playerTorchStrength(1, false, true, true), { k: 0, lift: false, beam: false });
});

test('lift: never past normal brightness, a warm colour at the lit office luma, flat beam texture', () => {
  assert.ok(Math.abs(lumaOf(L.TORCH_LIFT_COLOR) - L.TORCH_NORMAL_LUMA) < 0.01);
  assert.ok((L.TORCH_LIFT_COLOR >> 16) > (L.TORCH_LIFT_COLOR & 255), 'warm: more red than blue');
  assert.equal(L.liftConeFalloff(128, 0) <= 1, true);
  assert.equal(L.liftConeFalloff(40, 0), 1);
  assert.equal(L.liftConeFalloff(-5, 0), 0);
});

test('stampTorch: offered from the steady state only; lift flagged after the lantern, main beam otherwise', () => {
  const sys = Object.create(L.LightingSystem.prototype);
  const drawn = [];
  sys.stampTorchBeam = (rt, stamp, ox, oy, here, player, k) => { drawn.push(k); sys.playerTorchOn = true; };
  const P = { x: 0, y: 0 };
  const dimLit = { roomId: 'a', level: 1, on: true, litAmbient: grey(0.68), darkAmbient: DARK };
  window.bePlayerTorch = null;
  sys.stampTorch(null, null, 0, 0, dimLit, P, grey(0.68));
  assert.equal(sys.playerTorchOffered, true);
  assert.equal(sys.playerTorchLift, false);
  assert.deepEqual(drawn, []);
  window.bePlayerTorch = true;
  sys.stampTorch(null, null, 0, 0, dimLit, P, grey(0.68));
  assert.equal(sys.playerTorchLift, false);
  assert.equal(sys.playerTorchBeam, true);
  assert.equal(sys.playerTorchOn, true);
  sys.stampTorch(null, null, 0, 0, { ...dimLit, lantern: { intensity: 0.8 } }, P, grey(0.68));
  assert.deepEqual([sys.playerTorchLift, sys.playerTorchBeam], [true, false]);
  assert.deepEqual(drawn, []);
  // Bright room: greyed during its strike-up and dips alike (switched state, not the level)
  const bright = { roomId: 'a', level: 0.12, on: true, litAmbient: LIT, darkAmbient: DARK };
  for (const level of [0, 0.7, 0.12, 1]) {
    bright.level = level;
    sys.stampTorch(null, null, 0, 0, bright, P, DARK);
    assert.equal(sys.playerTorchOffered, false);
  }
  sys.stampTorch(null, null, 0, 0, dimLit, null, DIM);   // no player yet: nothing, no throw
  const pools = [];
  sys.stampTorchPool = (stamp, player, k) => pools.push(k);
  window.bePlayerTorch = false;
  sys.playerTorchOn = false;
  sys.stampTorch(null, null, 0, 0, { roomId: 'a', level: 0, on: false, litAmbient: LIT }, P, DARK);
  assert.deepEqual(pools, [1]);
  assert.equal(sys.playerTorchOn, false);
  window.bePlayerTorch = null;
});

test('the source: the redraw is forced when the torch setting changes, and the loop passes the room ambient', () => {
  const src = readFileSync(join(js, 'systems/lighting.js'), 'utf8');
  assert.match(src, /window\.bePlayerTorch !== this\.lastTorchSetting[^\n]*this\.redrawNow\(\)/);
  assert.match(src, /this\.stampTorch\(drawTarget, stamp, ox, oy, here, player, ambient\)/);
  assert.match(src, /this\.playerTorchOn = false;\n\s*this\.playerTorchOffered = false;\n\s*this\.playerTorchLift = false;/);
  assert.match(src, /stampLantern\(stamp, state, player, time, steady\);\n\s*if \(state === here && this\.playerTorchLift\) this\.stampTorchLift/);
  assert.match(src, /this\.playerTorchBeam = false;\n\s*this\.playerTorchOn = false;/);
  assert.match(src, /rt\.endDraw\(\);\n\s*if \(segments\.length\) this\.drawStripBlend\(segments, visible, ox, oy\);\n\s*this\.drawTorchBeamLayer\(ox, oy, here, player\);/);
  const player = readFileSync(join(js, 'core/player.js'), 'utf8');
  assert.match(player, /key === 't'[\s\S]{0,120}window\.playerTorchSwitch\?\.toggle\(\)/);
});

function setup() {
  delete window.__torchButtonStarted;
  window.playerTorchSwitch?.stop?.();
  document.body.innerHTML = '<div id="music-widget-btn-anchor"><div id="hud-menu-button"></div></div>';
  const set = [];
  window.bePlayerTorch = null;
  window.beSetPlayerTorch = (on) => { set.push(on); window.bePlayerTorch = on === true; };
  window.lightingSystem = { playerTorchMission: true, playerTorchOffered: false, playerTorchOn: false };
  const api = B.startTorchButton(document, window);
  return { api, set };
}
const btn = () => document.getElementById(B.TORCH_BUTTON_ID);

test('button: a lit mission has none; a dark mission keeps one slot through lit, dark, lit, greyed with its hint', () => {
  const { api, set } = setup();
  window.lightingSystem.playerTorchMission = false;
  api.refresh();
  assert.equal(btn(), null);
  window.lightingSystem.playerTorchMission = true;
  api.refresh();
  const el = btn();
  assert.equal(el.nextElementSibling.id, 'hud-menu-button');
  assert.equal(el.getAttribute('role'), 'button');
  assert.equal(el.getAttribute('tabindex'), '0');
  el.focus();
  for (const offered of [true, false, true, false]) {
    window.lightingSystem.playerTorchOffered = offered;
    api.refresh();
    assert.equal(btn(), el);
    assert.equal(document.activeElement, el);
    assert.equal(el.getAttribute('aria-disabled'), offered ? null : 'true');
    assert.equal(el.getAttribute('aria-label'), 'Torch');
  }
  el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(globalThis.__label, B.BRIGHT_HINT);
  assert.equal(el.getAttribute('aria-description'), "It's bright enough here");
  assert.deepEqual(set, []);
  api.stop();
});

test('touch: a tap on the greyed button shows its hint for 1.5 s and stops at the button', async () => {
  const { api, set } = setup();
  api.refresh();
  globalThis.__label = null;
  let reachedBody = 0;
  document.body.addEventListener('pointerdown', () => reachedBody++);
  for (const type of ['pointerdown', 'pointerup']) {
    const e = new window.Event(type, { bubbles: true }); e.pointerType = 'touch';
    btn().dispatchEvent(e);
  }
  btn().dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(globalThis.__label, B.BRIGHT_HINT);
  assert.equal(reachedBody, 0);
  assert.deepEqual(set, []);
  await new Promise(r => setTimeout(r, 1600));
  assert.equal(globalThis.__label, null);
  api.stop();
});

test('icon: one torch in three states (beam only when on, grey glass off, dull greys when greyed)', () => {
  const { api } = setup();
  api.refresh();
  const svg = btn().querySelector('svg');
  assert.equal(svg.getAttribute('viewBox'), '0 0 22 22');
  assert.equal(svg.getAttribute('width'), '44');   // whole-number 2x
  for (const cls of ['torch-body', 'torch-head', 'torch-lens', 'torch-beam']) assert.ok(svg.querySelector('.' + cls), cls);
  const css = readFileSync(join(root, 'public/break_escape/css/hud.css'), 'utf8');
  assert.match(css, /#hud-torch-button\.torch-on \.torch-beam \{ display: inline; \}/);
  assert.match(css, /#hud-torch-button\[aria-disabled="true"\] \.torch-body/);
  assert.doesNotMatch(css, /#hud-torch-button\[aria-disabled="true"\] \{ opacity/);
  api.stop();
});

test('touch: a tap leaves no hover caption behind', () => {
  const { api } = setup();
  Object.assign(window.lightingSystem, { playerTorchOffered: true, playerTorchOn: true });
  api.refresh();
  globalThis.__label = null;
  const down = new window.Event('pointerdown'); down.pointerType = 'touch';
  btn().dispatchEvent(down);
  btn().dispatchEvent(new window.MouseEvent('mouseenter'));
  btn().dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(globalThis.__label, null);
  api.stop();
});

test('button: a press in a lights-off room with the automatic beam switches it off, the next press on', () => {
  const { api, set } = setup();
  Object.assign(window.lightingSystem, { playerTorchOffered: true, playerTorchOn: true });
  api.refresh();
  assert.equal(btn().getAttribute('aria-pressed'), 'true');
  btn().dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.deepEqual(set, [false]);
  assert.equal(btn().getAttribute('aria-pressed'), 'false');
  assert.ok(!btn().classList.contains('torch-on'));
  btn().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(set, [false, true]);
  assert.equal(btn().getAttribute('aria-pressed'), 'true');
  assert.ok(btn().classList.contains('torch-on'));
  api.stop();
});

test('T key path: toggle() in a dim room with no beam turns it on; does nothing where the room is lit', () => {
  const { api, set } = setup();
  Object.assign(window.lightingSystem, { playerTorchOffered: true, playerTorchOn: false });
  assert.equal(window.playerTorchSwitch.toggle(), true);
  assert.deepEqual(set, [true]);
  window.lightingSystem.playerTorchOffered = false;
  assert.equal(window.playerTorchSwitch.toggle(), false);
  assert.deepEqual(set, [true]);
  api.stop();
});

test('hover label names the key; the icon is an inline pixel grid with crisp edges', () => {
  const { api } = setup();
  Object.assign(window.lightingSystem, { playerTorchOffered: true, playerTorchOn: false });
  api.refresh();
  btn().dispatchEvent(new window.MouseEvent('mouseenter'));
  assert.equal(globalThis.__label, 'Torch: off (T)');
  assert.equal(btn().querySelector('svg').getAttribute('shape-rendering'), 'crispEdges');
  api.stop();
});

test('missionHasDarkRooms: decided from the room lighting settings, variants included', () => {
  const rooms = (lighting) => ({ lighting: { enabled: true }, rooms: { a: {}, b: { lighting } } });
  assert.equal(L.missionHasDarkRooms(rooms(undefined)), false);
  assert.equal(L.missionHasDarkRooms(rooms({ mode: 'motion' })), true);
  assert.equal(L.missionHasDarkRooms(rooms({ mode: 'off' })), true);
  assert.equal(L.missionHasDarkRooms(rooms({ ambient: '#303840' })), true);
  assert.equal(L.missionHasDarkRooms(rooms({ ambient: '#b0b0b0' })), true);    // moody lit, luma 0.69
  assert.equal(L.missionHasDarkRooms(rooms({ ambient: '#c4cad8' })), false);   // the default office
  assert.equal(L.missionHasDarkRooms(rooms({ playerLantern: true })), true);
  assert.equal(L.missionHasDarkRooms(rooms({ variants: [{ condition: 'x', mode: 'off' }] })), true);
  assert.equal(L.missionHasDarkRooms({ lighting: { defaultMode: 'off' }, rooms: { a: {} } }), true);
});

test('T with a modifier is left to the browser', () => {
  const player = readFileSync(join(js, 'core/player.js'), 'utf8');
  assert.match(player, /key === 't' && !event\.ctrlKey && !event\.metaKey && !event\.altKey/);
});

test('narrow screens: the torch sits under Menu and nothing overlaps the pill at 390x844 and 844x390', () => {
  const css = readFileSync(join(root, 'public/break_escape/css/hud.css'), 'utf8');
  assert.match(css, /@media \(max-width: 480px\) \{\s*#hud-torch-button \{ position: absolute; top: 66px; right: 0; \}/);
  const lanes = readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8');
  assert.match(lanes, /Math\.max\(44, Math\.floor\(\(menu - 8 - pr\.left\) \/ z\)\)/);
});

// A renderer as lighting.js sees it: a blend table, addBlendMode and the renderer's event emitter
function fakeRenderer({ max = true } = {}) {
  const listeners = {};
  const r = {
    gl: { ONE: 1, getExtension: (n) => (max && n === 'EXT_blend_minmax' ? { MAX_EXT: 0x8008 } : null) },
    blendModes: new Array(28).fill(null),
    added: 0,
    addBlendMode(func, equation) { this.added++; return this.blendModes.push({ func, equation }) - 1; },
    on: (name, fn) => { (listeners[name] ||= []).push(fn); },
    emit: (name) => { for (const fn of listeners[name] || []) fn(); },
    listeners
  };
  return r;
}

/** Draws the lift once with `renderer` in a room lit `ambient`; returns what was stamped. */
function stamp(renderer, ambient, lantern = null) {
  const ls = Object.create(L.LightingSystem.prototype);
  Object.assign(ls, { scene: { sys: { renderer } }, playerTorchLift: true, torchAngle: 0,
    torchBeamGeometry: () => ({ px: 0, py: 0, reach: 120 }) });
  const out = [];
  ls.stampTorchLift({ stamp: (key, frame, x, y, o) => out.push({ key, ...o }) }, 0, 0, { lantern }, { x: 0, y: 0 }, ambient);
  return out;
}

test('no MAX blend (canvas, or WebGL1 without the extension): an additive beam, no error', () => {
  const noExtension = fakeRenderer({ max: false });
  for (const r of [{}, { gl: null }, noExtension, undefined]) {
    const out = stamp(r, grey(0.5));
    assert.equal(out.length, 2);
    for (const s of out) assert.equal(s.blendMode, Phaser.BlendModes.ADD);
  }
  assert.equal(noExtension.added, 0);
});

test('MAX blend: registered once per renderer, again for a new game, a rebuilt blend table or a restored context', () => {
  const r = fakeRenderer();
  const first = stamp(r, grey(0.5))[0].blendMode;
  stamp(r, grey(0.5));
  assert.equal(r.added, 1);
  assert.equal(r.blendModes[first].equation, 0x8008);
  const next = fakeRenderer();   // a new game in the same page has a new renderer
  stamp(next, grey(0.5));
  assert.deepEqual([r.added, next.added], [1, 1]);
  r.blendModes = new Array(28).fill(null);   // the renderer set itself up again
  const again = stamp(r, grey(0.5))[0].blendMode;
  assert.equal(r.added, 2);
  assert.equal(r.blendModes[again].equation, 0x8008);
  r.emit('restorewebgl');   // same table, but WebGL1 needs the extension asking for again
  stamp(r, grey(0.5));
  stamp(r, grey(0.5));
  assert.equal(r.added, 3);
  assert.equal(r.listeners.restorewebgl.length, 1);
});

test('coloured lantern rooms: every channel is lifted to the beam colour and none past it, either way of blending', () => {
  const channels = (c) => [16, 8, 0].map((s) => (c >> s) & 255);
  const beam = channels(L.TORCH_LIFT_COLOR);
  for (const ambient of [0x30a050, 0xa03030, 0x102060, 0x2020ff, 0xff4040]) {
    for (const max of [true, false]) {
      const { tint, blendMode } = stamp(fakeRenderer({ max }), ambient)[0];
      channels(ambient).forEach((a, i) => {
        // MAX keeps the brighter of the two; ADD sums them
        const lit = blendMode === Phaser.BlendModes.ADD ? Math.min(255, a + channels(tint)[i]) : Math.max(a, channels(tint)[i]);
        assert.equal(lit, Math.max(a, beam[i]), `${ambient.toString(16)} channel ${i}, MAX ${max}`);
      });
    }
  }
  // Nothing short of the beam, or a lantern that makes it up: nothing added
  assert.equal(L.torchLiftFallbackTint(0xffffff), 0);
  assert.equal(L.torchLiftFallbackTint(0x101424, 1), 0);
});

test('textures: createLightTexture runs from nothing (fake textures) and every texture it makes is refreshed', () => {
  // A ReferenceError here (a setFilter on a name from another block) left every lit mission on Loading
  const made = new Map();
  const ctx = () => ({ fillStyle: '', fillRect() {}, putImageData() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createRadialGradient: () => ({ addColorStop() {} }) });
  const textures = {
    exists: (k) => made.has(k),
    createCanvas(key, w, h) {
      const t = { key, w, h, refreshed: 0, filter: null, getContext: ctx, refresh() { t.refreshed++; }, setFilter(f) { t.filter = f; } };
      made.set(key, t);
      return t;
    },
  };
  L.LightingSystem.prototype.createLightTexture.call({ scene: { textures } });
  assert.ok(made.size >= 5, `made ${[...made.keys()]}`);
  for (const t of made.values()) assert.ok(t.refreshed >= 1, `${t.key} refreshed`);
  for (const key of ['be_light_cone', 'be_light_cone_lift']) assert.equal(made.get(key)?.filter, Phaser.Textures.FilterMode.LINEAR, `${key} smooth`);
  const n = made.size;
  L.LightingSystem.prototype.createLightTexture.call({ scene: { textures } });
  assert.equal(made.size, n, 'a second run makes nothing new');
});

// ---- the picture beam (dim lit rooms): a layer over the light map, picture x (1 + beam) ----
function beamRig({ renderer = fakeRenderer(), on = true, caps = [] } = {}) {
  const ls = Object.create(L.LightingSystem.prototype);
  const stamps = [];
  const layer = { width: 0, height: 0, visible: null, blend: null, x: 0, y: 0, resized: 0,
    setOrigin() { return layer; }, setScale() { return layer; }, setDepth(d) { layer.depth = d; return layer; },
    setBlendMode(m) { layer.blend = m; return layer; }, setPosition(x, y) { layer.x = x; layer.y = y; return layer; },
    setVisible(v) { layer.visible = v; return layer; }, resize(w, h) { layer.width = w; layer.height = h; layer.resized++; },
    clear() { stamps.length = 0; }, beginDraw() {}, endDraw() {},
    stamp(key, frame, x, y, o) { stamps.push({ key, x, y, ...o }); } };
  const room = { map: { widthInPixels: 320, heightInPixels: 288 }, position: { x: 0, y: 0 } };
  window.rooms = { a: room, north: { map: { widthInPixels: 320, heightInPixels: 288 }, position: { x: 0, y: -224 } } };
  Object.assign(ls, { scene: { sys: { renderer }, add: { renderTexture: (x, y, w, h) => Object.assign(layer, { width: w, height: h }) } },
    lightMap: { width: 400, height: 360 }, playerTorchBeam: on, torchAngle: 0, fillCacheCount: -1,
    torchBeamGeometry: () => ({ px: 100, py: 100, reach: 120 }) });
  ls.drawTorchBeamLayer(-40, -40, { roomId: 'a', wallSurf: { cap: caps } }, { x: 100, y: 100 });
  return { ls, layer, stamps, renderer };
}

test('beam: 0.6 slightly warm in the middle; a floor of 76 becomes about 120 and black stays black', () => {
  const t = L.torchBeamTint(L.TORCH_BEAM_GAIN);
  const ch = [16, 8, 0].map((sh) => ((t >> sh) & 255) / 255);
  assert.ok(ch[0] > ch[2], 'warm: more red than blue');
  assert.ok(ch[0] - ch[2] < 0.1, 'only slightly');
  const lit = (d, g) => Math.min(255, d * (1 + g));   // source DST_COLOR, destination ONE
  const mid = lit(76, (ch[0] + ch[1] + ch[2]) / 3);
  assert.ok(mid >= 115 && mid <= 125, `floor 76 -> ${mid}`);
  assert.equal(lit(0, ch[0]), 0);
  assert.equal(L.torchBeamTint(0), 0);
  assert.equal(L.torchBeamTint(2), L.TORCH_BEAM_COLOR);
});

test('beam layer: over the light map with a DST_COLOR, ONE blend, beam on black, cut to the room, caps black', () => {
  const r = fakeRenderer();
  r.gl.DST_COLOR = 0x0306; r.gl.FUNC_ADD = 0x8006;
  const { layer, stamps } = beamRig({ renderer: r, caps: [{ x: 0, y: 0, w: 320, h: 8 }] });
  assert.equal(layer.visible, true);
  assert.deepEqual(r.blendModes[layer.blend], { func: [0x0306, 1], equation: 0x8006 });
  assert.ok(layer.depth > 100000 && layer.depth < 100001, 'over the light map, under the glow layer');
  assert.deepEqual([layer.width, layer.height, layer.x, layer.y], [400, 360, -40, -40]);
  const black = stamps.filter((s) => s.tint === 0);
  assert.equal(stamps[0].tint, 0, 'starts black');
  assert.deepEqual([stamps[0].x, stamps[0].y], [0, 0], 'the black fill covers the layer from its corner');
  const lights = stamps.filter((s) => s.tint !== 0);
  assert.deepEqual(lights.map((s) => s.key), ['be_light_soft', 'be_light_cone_lift']);
  for (const s of lights) assert.equal(s.blendMode, Phaser.BlendModes.ADD);
  assert.equal(lights[1].tint, L.torchBeamTint(L.TORCH_BEAM_GAIN));
  assert.ok(black.length >= 3, 'outside the room and its cap are blacked after the beam');
  assert.ok(stamps.indexOf(black[1]) > stamps.indexOf(lights[1]));
  // Drawn again: registered once, not made twice
  const again = beamRig({ renderer: r });
  assert.equal(r.added, 1);
  assert.equal(again.layer.visible, true);
});

test('beam layer: hidden when the beam is off; without WebGL a low additive beam', () => {
  const off = beamRig({ on: false });
  assert.equal(off.layer.visible, null, 'never made while off');
  const { ls, layer } = beamRig();
  ls.playerTorchBeam = false;
  ls.drawTorchBeamLayer(0, 0, { roomId: 'a' }, { x: 0, y: 0 });
  assert.equal(layer.visible, false);
  const canvas = beamRig({ renderer: {} });
  assert.equal(canvas.layer.blend, Phaser.BlendModes.ADD);
  const cone = canvas.stamps.find((s) => s.key === 'be_light_cone_lift');
  assert.equal(cone.tint, L.torchBeamTint(L.TORCH_BEAM_GAIN * L.TORCH_BEAM_FALLBACK));
});
