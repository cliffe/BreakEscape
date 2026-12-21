// A mapping condition that names an object by name or id the scenario no longer has is silently dead
// (#407 renamed an m10 object and HaX's kill/trace menu stopped opening). The validator reports it.
// Run with: node test/js/validator-stale-object-refs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const VALIDATOR = join(root, 'scripts/validate_scenario.rb');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

const MARK = 'stale object reference';

function run(mutate) {
  const dir = mkdtempSync(join(tmpdir(), 'validator-objrefs-'));
  try {
    const sdir = join(dir, 'test_objrefs');
    mkdirSync(sdir);
    const file = join(sdir, 'scenario.json.erb');
    const scenario = {
      scenario_id: 'test_objrefs', scenario_name: 'Object refs fixture', scenario_brief: 'Fixture.', startRoom: 'r1',
      player: { id: 'player', displayName: 'P', spriteSheet: 'female_office_worker_v2' },
      objectives: [], globalVariables: {},
      startItemsInInventory: [{ type: 'notes', name: 'Pocket Notes', id: 'pocket_notes' }],
      rooms: { r1: { type: 'room_office', connections: {}, objects: [
        { type: 'pc', name: 'Release Console', id: 'release_console', contents: [
          { type: 'key', name: 'Spare Key', id: 'spare_key' }] },
        { type: 'safe', name: "Boss's Safe", id: 'boss_safe', itemsHeld: [{ type: 'notes', name: 'Held Note', id: 'held_note' }] }
      ], npcs: [
        { id: 'handler', displayName: 'Handler', npcType: 'phone', storyPath: 'ink/handler.json', eventMappings: [] }
      ] } }
    };
    mutate(scenario);
    writeFileSync(file, JSON.stringify(scenario));
    writeFileSync(join(sdir, 'mission.json'), JSON.stringify({
      display_name: 'Fixture', description: 'Fixture.', difficulty_level: 1, secgen_scenario: null }));
    const r = rubySync([VALIDATOR, file, '--no-graph', '--no-lint', '--skip-ink', '--no-known-failures'],
      { env, cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });
    return r.stdout.split('\n').filter((l) => l.includes(MARK));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const withMappings = (mappings) => (s) => { s.rooms.r1.npcs[0].eventMappings = mappings; };
const interacted = (condition) => ({ eventPattern: 'object_interacted', condition, onceOnly: true });
const useFailed = (condition) => ({ eventPattern: 'npc_use_failed:ray', condition });

test('a name no object has is an ERROR, in single and double quotes, with === and ==', { skip }, () => {
  const lines = run(withMappings([
    interacted("data.objectName === 'Gone Name'"),
    interacted('data.objectName == "Other Gone Name"'),
  ]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /ERROR/);
  assert.match(lines[0], /eventMappings\[0\]/);
  assert.match(lines[0], /Gone Name/);
  assert.match(lines[1], /eventMappings\[1\]/);
  assert.match(lines[1], /Other Gone Name/);
});

test('names that exist (room object, contents, itemsHeld, inventory, apostrophe) give nothing', { skip }, () => {
  assert.deepEqual(run(withMappings([
    interacted("data.objectName === 'Release Console'"),
    interacted("data.objectName === 'Spare Key'"),
    interacted('data.objectName === "Boss\'s Safe"'),
    interacted("data.objectName === 'Held Note'"),
    interacted("data.objectName == 'Pocket Notes'"),
    interacted("data.objectName === 'Release Console' && globalVars.x === true"),
  ])), []);
});

test('an id nothing has is an ERROR, in either quote style and with == too', { skip }, () => {
  const lines = run(withMappings([
    useFailed("data.objectId === 'gone_id'"),
    useFailed('data.objectId == "gone_two"'),
  ]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /ERROR/);
  assert.match(lines[0], /gone_id/);
  assert.match(lines[0], /data\.objectId/);
  assert.match(lines[1], /gone_two/);
});

test('ids that exist (object, contents, itemsHeld, inventory, NPC) give nothing', { skip }, () => {
  assert.deepEqual(run(withMappings([
    useFailed("data.objectId === 'release_console'"),
    useFailed("data.objectId === 'spare_key'"),
    useFailed("data.objectId === 'held_note'"),
    useFailed("data.objectId === 'pocket_notes'"),
    useFailed("data.objectId === 'handler'"),
  ])), []);
});

test('an id inside a compound condition is read too', { skip }, () => {
  const lines = run(withMappings([useFailed("data.need === 'coffee' && data.objectId === 'gone_id'")]));
  assert.equal(lines.length, 1, lines.join('\n'));
});

test('mappings on a top-level NPC, an object, and a Hash-form mapping are all read', { skip }, () => {
  const lines = run((s) => {
    s.phoneNPCs = [{ id: 'ph', displayName: 'Ph', npcType: 'phone', eventMappings: [interacted("data.objectName === 'Gone A'")] }];
    s.rooms.r1.objects[0].eventMappings = [interacted("data.objectName === 'Gone B'")];
    s.rooms.r1.npcs[0].eventMappings = { 'object_interacted': { condition: "data.objectName === 'Gone C'" } };
  });
  assert.equal(lines.length, 3, lines.join('\n'));
  assert.ok(lines.some((l) => l.includes('Gone A') && l.includes('phoneNPCs[0]')));
  assert.ok(lines.some((l) => l.includes('Gone B')));
  assert.ok(lines.some((l) => l.includes('Gone C')));
});

test('includes() on a name no object contains is an ERROR; one that matches is fine', { skip }, () => {
  const lines = run(withMappings([
    interacted("data.objectName.includes('Console')"),
    interacted("data.objectName.includes('Nowhere')"),
  ]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /Nowhere/);
});

test('a condition that holds on no object-bearing event data is left alone', { skip }, () => {
  assert.deepEqual(run(withMappings([
    { eventPattern: 'global_variable_changed:x', condition: 'value === true' },
    interacted('data.objectName === data.other'),
    interacted('globalVars.objectName === "Gone"'),
    { eventPattern: 'npc_use_failed:ray', condition: "data.need === 'coffee'" },
  ])), []);
});

test('a missing id that looks engine-generated (<room>_<type>_<n>) is a WARNING, not an ERROR', { skip }, () => {
  const lines = run(withMappings([useFailed("data.objectId === 'r1_pc_3'")]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /WARNING/);
  assert.doesNotMatch(lines[0], /ERROR/);
});

test('data.objectId on object_interacted with a real id is clean; a missing id is an ERROR', { skip }, () => {
  assert.deepEqual(run(withMappings([
    interacted("data.objectId === 'release_console'"),
    interacted("data.objectId === 'release_console' && globalVars.x === true"),
  ])), []);
  const lines = run(withMappings([interacted("data.objectId === 'gone_console'")]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /ERROR/);
  assert.match(lines[0], /gone_console/);
});

test('objectName on an event that carries none is a WARNING', { skip }, () => {
  const lines = run(withMappings([useFailed("data.objectName === 'Release Console'")]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /WARNING/);
});

test('the objectName ERROR recommends data.objectId, with updating the name as the alternative', { skip }, () => {
  const lines = run(withMappings([interacted("data.objectName === 'Gone Name'")]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /Match on data\.objectId instead/);
  assert.match(lines[0], /update the literal/);
});

test('!== against a missing name is a WARNING (always true)', { skip }, () => {
  const lines = run(withMappings([interacted("data.objectName !== 'Gone Name'")]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /WARNING/);
});
