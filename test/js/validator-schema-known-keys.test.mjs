// The scenario schema (scripts/scenario-schema.json) is the validator's one list of known keys
// (schema cleanup slice 1, docs/achitechture/SCHEMA_CLEANUP_BUILD_LOG.md):
//   1. check_unknown_fields keeps no hand-written key list;
//   2. a key the schema declares never gets an unknown-key warning, an undeclared one gets one
//      warning, in every open block (top level, rooms, objects, NPCs, behaviour, event mappings,
//      timers, music events, triggerOnInteract);
//   3. every key the schema declares is named in engine, server or tools source (not the validator
//      or the schema, which would match themselves) or is on the short no-reader list; a name match
//      anywhere is all this proves. For the blocks slice 1 rewrote it is stricter: music events,
//      timers and behavior.hostile check every declared key as a property access (`entry.key`,
//      `timer.key`, `hostile?.key`) in that block's reader files, comments removed; triggerOnInteract
//      actions check only the keys slice 1 added there (apply-actions.js reads the rest by
//      destructuring, passes the object on, or the server reads them). The old dead keys (task_id,
//      aim_id, volume, loop, fadeIn, fadeOut) fail that check. Validator-only opt-outs
//      (VALIDATOR_ONLY) are deliberate and never queued for retirement.
// Run with: node --test test/js/validator-schema-known-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const VALIDATOR = join(root, 'scripts/validate_scenario.rb');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

const unknownFields = (scenario) => {
  const script = `$PROGRAM_NAME = 'x'
require ${JSON.stringify(VALIDATOR)}
puts JSON.generate(check_unknown_fields(JSON.parse(STDIN.read)))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop())
    .filter((w) => /unknown field '|not recognized in the schema/.test(w));
};

test('check_unknown_fields keeps no hand-written list of known keys', () => {
  const rb = readFileSync(VALIDATOR, 'utf8');
  const start = rb.indexOf('def check_unknown_fields(');
  assert.ok(start >= 0);
  const end = rb.indexOf('\ndef ', start + 1);
  const body = rb.slice(start, end);
  assert.doesNotMatch(body, /known_[a-z_]+\s*=\s*%w\[/, 'a known_... = %w[...] key list is back in check_unknown_fields');
  assert.match(body, /schema_unknown_key_warnings\(json_data, BreakEscape::ScenarioSchema\.root/);
  for (const name of ['known_top_level', 'known_room_fields', 'known_npc_fields', 'known_item_fields',
    'known_event_mapping_fields', 'known_behavior_fields']) {
    assert.ok(!rb.includes(name), `${name} is still in the validator`);
  }
});

const npc = (extra = {}) => ({
  id: 'guard', npcType: 'person', storyPath: 'x.json',
  itemsHeld: [{ type: 'badge', name: 'Badge', ...(extra.itemsHeld || {}) }],
  behavior: { facePlayer: true, staticSprite: false, hostile: { maxHP: 3, fightStyle: 'guarded', ...(extra.hostile || {}) }, patrol: { multiRoom: false, ...(extra.patrol || {}) }, ...(extra.behavior || {}) },
  eventMappings: [{ eventPattern: 'item_picked_up:*', endingCheck: true, voiced: true, unlockDoor: 'vault', ...(extra.mapping || {}) }],
  ...(extra.npc || {})
});

const declaredScenario = (extra = {}) => ({
  name: 'Fixture', description: 'Fixture', validSprites: ['a'], timedMessages: [], showTitleScreen: false,
  timers: [{ id: 't1', delayMs: 10, startOnGlobal: 'go', showCountdown: true, label: 'Soon', actions: [
    { type: 'hint', title: 'T', message: 'M', ...(extra.timerAction || {}) },
    { type: 'emit_event', event_name: 'ping' },
    { type: 'complete_task', taskId: 'task1' },
    { type: 'set_global', key: 'flag', value: true },
    { type: 'lighting_dip', level: 0.5, ms: 1200 },
    { type: 'unlock_door', room_id: 'vault' },
    { type: 'give_item', item: { type: 'key', id: 'grant_key', name: 'Key', ...(extra.grant || {}) } }
  ], ...(extra.timer || {}) }],
  music: { events: [{ trigger: 'game_loaded', playlist: 'calm', fade: true, condition: 'value === true', autoStop: true, credits: [], ...(extra.music || {}) }] },
  accountProfiles: { staff: { for: { roles: ['staff'] }, contents: [{ type: 'file', id: 'f1', name: 'F', ...(extra.profile || {}) }] } },
  startItemsInInventory: [{ type: 'notes', name: 'Notes', ...(extra.start || {}) }],
  objectives: [{
    aimId: 'a1', title: 'Aim', status: 'active', order: 1, ...(extra.objective || {}),
    tasks: [{ taskId: 'task1', title: 'Task', type: 'custom', status: 'active', ...(extra.task || {}) }]
  }],
  rooms: {
    vault: {
      type: 'room_office', connections: {}, doors: [{ connectedRoom: 'lobby', direction: 'north', ...(extra.door || {}) }], chatBackground: 'bg.png', lockedHint: 'Locked.', combination: '1234',
      objects: [{
        type: 'pc', id: 'pc1', name: 'PC', labUrl: 'https://example.invalid/lab', blocksSight: true, onPairSetGlobal: 'paired',
        combination: '1234', important: true, puzzle_graph_role: 'clue',
        triggerOnInteract: [{ type: 'complete_task', taskId: 'task1', ...(extra.action || {}) },
          { type: 'set_costume', id: 'guard' }, { type: 'revoke_card', card_id: 'c1' }, { type: 'remove_item', item: 'badge' }],
        contents: [{ type: 'note', name: 'Note', ...(extra.contents || {}) }],
        ...(extra.object || {})
      }],
      npcs: [npc(extra)],
      ...(extra.room || {})
    }
  },
  ...(extra.top || {})
});

test('declared keys are known: the old false warnings and the old unchecked keys print nothing', { skip }, () => {
  const lines = unknownFields(declaredScenario());
  assert.deepEqual(lines, [], lines.join('\n'));
});

test('an undeclared key in each open block is one warning naming it', { skip }, () => {
  const blocks = ['top', 'room', 'object', 'npc', 'behavior', 'mapping', 'timer', 'music', 'action', 'timerAction',
    'grant', 'profile', 'start', 'contents', 'itemsHeld', 'objective', 'task', 'door', 'hostile', 'patrol'];
  for (const where of blocks) {
    const key = `zz_${where}`;
    const lines = unknownFields(declaredScenario({ [where]: { [key]: 1 } }));
    assert.equal(lines.length, 1, `${where}: ${lines.join('\n')}`);
    assert.ok(lines[0].includes(`'${key}'`), `${where}: ${lines[0]}`);
  }
});

test('phoneNPCs gets only the existing ERROR, not an unknown-key line', { skip }, () => {
  const lines = unknownFields({ ...declaredScenario(), phoneNPCs: [npc()] });
  assert.deepEqual(lines, [], lines.join('\n'));
});

test('timer actions of every action type give no unknown-key warning, and roomId is not suggested for unlock_door', { skip }, () => {
  const lines = unknownFields(declaredScenario());
  assert.deepEqual(lines, [], lines.join('\n'));
  const bad = unknownFields(declaredScenario({ timerAction: { zz_key: 1 } }));
  assert.equal(bad.length, 1);
  assert.ok(!/roomId/.test(bad[0]));
});

// Validator opt-outs: the schema declares them for the validator only ("Validator opt-out, no effect
// in the game"; "The onceOnly overlap check reads these"), and scenarios use them on purpose. They are
// exempt like puzzle_graph_* author metadata and must not be retired.
const VALIDATOR_ONLY = ['fireOnlyWhenLoaded', 'mutuallyExclusiveGlobals',
  // E3 step-away strings: episode-runner-minigame.js reads them as `${prefix}Waiting`, `${prefix}ReadyWait`
  // and `${prefix}Heading` (the prefix is a beat's `strings`), so the literal key never appears.
  'stepAwayWaiting', 'stepAwaySlip', 'stepAwaySlipHeading', 'stepAwaySlipGo', 'stepAwaySaving', 'stepAwayWaitingOutcome', 'stepAwayReadyWait', 'worldBeat', 'worldBeatHeading', 'worldBeatWaiting', 'worldBeatReadyWait', 'worldBeatGo', 'worldBeatSkip', 'worldBeatBack', 'worldBeatTag', 'worldBeatTime',
  'worldBeatTrap', 'worldBeatTrapHeading', 'worldBeatTrapWaiting', 'worldBeatCafe', 'worldBeatCafeHeading', 'worldBeatCafeWaiting'];

// Keys the schema declares that nothing reads (no engine, server or tools source names them).
// Slice 2 of the schema cleanup retires or explains each; remove an entry once it has a reader or
// leaves the schema. The test fails on a stale entry as well as on a new key with no reader.
const NO_READER = [
    'sandboxRecapMoveUnfinished', // read by a built name, `${moveKey}Unfinished` (debrief-view.js)
  'canScanBluetooth',     // item
  'durationTargetMin',    // social awareness episode
  'externalVariables',    // npc
  'genericValues',        // social phish target primedFor
  'persistentVariables',  // npc
  'reportAlwaysVisible',  // social awareness defend: "Reserved, not read"
  'showTitleScreen',      // top level: "No reader on main"
  'walkFrameEnd',         // player and npc spriteConfig
  'walkFrameStart',       // player and npc spriteConfig
  // social.deduction: every key now has a reader (twistNote: DL9(d), P10-C2b). A new key goes here until its reader
  // lands: the test fails on a stale entry.
];

const declaredKeys = (schema) => {
  const out = new Set();
  const walk = (n) => {
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (!n || typeof n !== 'object') return;
    for (const [k, v] of Object.entries(n)) {
      if (k === 'properties' && v && typeof v === 'object' && !Array.isArray(v)) {
        for (const [p, sub] of Object.entries(v)) { if (!p.startsWith('_')) out.add(p); walk(sub); }
      } else {
        walk(v);
      }
    }
  };
  walk(schema);
  return out;
};

const sourceText = () => {
  const exts = new Set(['.js', '.mjs', '.rb', '.erb', '.py']);
  const parts = [];
  const visit = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name.endsWith('.bak')) continue;
      const p = join(dir, name);
      if (p === VALIDATOR) continue;  // the validator names every key it warns about
      const st = statSync(p);
      if (st.isDirectory()) visit(p);
      else if (exts.has(extname(name))) parts.push(readFileSync(p, 'utf8'));
    }
  };
  for (const d of ['public/break_escape/js', 'app', 'lib', 'scripts']) visit(join(root, d));
  return parts.join('\n');
};

test('every declared key has a reader, or is on the short no-reader list', () => {
  const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
  const keys = declaredKeys(schema);
  const src = sourceText();
  const read = (k) => new RegExp(`(^|[^A-Za-z0-9])${k.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}($|[^A-Za-z0-9])`).test(src);
  // puzzle_graph_* is author metadata for the dungeon graph, which may name it only by its prefix.
  const unread = [...keys].filter((k) => !k.startsWith('puzzle_graph_') && !VALIDATOR_ONLY.includes(k) && !read(k)).sort();
  assert.deepEqual(unread.filter((k) => !NO_READER.includes(k)), [], 'declared keys nothing reads (add a reader, drop the key, or list it in NO_READER for slice 2)');
  assert.deepEqual(NO_READER.filter((k) => !unread.includes(k)), [], 'NO_READER entries that now have a reader or are no longer declared');
});

// The blocks slice 1 rewrote: each declared key must be read as a property access in the reader
// files of that block, with comments removed.
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const readerText = (files) => files.map((f) => stripComments(readFileSync(join(root, f), 'utf8'))).join('\n');
const accessed = (text, key, receivers) =>
  new RegExp(`\\b(?:${receivers})\\??\\.${key}\\b`).test(text);
const schemaJson = () => JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));

const READER_BLOCKS = {
  'music events': {
    files: ['public/break_escape/js/music/scenario-music-events.js', 'public/break_escape/js/music/closing-sequence.js',
      'public/break_escape/js/music/ending-audio.js'],
    receivers: 'entry|ev|found\\.entry|record',
    keys: (s) => Object.keys(s.properties.music.properties.events.items.properties)
  },
  'triggerOnInteract actions': {
    files: ['public/break_escape/js/systems/apply-actions.js'],
    receivers: 'action',
    keys: () => ['taskId', 'capture', 'costume', 'card_id', 'id']
  },
  timers: {
    files: ['public/break_escape/js/ui/scenario-timer-dispatcher.js', 'public/break_escape/js/ui/scenario-timer.js'],
    receivers: 'timer|nextTimer',
    keys: (s) => Object.keys(s.properties.timers.items.properties)
  },
  'behavior.hostile': {
    files: ['public/break_escape/js/systems/npc-behavior.js', 'public/break_escape/js/systems/npc-hostile.js',
      'public/break_escape/js/systems/hostile-config.js',
      'public/break_escape/js/systems/npc-combat.js'],  // revealGraceMs: inRevealGrace
    receivers: 'hostile|hostileConfig|config\\.hostile|this\\.config\\.hostile',
    // hostile is a oneOf (boolean | object): the keys are the object member's properties
    keys: (s) => {
      const h = s.definitions.npc.properties.behavior.properties.hostile;
      const member = (h.oneOf || []).find((m) => m && m.type === 'object') || h;
      return Object.keys(member.properties || {});
    }
  }
};

test('keys of the rewritten blocks are read as property accesses in their reader files', () => {
  const schema = schemaJson();
  for (const [name, spec] of Object.entries(READER_BLOCKS)) {
    const text = readerText(spec.files);
    assert.ok(spec.keys(schema).length > 0, `${name}: no declared keys found (a oneOf hides them?)`);
    const missing = spec.keys(schema).filter((k) => !accessed(text, k, spec.receivers));
    assert.deepEqual(missing, [], `${name}: declared keys with no reader access in ${spec.files.join(', ')}`);
  }
});

test('the old dead keys fail the reader check on their blocks', () => {
  const music = READER_BLOCKS['music events'];
  const musicText = readerText(music.files);
  for (const k of ['volume', 'loop', 'fadeIn', 'fadeOut']) {
    assert.ok(!accessed(musicText, k, music.receivers), `music event key ${k} is read`);
  }
  const actions = READER_BLOCKS['triggerOnInteract actions'];
  const actionText = readerText(actions.files);
  for (const k of ['task_id', 'aim_id']) {
    assert.ok(!accessed(actionText, k, actions.receivers), `action key ${k} is read`);
  }
  const keys = Object.keys(schemaJson().properties.music.properties.events.items.properties);
  for (const k of ['volume', 'loop', 'fadeIn', 'fadeOut']) assert.ok(!keys.includes(k), `${k} is declared on music events again`);
  const actionKeys = Object.keys(schemaJson().definitions.action.properties);
  for (const k of ['task_id', 'aim_id']) assert.ok(!actionKeys.includes(k), `${k} is declared on actions again`);
});

test('room-level password pad options doors.js reads are declared, so no unknown-field warning', { skip }, () => {
  const room = { type: 'room_office', connections: {}, locked: true, lockType: 'password', requires: 'x',
    passwordHint: 'h', showHint: true, postitNote: 'n', showPostit: true, showKeyboard: true };
  const w = unknownFields({ scenario_brief: 'x', startRoom: 'a', rooms: { a: room } });
  assert.deepEqual(w.filter((m) => /passwordHint|showHint|postitNote|showPostit|showKeyboard/.test(m)), []);
});

// F2 (deduction milestone R1): an id (string or list) as `item` belongs to remove_item and
// remove_world_item only; give_item takes the item object (apply-actions.js).
test('schema: give_item.item must be an object; string and list ids are for remove_item and remove_world_item', { skip }, () => {
  const script = `$PROGRAM_NAME = 'x'
require 'json'
require 'set'
require 'json-schema'
sch = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
doc = { 'definitions' => sch['definitions'], '$ref' => '#/definitions/action' }
cases = JSON.parse(STDIN.read)
puts JSON.generate(cases.map { |a| JSON::Validator.fully_validate(doc, a).size })`;
  const cases = [
    { type: 'give_item', item: { type: 'key', name: 'Key' } },
    { type: 'give_item', item: 'key_id' },
    { type: 'give_item', item: ['key_id'] },
    { type: 'remove_item', item: 'key_id' },
    { type: 'remove_item', item: ['a', 'b'] },
    { type: 'hint', item: 'key_id' },
    { type: 'hint', message: 'x' },
  ];
  const r = rubySync(['-e', script], { input: JSON.stringify(cases), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  const n = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.deepEqual(n.map((x) => x > 0), [false, true, true, false, false, true, false]);
});

// lints_extra X15 (P10-C2b): remove_world_item is an action type (apply-actions.js), with roomId or roomIds; a
// EQ13: flagRewards accepts grant_facts. In a deduction case the server's flag rewards (games_controller.rb
// process_flag_rewards) earn its facts; without a case it still answers 'unknown' and earns nothing.
test('X15 schema: remove_world_item is an action type; flagRewards accepts grant_facts (EQ13)', { skip }, () => {
  const script = `$PROGRAM_NAME = 'x'
require 'json'
require 'set'
require 'json-schema'
sch = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
cases = JSON.parse(STDIN.read)
puts JSON.generate(cases.map { |(ref, a)| JSON::Validator.fully_validate({ 'definitions' => sch['definitions'], '$ref' => "#/definitions/#{ref}" }, a).size })`;
  const cases = [
    ['action', { type: 'remove_world_item', item: 'mug' }],
    ['action', { type: 'remove_world_item', item: 'mug', roomIds: ['a', 'b'] }],
    ['action', { type: 'remove_world_item', item: { id: 'mug' } }], // apply-actions.js reads a string id only
    ['action', { type: 'remove_world_items', item: 'mug' }],
    ['flagReward', { type: 'grant_fact', fact: 'f' }],
    ['flagReward', { type: 'grant_facts', facts: ['f'] }],
    ['flagReward', { type: 'grant_facts', facts: 'f' }], // review R2-1: the server withholds only an array
  ];
  const r = rubySync(['-e', script], { input: JSON.stringify(cases), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  const n = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.deepEqual(n.map((x) => x > 0), [false, false, true, true, false, false, true]);
});

// lints_extra X20 (P10-C2b): an action's facts, place and route are known only on the types apply-actions.js reads
// them for (x-type-only): facts on grant_facts and deduction_tamper, place on grant_facts, route on grant_fact and
// grant_facts. Any other type still warns.
test('X20: facts, place and route are known keys on grant_fact, grant_facts and deduction_tamper only', { skip }, () => {
  const obj = (actions) => ({ scenario_brief: 'x', startRoom: 'a',
    rooms: { a: { type: 'room_office', connections: {}, objects: [{ id: 'log', type: 'notes', name: 'Log', triggerOnInteract: actions }] } } });
  const quiet = unknownFields(obj([
    { type: 'grant_facts', facts: ['f'], place: 'the log', route: 0 },
    { type: 'grant_fact', fact: 'f', route: 1 },
    { type: 'deduction_tamper', facts: ['f'] },
  ]));
  assert.deepEqual(quiet.filter((m) => /'(facts|place|route)'/.test(m)), [], quiet.join('\n'));
  const loud = unknownFields(obj([
    { type: 'set_global', key: 'k', value: true, facts: ['f'] },
    { type: 'grant_fact', fact: 'f', place: 'the log' },
    { type: 'hint', message: 'm', route: 2 },
  ]));
  assert.equal(loud.filter((m) => /unknown field '(facts|place|route)'/.test(m)).length, 3, loud.join('\n'));
});

// review X3 R3-1: a grant_facts action's facts must be an array of strings; other action types stay loose (X20 above)
test('X20b schema: a grant_facts action with a string or object facts is a schema error; an array and other types are not', { skip }, () => {
  const script = `$PROGRAM_NAME = 'x'
require 'json'
require 'set'
require 'json-schema'
sch = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
cases = JSON.parse(STDIN.read)
puts JSON.generate(cases.map { |a| JSON::Validator.fully_validate({ 'definitions' => sch['definitions'], '$ref' => '#/definitions/action' }, a).size })`;
  const cases = [
    { type: 'grant_facts', facts: ['f'] },
    { type: 'grant_facts', facts: 'f' },
    { type: 'grant_facts', facts: { f: true } },
    { type: 'grant_facts', facts: [1] },
    { type: 'deduction_tamper', facts: 'f' },
  ];
  const r = rubySync(['-e', script], { input: JSON.stringify(cases), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  const n = JSON.parse(r.stdout.trim().split('\n').pop()).map((x) => x > 0);
  assert.deepEqual(n, [false, true, true, true, false]);
});

// review R1 F2: facts, place and route carry no JSON-schema type, so another action type is no stricter than before
test('X20 schema: a wrongly typed facts, place or route on another action type raises no schema error', { skip }, () => {
  const script = `$PROGRAM_NAME = 'x'
require 'json'
require 'set'
require 'json-schema'
sch = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
cases = JSON.parse(STDIN.read)
puts JSON.generate(cases.map { |a| JSON::Validator.fully_validate({ 'definitions' => sch['definitions'], '$ref' => '#/definitions/action' }, a).size })`;
  const cases = [
    { type: 'set_global', key: 'k', value: true, route: 'oops', facts: 'str', place: 5 },
    { type: 'grant_facts', facts: ['f'], place: 'the log', route: 0 },
    { type: 'grant_fact', fact: 'f', route: 1 },
  ];
  const r = rubySync(['-e', script], { input: JSON.stringify(cases), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), [0, 0, 0]);
});

// Cult penalty plan E-A1: the opt-in task keys, the set_global syncSoon, the conclusionScreen deferToMusic and the
// music event caseClosedLine are declared once in the schema and read by the engine (the music-event key is covered
// by the reader check above). None is a retired key.
test('the E-A1 task, action and conclusionScreen keys are declared in the schema and read by the engine', () => {
  const schema = schemaJson();
  const task = schema.definitions.objective?.properties?.tasks?.items?.properties
    || JSON.stringify(schema).includes('"requireServerGlobal"');
  assert.ok(task, 'the task keys are declared');
  const text = JSON.stringify(schema);
  const serverText = stripComments(readFileSync(join(root, 'app/models/break_escape/game.rb'), 'utf8').replace(/^\s*#.*$/gm, ''));
  const clientText = readerText(['public/break_escape/js/systems/objectives-manager.js', 'public/break_escape/js/systems/ending-check.js',
    'public/break_escape/js/systems/apply-actions.js']);
  for (const key of ['requireServerGlobal', 'refuseWhenServerGlobal', 'skipsOnComplete', 'scored', 'conclusionCredit']) {
    assert.ok(text.includes(`"${key}"`), `${key} is declared`);
    assert.ok(serverText.includes(`'${key}'`), `${key} is read by game.rb`);
  }
  assert.ok(text.includes('"endingCheck"') && /task\.endingCheck/.test(clientText), 'endingCheck is read on a task');
  assert.ok(text.includes('"syncSoon"') && /action\.syncSoon/.test(clientText), 'syncSoon is read by applyActions');
  assert.ok(text.includes('"deferToMusic"') && /screen\.deferToMusic/.test(clientText), 'deferToMusic is read by handleMissionConcluded');
  assert.ok(Object.keys(schema.properties?.music?.properties?.events?.items?.properties || {}).includes('caseClosedLine'));
});

// sis01 review R1 m1: an eventMapping's inline action items declare a hint's `tone`, as /definitions/action does,
// so the validator does not warn that the engine ignores it (apply-actions.js reads it).
test('eventMapping action items declare tone like the action definition', () => {
  const schema = schemaJson();
  const items = schema.definitions.eventMapping.properties.actions.items.properties;
  assert.deepEqual(items.tone.enum, ['warning', 'error']);
  assert.deepEqual(items.tone.enum, schema.definitions.action.properties.tone.enum);
});
