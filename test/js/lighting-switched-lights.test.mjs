// Extra lights with "switched": true go off with the room switch (lighting.js extraLightLevel).
// Run with: node test/js/lighting-switched-lights.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lighting-switched-'));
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
writeFileSync(join(dir, 'npc-sprite-style.mjs'), readFileSync(join(js, 'systems/npc-sprite-style.js'), 'utf8'));
writeFileSync(join(dir, 'room-hearing.mjs'), readFileSync(join(js, 'systems/room-hearing.js'), 'utf8'));
writeFileSync(join(dir, 'workstation-state.mjs'), readFileSync(join(js, 'systems/workstation-state.js'), 'utf8'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));

globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 },
  Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
globalThis.window = { gameState: { globalVariables: {} } };
const { LightingSystem, extraLightLevel } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

const roomStub = () => ({ position: { x: 0, y: 0 }, map: { widthInPixels: 320, heightInPixels: 320 } });
const sysStub = () => ({ config: {}, defaultMode: 'on', layoutPanels: LightingSystem.prototype.layoutPanels });

test('configureRoom keeps "switched" on an extra light, and leaves it false when not set', () => {
  const state = {};
  LightingSystem.prototype.configureRoom.call(sysStub(), state, roomStub(), {
    lights: [{ x: 2, y: 3, switched: true }, { x: 4, y: 5 }, { x: 6, y: 7, switched: 'yes' }]
  });
  assert.deepEqual(state.extraLights.map(l => l.switched), [true, false, true]);
});

test('a switched light follows the room level; others stay at 60% while the room is off', () => {
  // Lit room: both at full
  assert.equal(extraLightLevel({ switched: true }, true, 1), 1);
  assert.equal(extraLightLevel({}, true, 1), 1);
  // Dark room: the switched light is out, the other dims to 60%
  assert.equal(extraLightLevel({ switched: true }, false, 0), 0);
  assert.equal(extraLightLevel({}, false, 0), 0.6);
  // Mid fade: the switched light is at the fade level, the other holds its on/off value
  assert.equal(extraLightLevel({ switched: true }, false, 0.4), 0.4);
  assert.equal(extraLightLevel({ switched: false }, false, 0.4), 0.6);
});

test('the render loop reads extraLightLevel (no second copy of the rule)', () => {
  const src = readFileSync(join(js, 'systems/lighting.js'), 'utf8');
  assert.match(src, /l\.intensity \* t \* extraLightLevel\(l, state\.on, state\.level\) \* dip/);
  assert.match(src, /eachExtraLight\(state, this\.nowMs, dip, stampExtra, /);
});
