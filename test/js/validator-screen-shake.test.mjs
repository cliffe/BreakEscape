// scripts/validate_scenario.rb check_action_keys for the screen_shake action: known keys, number
// types, the clamp ranges (which must match apply-actions.js SCREEN_SHAKE) and inRooms rooms.
// Inline fixtures only.
// Run with: node test/js/validator-screen-shake.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
if (skip) console.error(`validator-screen-shake: skipped, ${skip}`);

const ruby = (expr, input) => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    input = JSON.parse(STDIN.read)
    puts JSON.generate(${expr})`;
  const r = rubySync(['-e', script], { input: JSON.stringify(input), encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};
const check = (actions) => ruby('check_action_keys(input)', {
  globalVariables: {},
  rooms: {
    plant: { npcs: [{ id: 'jun', npcType: 'person', eventMappings: [{ eventPattern: 'x', actions }] }] },
    hall: {}
  }
});
const errors = (l) => l.filter((s) => /ERROR/.test(s));
const warns = (l) => l.filter((s) => /WARNING/.test(s));

test('a bare screen_shake and one with every key in range are clean', { skip }, () => {
  assert.deepEqual(check([{ type: 'screen_shake' }]), []);
  assert.deepEqual(check([{ type: 'screen_shake', strength: 6, durationMs: 800, inRooms: ['plant', 'hall'] }]), []);
  assert.deepEqual(check([{ type: 'screen_shake', strength: 1, durationMs: 100 }]), []);
  assert.deepEqual(check([{ type: 'screen_shake', strength: 8, durationMs: 1500 }]), []);
});

test('out-of-range numbers warn (the engine clamps), and are not errors', { skip }, () => {
  const out = check([{ type: 'screen_shake', strength: 20, durationMs: 5000 }]);
  assert.equal(errors(out).length, 0, out.join('\n'));
  assert.equal(warns(out).length, 2, out.join('\n'));
  assert.match(out.join('\n'), /'strength' is 20, outside 1 to 8/);
  assert.match(out.join('\n'), /'durationMs' is 5000, outside 100 to 1500/);
  assert.equal(warns(check([{ type: 'screen_shake', strength: 0 }])).length, 1);
  assert.equal(warns(check([{ type: 'screen_shake', durationMs: 50 }])).length, 1);
});

test('a non-number, a non-array inRooms, an unknown room or an unknown key is reported', { skip }, () => {
  const bad = check([{ type: 'screen_shake', strength: 'big' }]);
  assert.ok(bad.some((s) => /'strength' must be a number/.test(s)), bad.join('\n'));
  const rooms = check([{ type: 'screen_shake', inRooms: 'plant' }]);
  assert.ok(rooms.some((s) => /'inRooms' must be an array/.test(s)), rooms.join('\n'));
  const unknownRoom = check([{ type: 'screen_shake', inRooms: ['plant', 'attic'] }]);
  assert.ok(unknownRoom.some((s) => /names room 'attic'/.test(s)), unknownRoom.join('\n'));
  const extra = check([{ type: 'screen_shake', intensity: 4 }]);
  assert.ok(extra.some((s) => /unknown key\(s\): intensity/.test(s)), extra.join('\n'));
});

test('a screen_shake on a game_loaded mapping warns, and only there', { skip }, () => {
  const scenario = (eventPattern, actions) => ({
    globalVariables: {},
    rooms: { plant: { npcs: [{ id: 'jun', npcType: 'person', eventMappings: [{ eventPattern, actions }] }] } }
  });
  const on = ruby('check_action_keys(input)', scenario('game_loaded', [{ type: 'screen_shake' }]));
  assert.equal(on.length, 1, on.join('\n'));
  assert.match(on[0], /WARNING.*screen_shake.*game_loaded/);
  assert.deepEqual(ruby('check_action_keys(input)', scenario('item_picked_up:x', [{ type: 'screen_shake' }])), []);
  assert.deepEqual(ruby('check_action_keys(input)', scenario('game_loaded', [{ type: 'play_sound', sound: 'klaxon' }])), []);
});

test('the validator ranges are the engine caps', { skip }, () => {
  const src = readFileSync(join(root, 'public/break_escape/js/systems/apply-actions.js'), 'utf8');
  const s = src.match(/strength: Object\.freeze\(\{ min: (\d+), max: (\d+)/);
  const d = src.match(/durationMs: Object\.freeze\(\{ min: (\d+), max: (\d+)/);
  assert.ok(s && d, 'apply-actions.js has SCREEN_SHAKE ranges');
  const fromRuby = ruby('SCREEN_SHAKE_RANGES', {});
  assert.deepEqual(fromRuby.strength, [Number(s[1]), Number(s[2])]);
  assert.deepEqual(fromRuby.durationMs, [Number(d[1]), Number(d[2])]);
});
