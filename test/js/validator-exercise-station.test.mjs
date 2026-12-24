// scripts/validate_social/exercises.rb: social.exercises, exercise-station objects and the
// openMinigame mapping action, plus the scene-config lints they share with the awareness episode
// (Awareness.*_config_checks) and the schema entries (scripts/scenario-schema.json).
// The clean case is scenarios/test_exercise_station; each failing case mutates a copy of it.
// Run with: node --test test/js/validator-exercise-station.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scenario = () => JSON.parse(readFileSync(join(root, 'scenarios/test_exercise_station/scenario.json.erb'), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function check(json) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    puts JSON.generate(ValidateSocial.check(json, repo_root: ${JSON.stringify(root)}))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
// Only the lints this feature owns: exercise-station / social.exercises / openMinigame / scene configs
const mine = (issues) => issues.filter((m) => /exercise|station|openMinigame|concernForm|privacyPanel|sortDrill|config/i.test(m));
const hits = (arr, re) => arr.filter((s) => re.test(s)).length;
const expectIn = (arr, re, n = 1) => assert.equal(hits(arr, re), n, `${re}: ${hits(arr, re)} hit(s)\n${arr.join('\n')}`);
const clone = (o) => JSON.parse(JSON.stringify(o));
const objs = (j) => j.rooms.hall.objects;
const stationById = (j, id) => objs(j).find((o) => o.id === id);
const exerciseById = (j, id) => j.social.exercises.find((e) => e.id === id);
const reed = (j) => j.rooms.hall.npcs[0];

// The sort drill's own lints on an inline config (no scenario file needed).
function drillLint(config) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    d = JSON.parse(${JSON.stringify(JSON.stringify(config))})
    puts JSON.generate(ValidateSocial::Awareness.sort_drill_config_checks(d))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const retryDrill = (over = {}) => ({
  bins: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }], scored: true, answerKeyProfile: 'k', retryWrong: true,
  cards: [{ id: 'c1', situation: 'S', answer: 'a', reason: 'R', wrongReasons: { b: 'Beta is for other things.' } }], ...over
});

test('retryWrong and wrongReasons: a clean drill passes; bad keys, answer bins and give-aways are flagged', { skip }, () => {
  assert.deepEqual(drillLint(retryDrill()), []);
  expectIn(drillLint(retryDrill({ retryWrong: 'yes' })), /retryWrong must be true or false/);
  expectIn(drillLint(retryDrill({ retryWrong: false })), /wrongReasons is set but the drill has no retryWrong/);
  const bad = (wr) => drillLint(retryDrill({ cards: [{ id: 'c1', situation: 'S', answer: 'a', reason: 'R', wrongReasons: wr }] }));
  expectIn(bad('nope'), /wrongReasons must be an object/);
  expectIn(bad({ z: 'x' }), /wrongReasons 'z' is not one of the bins/);
  expectIn(bad({ a: 'x' }), /wrongReasons 'a' is an answer bin/);
  expectIn(bad({ b: '' }), /wrongReasons 'b' must be a non-empty line/);
  expectIn(bad({ b: 'Try Alpha instead.' }), /names the right bin \(Alpha\)/);
  expectIn(bad({ b: 'That is about alphabets.' }), /names the right bin/, 0); // whole words only
});

test('a wrongReasons line on a bin that settles the card is flagged as never shown', { skip }, () => {
  const bins = ['a', 'b', 'c'].map((id) => ({ id, label: `Bin ${id}` }));
  const c = (extra = {}) => ({ id: 'c1', situation: 'S', answer: 'a', reason: 'R', wrongReasons: { b: 'No.' }, ...extra });
  const settles = /settles the card/;
  expectIn(drillLint(retryDrill({ bins, cards: [c()] })), settles, 0);
  expectIn(drillLint(retryDrill({ bins, cards: [c({ acceptable: ['b'] })] })), settles);
  expectIn(drillLint(retryDrill({ bins, cards: [c()], acceptable: ['b'] })), settles);
  expectIn(drillLint(retryDrill({ bins, cards: [c({ acceptable: [] })], acceptable: ['b'] })), settles, 0); // card switches it off
  expectIn(drillLint(retryDrill({ bins, cards: [c()], alwaysScoresBin: 'b' })), settles);
});

// check_objectives_wiring alone, on an inline scenario whose NPC ink completes a required task.
test('knockout fallback: an eventMapping completeTask may be a list', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'ko-fallback-'));
  writeFileSync(join(dir, 'a.ink'), '# complete_task:t1\n# complete_task:t2\n');
  const wiring = (completeTask) => {
    const json = {
      objectives: [{ aimId: 'aim', tasks: [{ taskId: 't1', type: 'custom' }, { taskId: 't2', type: 'custom' }] }],
      rooms: { hall: { npcs: [
        { id: 'talker', npcType: 'person', storyPath: 'a.ink' },
        { id: 'phone', npcType: 'phone', eventMappings: completeTask ? [{ completeTask }] : [] }
      ] } }
    };
    const script = `require 'json'
      require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_objectives_wiring(JSON.parse(${JSON.stringify(JSON.stringify(json))}), ${JSON.stringify(dir)}))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  try {
    expectIn(wiring(null), /knockout-safe fallback/, 2);
    expectIn(wiring('t1'), /knockout-safe fallback/);
    expectIn(wiring(['t1', 't2']), /knockout-safe fallback/, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the schema knows retryWrong and wrongReasons on a sort drill', () => {
  const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
  const d = schema.definitions.socialSortDrill;
  assert.equal(d.properties.retryWrong.type, 'boolean');
  assert.equal(d.properties.cards.items.properties.wrongReasons.type, 'object');
});

test('the fixture scenario raises nothing from these lints', { skip }, () => {
  assert.deepEqual(mine(check(scenario())).filter((m) => m.startsWith('❌') || m.startsWith('⚠️')), []);
});

test('a station needs minigameData, a known scene and a config', { skip }, () => {
  let j = scenario();
  delete stationById(j, 'station_sort').minigameData;
  expectIn(check(j), /objects\[0\].*has no minigameData/);
  j = scenario();
  stationById(j, 'station_sort').minigameData = { exerciseId: 'sort_basic', scene: 'lockpicking' };
  expectIn(check(j), /no usable scene/);
  j = scenario();
  stationById(j, 'station_sort').minigameData = { scene: 'sort-drill' };
  expectIn(check(j), /neither an inline config nor an exerciseId/);
  j = scenario();
  stationById(j, 'station_sort').minigameData = {};
  expectIn(check(j), /no usable scene/);
});

test('an exerciseId must be in social.exercises, and agree with the scene', { skip }, () => {
  let j = scenario();
  stationById(j, 'station_sort').minigameData.exerciseId = 'ghost';
  expectIn(check(j), /exerciseId 'ghost' is not in social.exercises/);
  j = scenario();
  stationById(j, 'station_sort').minigameData.scene = 'concern-form';
  expectIn(check(j), /scene 'concern-form' does not match exercise 'sort_basic'/);
});

test('the result globals must be declared, and a missing prefix is a warning', { skip }, () => {
  let j = scenario();
  delete j.globalVariables.ex_privacy_done;
  expectIn(check(j), /writes the global 'ex_privacy_done'/);
  j = scenario();
  delete j.globalVariables.ex_sort_percent;
  expectIn(check(j), /writes the global 'ex_sort_percent'/);
  j = scenario();
  j.social.exercises[1].setGlobalPrefix = undefined;
  delete stationById(j, 'station_concern').minigameData.setGlobalPrefix;
  expectIn(check(j), /^⚠️.*objects\[1\].*no setGlobalPrefix/);
  j = scenario();
  stationById(j, 'station_privacy').minigameData.setGlobalPrefix = '';
  expectIn(check(j), /setGlobalPrefix must be a non-empty string/);
});

test('a scored percent is only required for a scored sort drill', { skip }, () => {
  const j = scenario();
  exerciseById(j, 'sort_basic').config.scored = false;
  delete exerciseById(j, 'sort_basic').config.answerKeyProfile;
  delete j.globalVariables.ex_sort_percent;
  assert.equal(hits(check(j), /ex_sort_percent/), 0);
});

test('social.exercises: ids, scene and the scene config are linted, naming the exercise', { skip }, () => {
  let j = scenario();
  j.social.exercises.push({ id: 'sort_basic', scene: 'sort-drill', config: {} });
  expectIn(check(j), /id 'sort_basic' is used more than once/);
  j = scenario();
  exerciseById(j, 'sort_basic').scene = 'lockpicking';
  expectIn(check(j), /social\.exercises\[sort_basic\]\.scene "lockpicking" must be one of/);
  j = scenario();
  exerciseById(j, 'sort_basic').config.cards[0].answer = 'nowhere';
  expectIn(check(j), /social\.exercises\[sort_basic\]\.config: .*answer 'nowhere' is not one of the bins/);
  j = scenario();
  exerciseById(j, 'concern_demo').config.factChips[0].kind = 'when';
  expectIn(check(j), /social\.exercises\[concern_demo\]\.config: .*kind 'when' is not one of what, where, how/);
  j = scenario();
  exerciseById(j, 'assistant_demo').config.apiKey = 'x';
  expectIn(check(j), /social\.exercises\[assistant_demo\]\.config: .*config\.apiKey is not allowed/);
  j = scenario();
  j.social.exercises.push({ id: 'e5', scene: 'sort-drill' });
  expectIn(check(j), /social\.exercises\[e5\]\.config must be an object/);
});

test('an inline config is linted too, naming the object', { skip }, () => {
  let j = scenario();
  stationById(j, 'station_privacy').minigameData.config.settings[0].closesFacts = ['unknown_fact'];
  expectIn(check(j), /objects\[2\].*closesFacts: 'unknown_fact' is not a declared/);
  // inline facts count as declared
  j = scenario();
  assert.equal(hits(check(j), /closesFacts/), 0);
  j = scenario();
  stationById(j, 'station_guess').minigameData.config.landedGlobal = 'not_declared';
  expectIn(check(j), /objects\[4\].*landedGlobal 'not_declared' is not declared/);
});

test('concernForm kinds: a list of ids or { id, label }, unique, with chips inside it', { skip }, () => {
  let j = scenario();
  delete exerciseById(j, 'concern_demo').config.kinds;
  expectIn(check(j), /kind 'how' is not one of what, when, where, who/);
  j = scenario();
  exerciseById(j, 'concern_demo').config.kinds = ['what', 'what'];
  expectIn(check(j), /kinds: id 'what' is used more than once/);
  j = scenario();
  exerciseById(j, 'concern_demo').config.kinds = ['Bad Kind'];
  expectIn(check(j), /kinds\[0\] needs a lower-case id/);
  j = scenario();
  exerciseById(j, 'concern_demo').config.kinds = [];
  expectIn(check(j), /kinds must be a non-empty array/);
});

test('openMinigame in an event mapping: a registry type, no conversationMode, a checked station', { skip }, () => {
  let j = scenario();
  reed(j).eventMappings[0].openMinigame = 'no-such-type';
  expectIn(check(j), /openMinigame names "no-such-type"/);
  j = scenario();
  reed(j).eventMappings[0].conversationMode = 'person-chat';
  expectIn(check(j), /opens a minigame or a conversation, not both/);
  j = scenario();
  reed(j).eventMappings[0].openMinigame.minigameData.exerciseId = 'ghost';
  expectIn(check(j), /openMinigame.*exerciseId 'ghost' is not in social.exercises/);
  j = scenario();
  reed(j).eventMappings[0].openMinigame = 'mail_terminal';
  assert.equal(hits(check(j), /openMinigame/), 0);
});

test('a scenario with no social block can still carry a station with an inline config', { skip }, () => {
  const j = scenario();
  delete j.social;
  stationById(j, 'station_sort').minigameData = { scene: 'sort-drill', setGlobalPrefix: 'ex_sort_', config: { bins: [{ id: 'a', label: 'A' }], cards: [] } };
  reed(j).eventMappings = [];
  const issues = check(j);
  expectIn(issues, /objects\[0\].*bins must hold 2 to 4 bins/);
});

test('concern chips: showIf must name a declared global, feedback a non-empty string (R3-E2)', { skip }, () => {
  // the shared-exercise route (exercises.rb exercise_list)
  let j = scenario();
  const cfg = () => exerciseById(j, 'concern_demo').config;
  assert.equal(hits(check(j), /showIf|feedback/), 0, 'the fixture sets neither');
  cfg().factChips[0].showIf = 'ex_concern_done';
  assert.equal(hits(check(j), /showIf/), 0, 'a declared global is fine');
  j = scenario();
  cfg().factChips[0].showIf = 'not_declared_anywhere';
  expectIn(check(j), /social\.exercises\[concern_demo\]\.config: .*factChips\[[^\]]+\]\.showIf names 'not_declared_anywhere', which is not declared/);
  j = scenario();
  cfg().factChips[0].showIf = { ex_concern_done: false };
  assert.equal(hits(check(j), /showIf/), 0, 'the { name: value } form with a declared name');
  cfg().factChips[0].showIf = { nope: true };
  expectIn(check(j), /showIf names 'nope', which is not declared/);
  j = scenario();
  cfg().factChips[0].showIf = 7;
  expectIn(check(j), /showIf must be a global's name or a \{ name: value \} object/);
  j = scenario();
  cfg().factChips[0].showIf = {};
  expectIn(check(j), /showIf must be a global's name or a \{ name: value \} object/);
  j = scenario();
  cfg().factChips[0].feedback = '';
  expectIn(check(j), /factChips\[[^\]]+\]\.feedback must be a non-empty string/);
  j = scenario();
  cfg().factChips[0].feedback = 'True, and it is the job.';
  assert.equal(hits(check(j), /feedback/), 0);
  // conclusion chips carry both keys too
  j = scenario();
  cfg().conclusionChips = [{ id: 'cc1', label: 'A verdict', showIf: 'ghost_global', feedback: 5 }];
  expectIn(check(j), /conclusionChips\[cc1\]\.showIf names 'ghost_global'/);
  expectIn(check(j), /conclusionChips\[cc1\]\.feedback must be a non-empty string/);
  j = scenario();
  cfg().conclusionChips = [{ id: 'cc1', label: 'A verdict', showIf: 'ex_concern_done', feedback: 'Why not.' }];
  assert.equal(hits(check(j), /showIf|feedback/), 0);
});

test('concern chips on an inline station config reach the same check (the route SC6 uses)', { skip }, () => {
  const inline = (mutate) => {
    const j = scenario();
    const station = objs(j).find((o) => o.minigameData?.exerciseId === 'concern_demo');
    station.minigameData = { scene: 'concern-form', setGlobalPrefix: 'ex_concern_', config: clone(exerciseById(j, 'concern_demo').config) };
    mutate(station.minigameData.config);
    return j;
  };
  assert.equal(hits(check(inline(() => {})), /showIf|feedback/), 0, 'unset: nothing raised');
  expectIn(check(inline((c) => { c.factChips[0].showIf = 'se_intel_nowhere'; })),
    /minigameData\.config: .*factChips\[[^\]]+\]\.showIf names 'se_intel_nowhere', which is not declared/);
  assert.equal(hits(check(inline((c) => { c.factChips[0].showIf = 'ex_concern_done'; })), /showIf/), 0, 'a declared name passes');
  expectIn(check(inline((c) => { c.conclusionChips = [{ id: 'cc', label: 'L', feedback: '' }]; })),
    /minigameData\.config: .*conclusionChips\[cc\]\.feedback must be a non-empty string/);
});

test('the schema accepts showIf and feedback on both chip kinds and rejects a bad one (R3-E2)', { skip }, () => {
  const script = (json) => `require 'json'
    require 'set'
    require 'json-schema'
    schema = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    puts JSON.generate(JSON::Validator.fully_validate(schema, json, strict: false))`;
  const errors = (json) => {
    const r = rubySync(['-e', script(json)], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  let j = scenario();
  const cfg = () => exerciseById(j, 'concern_demo').config;
  cfg().factChips[0].showIf = 'ex_concern_done';
  cfg().factChips[0].feedback = 'A reason.';
  cfg().conclusionChips = [{ id: 'cc', label: 'L', showIf: { ex_concern_done: false }, feedback: 'Another.' }];
  cfg().strings = { factsNone: 'Nothing yet.' };
  assert.deepEqual(errors(j), []);
  j = scenario();
  cfg().factChips[0].showIf = 5;
  assert.ok(errors(j).some((e) => /exercises\/\d+/.test(e)), 'showIf must be a name or an object');
  j = scenario();
  cfg().conclusionChips = [{ id: 'cc', label: 'L', feedback: '' }];
  assert.ok(errors(j).some((e) => /exercises\/\d+/.test(e)), 'feedback must not be empty');
  j = scenario();
  cfg().conclusionChips = [{ id: 'cc', label: 'L', showUnless: 'x' }];
  assert.ok(errors(j).some((e) => /exercises\/\d+/.test(e)), 'an unknown chip key is still rejected');
});

test('the CLI accepts the fixture and the schema knows the new keys', { skip }, () => {
  const run = (path) => rubySync(['scripts/validate_scenario.rb', path, '--strict-social', '--no-graph', '--skip-ink'],
    { cwd: root, encoding: 'utf8', env });
  const clean = run('scenarios/test_exercise_station/scenario.json.erb');
  assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  assert.match(clean.stdout, /Schema validation passed/);
  assert.doesNotMatch(clean.stdout, /❌/);
});

test('the schema rejects a bad exercise, a bad openMinigame and a bad videoCall', { skip }, () => {
  const script = (json) => `require 'json'
    require 'set'
    require 'json-schema'
    schema = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    puts JSON.generate(JSON::Validator.fully_validate(schema, json, strict: false))`;
  const errors = (json) => {
    const r = rubySync(['-e', script(json)], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  assert.deepEqual(errors(scenario()), []);
  let j = scenario();
  j.social.exercises[0].scene = 'lockpicking';
  assert.ok(errors(j).some((e) => /exercises\/0\/scene/.test(e)), 'a scene outside the five');
  j = scenario();
  delete j.social.exercises[0].config;
  assert.ok(errors(j).some((e) => /exercises\/0/.test(e) && /config/.test(e)), 'config is required');
  j = scenario();
  j.social.exercises[0].config.bnis = [];
  assert.ok(errors(j).some((e) => /exercises\/0/.test(e)), 'a typo in the named config fails the scene definition');
  j = scenario();
  j.social.exercises[1].config.factChips[0].kind = 'Not A Kind';
  assert.ok(errors(j).some((e) => /exercises\/1/.test(e)), 'a kind must be an id');
  j = scenario();
  reed(j).eventMappings[0].openMinigame = 'lockpicking';
  assert.ok(errors(j).some((e) => /openMinigame/.test(e)), 'only registry types');
  j = scenario();
  reed(j).timedConversation = { delay: 0, targetKnot: 'k', videoCall: 'yes' };
  assert.ok(errors(j).some((e) => /videoCall/.test(e)), 'videoCall is a boolean');
});

// ── prefilled chips, and the picked_ globals a concern form writes ─────────────────────────────
const concernChipsOf = (j) => exerciseById(j, 'concern_demo').config;
const pickedNames = ['ex_concern_picked_f_what', 'ex_concern_picked_f_where', 'ex_concern_picked_f_how', 'ex_concern_picked_k_thief'];

test('prefilled is accepted on chips; two prefilled conclusions are an error', { skip }, () => {
  let j = scenario();
  concernChipsOf(j).factChips[0].prefilled = true;
  concernChipsOf(j).conclusionChips[0].prefilled = true;
  assert.equal(hits(check(j), /prefilled/), 0);
  j = scenario();
  concernChipsOf(j).conclusionChips = [{ id: 'k1', label: 'One', prefilled: true }, { id: 'k2', label: 'Two', prefilled: true }];
  for (const id of ['k1', 'k2']) j.globalVariables[`ex_concern_picked_${id}`] = false;
  expectIn(check(j), /only one conclusion chip may be prefilled/);
  j = scenario();
  concernChipsOf(j).factChips[0].prefilled = 'yes';
  expectIn(check(j), /prefilled must be true or false/);
});

test('a concern-form chip with no declared picked_ global is an error: object station', { skip }, () => {
  assert.equal(hits(check(scenario()), /picked_/), 0, 'the fixture declares them all');
  for (const name of pickedNames) {
    const j = scenario();
    delete j.globalVariables[name];
    expectIn(check(j), new RegExp(`objects\\[1\\].*writes the global '${name}'`));
  }
});

test('a concern-form chip with no declared picked_ global is an error: openMinigame mapping', { skip }, () => {
  const j = scenario();
  delete j.globalVariables.ex_concern_picked_f_how;
  expectIn(check(j), /NPC 'reed' eventMappings\[\d+\] openMinigame.*writes the global 'ex_concern_picked_f_how'/);
});

test('a conclusion chip is checked the same way, and an inline config reaches it', { skip }, () => {
  const j = scenario();
  const station = objs(j).find((o) => o.minigameData?.exerciseId === 'concern_demo');
  station.minigameData = { scene: 'concern-form', setGlobalPrefix: 'ex_other_', config: clone(concernChipsOf(j)) };
  const out = check(j).filter((m) => /picked_/.test(m));
  assert.equal(out.length, 4, out.join('\n'));
  assert.ok(out.some((m) => /ex_other_picked_k_thief/.test(m)));
});

test('an ink #trigger_minigame:exercise-station tag checks the picked_ globals, using the tag prefix first', { skip }, () => {
  const run = (tag, mutate = () => {}) => {
    const repo = mkdtempSync(join(tmpdir(), 'ex-picked-'));
    try {
      mkdirSync(join(repo, 'scenarios/x/ink'), { recursive: true });
      writeFileSync(join(repo, 'scenarios/x/ink/ria.ink'), `=== start ===\nRia: Fill it in.\n# trigger_minigame:${tag}\n-> END\n`);
      const sc = scenario();
      sc.rooms.hall.npcs = [{ id: 'ria', npcType: 'person', storyPath: 'scenarios/x/ink/ria.json' }];
      mutate(sc);
      const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
        puts JSON.generate(check_recurring_bugs(JSON.parse(STDIN.read), ${JSON.stringify(repo)}))`;
      const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env });
      assert.equal(r.status, 0, r.stderr);
      return JSON.parse(r.stdout.trim().split('\n').pop()).filter((m) => /picked_/.test(m));
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  };
  // entry prefix (no prefix in the tag): all four declared in the fixture, so clean
  assert.deepEqual(run('exercise-station exerciseId=concern_demo'), []);
  // missing declaration under the entry's own prefix
  let out = run('exercise-station exerciseId=concern_demo', (sc) => { delete sc.globalVariables.ex_concern_picked_f_how; });
  assert.equal(out.length, 1, out.join('\n'));
  assert.match(out[0], /trigger_minigame:exercise-station.*ex_concern_picked_f_how/);
  // a tag prefix that differs from the entry's is the one checked
  out = run('exercise-station exerciseId=concern_demo setGlobalPrefix=ex_tag_');
  assert.equal(out.length, 4, out.join('\n'));
  assert.ok(out.every((m) => /ex_tag_picked_/.test(m)));
  out = run('exercise-station exerciseId=concern_demo setGlobalPrefix=ex_tag_', (sc) => {
    for (const n of pickedNames) sc.globalVariables[n.replace('ex_concern_', 'ex_tag_')] = false;
  });
  assert.deepEqual(out, [], 'declared under the tag prefix: clean');
  // a quoted tag prefix is read the same way
  out = run('exercise-station exerciseId=concern_demo setGlobalPrefix="ex_tag_"');
  assert.equal(out.length, 4, out.join('\n'));
  assert.ok(out.every((m) => /ex_tag_picked_/.test(m)));
  // a non-concern exercise is not checked
  assert.deepEqual(run('exercise-station exerciseId=sort_basic'), []);
});

test('the schema accepts prefilled on both chip kinds and rejects a non-boolean', { skip }, () => {
  const script = (json) => `require 'json'
    require 'set'
    require 'json-schema'
    schema = JSON.parse(File.read(${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    puts JSON.generate(JSON::Validator.fully_validate(schema, json, strict: false))`;
  const errors = (json) => {
    const r = rubySync(['-e', script(json)], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  let j = scenario();
  concernChipsOf(j).factChips[0].prefilled = true;
  concernChipsOf(j).conclusionChips[0].prefilled = true;
  assert.deepEqual(errors(j), []);
  j = scenario();
  concernChipsOf(j).factChips[0].prefilled = 'yes';
  assert.ok(errors(j).some((e) => /exercises\/\d+/.test(e)));
});
