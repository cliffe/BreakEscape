// scripts/validate_scenario.rb check_action_keys for the glimpse action: required and unknown keys, a declared
// room, number types, the clamp ranges (which must match systems/glimpse.js GLIMPSE), and the sound key.
// Inline fixtures only.
// Run with: node test/js/validator-glimpse.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';
import { GLIMPSE } from '../../public/break_escape/js/systems/glimpse.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env, LANG: 'C.UTF-8' };
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
if (skip) console.error(`validator-glimpse: skipped, ${skip}`);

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
    quay: { npcs: [{ id: 'deep', npcType: 'person', spriteSheet: 'deep_one', eventMappings: [{ eventPattern: 'x', actions }] }] },
    porch: {}
  }
});
const good = (o = {}) => ({
  type: 'glimpse', room: 'quay', texture: 'deep_one', frame: 'walk_south_frame_000', tint: '#0b1418', alpha: 0.85,
  showPx: 30, edgeY: 8.5, xFromPlayer: 5, xRange: [2, 19], fadeMs: 250, sinkMs: 1050, settleMs: 0, ripple: true, ...o
});
const one = (o, re) => {
  const out = check([good(o)]);
  assert.equal(out.length, 1, out.join('\n'));
  assert.match(out[0], re);
};

test('a full glimpse, a bare one and a null sound are clean', { skip }, () => {
  assert.deepEqual(check([good()]), []);
  assert.deepEqual(check([{ type: 'glimpse', room: 'quay', texture: 'deep_one', edgeY: 8 }]), []);
  assert.deepEqual(check([good({ sound: null })]), []);
});

test('an unknown room, a missing required key and an unknown key are errors', { skip }, () => {
  one({ room: 'attic' }, /ERROR.*'room' names 'attic'/);
  one({ depth: 3 }, /ERROR.*unknown key\(s\): depth/);
  const out = check([{ type: 'glimpse' }]);
  for (const k of ['room', 'texture', 'edgeY']) assert.ok(out.some((s) => s.includes(`missing required key '${k}'`)), k);
});

test('bad values are reported', { skip }, () => {
  one({ edgeY: 'low' }, /ERROR.*'edgeY' must be a number/);
  for (const k of ['alpha', 'showPx', 'xFromPlayer', 'fadeMs', 'sinkMs', 'settleMs']) one({ [k]: 'x' }, new RegExp(`ERROR.*'${k}' must be a number`));
  one({ xRange: [9, 2] }, /ERROR.*'xRange' must be \[min, max\]/);
  one({ xRange: 4 }, /ERROR.*'xRange'/);
  one({ tint: 'black' }, /ERROR.*'tint' must be '#rrggbb'/);
  one({ ripple: 'yes' }, /ERROR.*'ripple' must be true or false/);
  one({ sound: '' }, /ERROR.*'sound' must be a sound key, or null/);
  one({ sound: 'no_such_sound' }, /ERROR.*'sound' 'no_such_sound' is not a preloaded sound/);
  one({ texture: 'kraken' }, /WARNING.*texture 'kraken' is no NPC's spriteSheet/);
});

test('numbers outside the engine ranges warn, and the ranges are the engine caps', { skip }, () => {
  const ranges = ruby('GLIMPSE_RANGES', {});
  assert.deepEqual(Object.keys(ranges).sort(), ['alpha', 'fadeMs', 'settleMs', 'showPx', 'sinkMs', 'xFromPlayer']);
  for (const [k, [lo, hi]] of Object.entries(ranges)) {
    assert.deepEqual([lo, hi], [GLIMPSE[k].min, GLIMPSE[k].max], k);
    assert.deepEqual(check([good({ [k]: lo }), good({ [k]: hi })]), [], k);
    one({ [k]: lo - 1 }, new RegExp(`WARNING.*'${k}'.*engine clamps`));
    one({ [k]: hi + 1 }, new RegExp(`WARNING.*'${k}'.*engine clamps`));
  }
});

// CL1: seenGlobal / missedGlobal on the action, and cameraLook's side, arrival and glimpse
test('the seen/missed pair: clean when both differ and are declared; the same name is an error', { skip }, () => {
  const withGlobals = (actions) => ruby('check_action_keys(input)', {
    globalVariables: { seen: false, missed: false },
    rooms: { quay: { npcs: [{ id: 'deep', npcType: 'person', spriteSheet: 'deep_one', eventMappings: [{ eventPattern: 'x', actions }] }] } }
  });
  assert.deepEqual(withGlobals([good({ seenGlobal: 'seen', missedGlobal: 'missed' })]), []);
  const same = withGlobals([good({ seenGlobal: 'seen', missedGlobal: 'seen' })]);
  assert.ok(same.some((s) => /ERROR.*seenGlobal and missedGlobal are both 'seen'/.test(s)), same.join('\n'));
  const half = withGlobals([good({ seenGlobal: 'seen' })]);
  assert.ok(half.some((s) => /seenGlobal without missedGlobal/.test(s)), half.join('\n'));
  const undeclared = withGlobals([good({ seenGlobal: 'seen', missedGlobal: 'gone' })]);
  assert.ok(undeclared.some((s) => /WARNING.*'gone', which is not a declared global/.test(s)), undeclared.join('\n'));
});

const lookIssues = (look) => ruby('camera_look_extra_issues("rail", input["rooms"]["rail"]["cameraLook"], input)', {
  globalVariables: { rail_watch: 0, seen: false, missed: false },
  rooms: { rail: { cameraLook: look, npcs: [{ id: 'deep', npcType: 'person', spriteSheet: 'deep_one' }] } }
});
const southLook = (o = {}) => ({
  y: 11, side: 'south', arrival: false, global: 'rail_watch', steps: [1], ms: 3000,
  glimpse: { texture: 'deep_one', edgeY: 11.5, seenGlobal: 'seen', missedGlobal: 'missed' }, ...o
});

test('cameraLook: a south look with a glimpse is clean; old settings are untouched', { skip }, () => {
  assert.deepEqual(lookIssues(southLook()), []);
  assert.deepEqual(lookIssues({ y: 0.5, global: 'rail_watch', steps: [35] }), []);
});

test('cameraLook: unknown side, arrival false without a global, seen = missed are errors', { skip }, () => {
  const has = (look, re) => { const out = lookIssues(look); assert.ok(out.some((s) => re.test(s)), out.join('\n')); };
  has(southLook({ side: 'west' }), /ERROR.*side 'west' is not 'north' or 'south'/);
  has(southLook({ global: undefined }), /ERROR.*arrival: false but no global/);
  has(southLook({ glimpse: { texture: 'deep_one', edgeY: 11.5, seenGlobal: 'seen', missedGlobal: 'seen' } }), /ERROR.*both 'seen'/);
  has(southLook({ arrival: 'no' }), /ERROR.*arrival must be true or false/);
  has(southLook({ glimpse: { texture: 'deep_one' } }), /ERROR.*missing required key 'edgeY'/);
  has(southLook({ glimpse: { texture: 'deep_one', edgeY: 11.5, room: 'deck' } }), /ERROR.*room 'deck' is not this room/);
  has(southLook({ glimpse: { texture: 'deep_one', edgeY: 11.5, depth: 2 } }), /ERROR.*unknown key\(s\): depth/);
});

test('cameraLook: a glimpse with no arrival: false warns that it replays, with or without steps', { skip }, () => {
  const warns = (look) => lookIssues(look).filter((s) => /WARNING.*replays on each page load/.test(s)).length;
  assert.equal(warns(southLook({ arrival: undefined, steps: undefined })), 1);
  assert.equal(warns(southLook({ arrival: true, steps: [] })), 1);
  assert.equal(warns(southLook({ steps: undefined })), 0);
  assert.equal(warns(southLook({ arrival: undefined })), 1);
  assert.equal(warns({ y: 0.5 }), 0, 'no glimpse, no warning');
});

test('cameraLook: arrival false with a global but no steps warns that it never plays', { skip }, () => {
  const re = /WARNING.*never plays and sets neither seenGlobal nor missedGlobal/;
  for (const steps of [undefined, []]) {
    const out = lookIssues(southLook({ steps }));
    assert.equal(out.length, 1, out.join('\n'));
    assert.match(out[0], re);
  }
  assert.ok(!lookIssues(southLook()).some((s) => re.test(s)));
});
