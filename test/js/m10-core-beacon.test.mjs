// m10 core: the red lamp over the service door warns of WREN's entry, and the dead
// wren_stopped mapping stays retired in place.
// Run with: node test/js/m10-core-beacon.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');

// Copy lighting.js and its imports into a temp dir, so it loads in isolation.
const dir = mkdtempSync(join(tmpdir(), 'm10-beacon-'));
const copy = (from, to, swaps = []) => writeFileSync(join(dir, to),
    swaps.reduce((s, [a, b]) => s.replace(a, b), readFileSync(join(js, from), 'utf8')));
copy('utils/constants.js', 'constants.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/conditional-text.js', 'conditional-text.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
for (const n of ['npc-sprite-style', 'room-hearing', 'workstation-state', 'npc-los']) copy(`systems/${n}.js`, `${n}.mjs`);
copy('systems/lighting.js', 'lighting.mjs', [
    ["'../utils/constants.js'", "'./constants.mjs'"],
    ["'../utils/conditional-text.js'", "'./conditional-text.mjs'"],
    ["'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'"],
    ["'./room-hearing.js'", "'./room-hearing.mjs'"],
    ["'./workstation-state.js'", "'./workstation-state.mjs'"],
    ["'./npc-los.js'", "'./npc-los.mjs'"],
]);
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), DegToRad: (d) => d * Math.PI / 180, Vector2: class { constructor() { this.x = 0; this.y = 0; } } } };
globalThis.window = { gameState: { globalVariables: {} } };
const { LightingSystem } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

const ERB = readFileSync(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');
const fromCore = ERB.slice(ERB.indexOf('"type": "room_m10_core"'));
const block = JSON.parse(fromCore.match(/"lighting": (\{.*\}),\n/)[1]);

function fakeImage() {
    const img = {};
    for (const m of ['setBlendMode', 'setVisible', 'setDepth', 'setTint', 'setScale', 'setPosition', 'setAlpha']) img[m] = () => img;
    img.destroy = () => {};
    return img;
}

// The lamp's glow under the given globals, through the engine's own emitter code.
function lamp(globals) {
    window.gameState.globalVariables = { wren_entering: false, wren_at_core: false, wren_held: false, ending: '', ...globals };
    const sys = Object.create(LightingSystem.prototype);
    sys.scene = { add: { image: () => fakeImage() } };
    sys.config = {};
    const state = { roomId: 'core', emitters: [] };
    sys.configureRoom(state, { map: { widthInPixels: 320, heightInPixels: 320 }, position: { x: 0, y: 0 } }, block);
    sys.buildEmitters(state, [{ scenarioData: null, texture: { key: 'm10_beacon_red1' }, displayWidth: 12, displayHeight: 16, active: true, visible: true }]);
    sys.resolveEmitters(state);
    assert.equal(state.emitters.length, 1, 'the lamp sprite has an emitter record');
    return state.emitters[0].def;
}

const lit = (def) => def != null && def.color === 0xff3020 && def.intensity > 0;

test('dark before WREN comes in', () => {
    assert.equal(lamp({}), null);
});

test('lit red as the service door opens', () => {
    assert.ok(lit(lamp({ wren_entering: true })));
});

test('stays lit while she is in the core, held or not', () => {
    assert.ok(lit(lamp({ wren_entering: true, wren_at_core: true })));
    assert.ok(lit(lamp({ wren_entering: true, wren_at_core: true, wren_held: true })));
});

test('dark once any ending is chosen', () => {
    for (const ending of ['joined', 'other']) {
        assert.equal(lamp({ wren_entering: true, ending }), null);
        assert.equal(lamp({ wren_entering: true, wren_at_core: true, ending }), null);
    }
});

test('never lit on routes where she was stopped', () => {
    assert.equal(lamp({ wren_held: true }), null);
    // Double-cross: she is taken in the core without ever coming through the door.
    assert.equal(lamp({ wren_at_core: true, sleeper_caught: true }), null);
});

test('the wren_stopped row is retired in place', () => {
    const rows = ERB.split('\n').filter((l) => l.includes('global_variable_changed:wren_stopped'));
    assert.equal(rows.length, 1);
    assert.match(rows[0], /"condition": "false"/);
});

test('Kowalczyk\'s body stays on the floor when the player wins the fight', () => {
    const row = ERB.split('\n').find((l) => l.includes('global_variable_changed:wren_at_core') && l.includes('globalVars.wren_entering === true'));
    const { condition, setVisible } = JSON.parse(row.trim().replace(/,$/, ''));
    assert.equal(setVisible, false);
    const hides = (globalVars) => Function('value', 'globalVars', `return (${condition});`)(true, globalVars);
    assert.equal(hides({ wren_entering: true, wren_down: true }), false);
    assert.equal(hides({ wren_entering: true, wren_down: false }), true);
});
