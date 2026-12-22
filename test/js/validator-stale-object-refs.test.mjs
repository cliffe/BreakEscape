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

test('a literal on the left of the comparison is read, in either quote style', { skip }, () => {
  const lines = run(withMappings([
    interacted("'Gone Name' === data.objectName"),
    useFailed('"gone_id" == data.objectId'),
    interacted("'Release Console' === data.objectName"),
  ]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /ERROR/);
  assert.match(lines[0], /Gone Name/);
  assert.match(lines[1], /gone_id/);
});

test('a left literal against a method call on the field is left alone', { skip }, () => {
  assert.deepEqual(run(withMappings([interacted("'gone' === data.objectName.toLowerCase()")])), []);
});

test('bracket and optional-chaining access are read like data.objectName', { skip }, () => {
  const lines = run(withMappings([
    interacted("data['objectName'] === 'Gone A'"),
    interacted('data["objectId"] === "gone_b"'),
    interacted("data?.objectName === 'Gone C'"),
    interacted("data?.['objectId'] === 'gone_d'"),
    interacted("data?.objectName?.includes('Gone E')"),
    interacted("data['objectName'] === 'Release Console' && data?.objectId === 'release_console'"),
  ]));
  assert.equal(lines.length, 5, lines.join('\n'));
  ['Gone A', 'gone_b', 'Gone C', 'gone_d', 'Gone E'].forEach((lit, i) => assert.match(lines[i], new RegExp(lit)));
});

test('startsWith() is read: a prefix nothing has is an ERROR, a real prefix is fine', { skip }, () => {
  const lines = run(withMappings([
    interacted("data.objectName.startsWith('Release')"),
    useFailed("data.objectId.startsWith('boss_')"),
    interacted("data.objectName.startsWith('Console')"),
    useFailed("data.objectId.startsWith('gone_')"),
  ]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /Console/);
  assert.match(lines[1], /gone_/);
});

test('a non-string condition and a mapping with no eventPattern are skipped without failing', { skip }, () => {
  assert.deepEqual(run(withMappings([
    { eventPattern: 'object_interacted', condition: true },
    { eventPattern: 'object_interacted', condition: null },
    { eventPattern: 'object_interacted', condition: ["data.objectName === 'Gone'"] },
    { condition: "data.objectName === 'Gone'" },
  ])), []);
});

test('an event type the validator does not know is still checked for objectId', { skip }, () => {
  const lines = run(withMappings([{ eventPattern: 'custom_thing_happened', condition: "data.objectId === 'gone_id'" }]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /ERROR/);
});

test('a * pattern with objectName is checked against names, with no "carries no objectName" warning', { skip }, () => {
  const lines = run(withMappings([
    { eventPattern: 'object_*', condition: "data.objectName === 'Release Console'" },
    { eventPattern: 'object_*', condition: "data.objectName === 'Gone Name'" },
  ]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /ERROR/);
  assert.doesNotMatch(lines[0], /carries no objectName/);
});

test('an escaped quote is part of the literal, on either side', { skip }, () => {
  assert.deepEqual(run(withMappings([
    interacted("data.objectName === 'Boss\\'s Safe'"),
    interacted("'Boss\\'s Safe' === data.objectName"),
  ])), []);
  const lines = run(withMappings([
    interacted("data.objectName === 'Gone\\'s A'"),
    interacted('"Gone \\"B\\"" === data.objectName'),
  ]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /name 'Gone's A'/);
  assert.match(lines[1], /name 'Gone "B"'/);
});

test('a literal joined to something else is a runtime value, on either side', { skip }, () => {
  assert.deepEqual(run(withMappings([
    interacted("data.objectName === 'Gone' + data.roomId"),
    interacted("data.objectName === 'Gone'.toLowerCase()"),
    interacted("data.roomId + 'Gone' === data.objectName"),
    interacted("'Gone' === data.objectName + data.roomId"),
    interacted("data.roomId + data.objectName === 'Gone'"),
    interacted("data.objectName.startsWith('Gone' + data.roomId)"),
  ])), []);
});

test('negated terms are left alone', { skip }, () => {
  assert.deepEqual(run(withMappings([
    interacted("!data.objectName.startsWith('Gone')"),
    interacted("!data?.objectName?.includes('Gone')"),
    interacted("!('Gone' === data.objectName)"),
    interacted("!(data.objectName === 'Gone')"),
    interacted("!(data.roomId === 'r1' && (data.objectName === 'Gone'))"),
    interacted("(data.objectName === 'Gone') === false"),
    interacted("data.objectName.includes('Gone') === false"),
  ])), []);
});

test('a term beside a negated group or a bracketed literal is still read', { skip }, () => {
  const lines = run(withMappings([
    interacted("!(data.roomId === ')') && data.objectName === 'Gone A'"),
    interacted("(data.objectName === 'Gone B' || data.roomId === 'r1')"),
  ]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /Gone A/);
  assert.match(lines[1], /Gone B/);
});

test('a left literal with !== is a WARNING', { skip }, () => {
  const lines = run(withMappings([interacted("'Gone' !== data.objectName")]));
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /WARNING.*always true/);
});

test('?.startsWith() and a plain template literal are read', { skip }, () => {
  const lines = run(withMappings([
    interacted("data?.objectName?.startsWith('Gone A')"),
    interacted('data.objectName === `Gone B`'),
    interacted('data.objectName === `Gone ${data.roomId}`'),
  ]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /Gone A/);
  assert.match(lines[1], /Gone B/);
});

test('messages follow the order of the terms in the condition', { skip }, () => {
  const lines = run(withMappings([interacted("'Gone B' === data.objectName || data.objectName === 'Gone A'")]));
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /Gone B/);
  assert.match(lines[1], /Gone A/);
});
