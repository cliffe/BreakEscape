// Room lighting variants (systems/lighting.js): a room's lighting block can carry
// `variants`, each a partial block with a condition; the first that holds is merged
// over the base. Used for m03's day/night switch.
// Run with: node --test test/js/lighting-room-variants.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// Copy lighting.js and its two imports into a temp dir, so it loads in isolation.
const dir = mkdtempSync(join(tmpdir(), 'lighting-'));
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
const { resolveRoomLighting } = await import(pathToFileURL(join(dir, 'lighting.mjs')).href);

const NIGHT = 'globalVars.clone_call_done === true';
const room = {
  ambient: '#e4e8ee',
  emitters: { reception_counter: { color: '#4de8ff', radius: 56 }, fire_alarm_point: [{ intensity: 0 }] },
  variants: [
    { condition: NIGHT, ambient: '#808aa0', panels: false,
      lights: [{ x: 5, y: 3 }],
      emitters: { reception_counter: { color: '#4de8ff', radius: 64, intensity: 0.75 } } },
  ],
};

test('no variants: the block is returned as it is, index -1', () => {
  const cfg = { mode: 'motion', offAfter: 75 };
  const r = resolveRoomLighting(cfg, {});
  assert.equal(r.index, -1);
  assert.deepEqual(r.cfg, cfg);
});

test('missing block resolves to an empty config', () => {
  const r = resolveRoomLighting(undefined, {});
  assert.equal(r.index, -1);
  assert.deepEqual(r.cfg, {});
});

test('by day the base block applies, without the variants key', () => {
  const r = resolveRoomLighting(room, { clone_call_done: false });
  assert.equal(r.index, -1);
  assert.equal(r.cfg.ambient, '#e4e8ee');
  assert.equal(r.cfg.variants, undefined);
  assert.equal(r.cfg.panels, undefined);
});

test('at night the variant is merged over the base', () => {
  const r = resolveRoomLighting(room, { clone_call_done: true });
  assert.equal(r.index, 0);
  assert.equal(r.cfg.ambient, '#808aa0');
  assert.equal(r.cfg.panels, false);
  assert.deepEqual(r.cfg.lights, [{ x: 5, y: 3 }]);
  // emitters merge by key: the variant's key wins, the base's other keys stay
  assert.equal(r.cfg.emitters.reception_counter.radius, 64);
  assert.deepEqual(r.cfg.emitters.fire_alarm_point, [{ intensity: 0 }]);
  assert.equal(r.cfg.variants, undefined);
  assert.equal(r.cfg.condition, undefined);
});

test('first matching variant wins; a variant with no condition always holds', () => {
  const cfg = { mode: 'on', variants: [
    { condition: 'globalVars.a === true', mode: 'dark' },
    { mode: 'motion' },
  ] };
  assert.equal(resolveRoomLighting(cfg, { a: true }).cfg.mode, 'dark');
  assert.equal(resolveRoomLighting(cfg, { a: false }).cfg.mode, 'motion');
  assert.equal(resolveRoomLighting(cfg, { a: false }).index, 1);
});

test('a broken condition does not hold', () => {
  const cfg = { mode: 'on', variants: [{ condition: 'globalVars.x ===', mode: 'dark' }] };
  assert.equal(resolveRoomLighting(cfg, {}).cfg.mode, 'on');
});

test('the base block is not changed by resolving', () => {
  const before = JSON.stringify(room);
  resolveRoomLighting(room, { clone_call_done: true });
  assert.equal(JSON.stringify(room), before);
});

// A tide event's dim variant (test_tide_lights): dark while the cost stands and the lights are not back,
// by the town's fix (back) or the player's reset of the board in the dark (reset).
const LIGHTS_OUT = 'globalVars.tide_lights_cost && !globalVars.tide_lights_back && !globalVars.tide_lights_reset';
const lodgeRoom = { mode: 'on', ambient: '#c2bcbc', variants: [
  { condition: LIGHTS_OUT, mode: 'dark', darkAmbient: '#5e5a6e', panels: false, flicker: false },
] };

test('cost && !back: dark while the cost stands, normal before it and once the lights are back', () => {
  const at = (cost, back) => resolveRoomLighting(lodgeRoom, { tide_lights_cost: cost, tide_lights_back: back });
  assert.equal(at(false, false).cfg.mode, 'on');
  assert.equal(at(true, false).cfg.mode, 'dark');
  assert.equal(at(true, false).cfg.panels, false);
  assert.equal(at(true, true).cfg.mode, 'on');
  assert.equal(at(true, true).index, -1);
  assert.equal(at(true, true).cfg.panels, undefined);
});

test('cost && !back after a reload: the globals as restored decide, with cost alone or both set', () => {
  // A reload resolves from the saved globals only, with no earlier state to carry over.
  const reload = (saved) => resolveRoomLighting(JSON.parse(JSON.stringify(lodgeRoom)), JSON.parse(JSON.stringify(saved)));
  assert.equal(reload({ tide_lights_cost: true, tide_lights_back: false }).cfg.mode, 'dark');
  assert.equal(reload({ tide_lights_cost: true }).cfg.mode, 'dark', 'back not yet written');
  assert.equal(reload({ tide_lights_cost: true, tide_lights_back: true }).cfg.mode, 'on');
});

test('cost && !back && !reset: the player\'s reset in the dark brings the lights back at once, also after a reload', () => {
  const at = (g) => resolveRoomLighting(JSON.parse(JSON.stringify(lodgeRoom)), JSON.parse(JSON.stringify(g)));
  assert.equal(at({ tide_lights_cost: true, tide_lights_reset: false }).cfg.mode, 'dark');
  assert.equal(at({ tide_lights_cost: true, tide_lights_reset: true }).cfg.mode, 'on');
  assert.equal(at({ tide_lights_cost: true, tide_lights_reset: true }).index, -1);
  assert.equal(at({ tide_lights_cost: false, tide_lights_reset: true }).cfg.mode, 'on', 'reset before the blackout');
});
