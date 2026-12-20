// E1 (CA R5): the step-away cue must name a room or an NPC and give the objective list a task; and
// E1b: resumeGraceMs / resumeAfterGlobal validation and schema. Built from clean_full.json.
// Run with: node --test test/js/validator-social-step-away-cue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fx = (n) => JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness', n), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lint(json, repoRoot = '.') {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    ctx = ValidateSocial::Context.new(json: json, repo_root: ${JSON.stringify(repoRoot)}, social: json['social'], imports: json['importGlobals'])
    puts JSON.generate(ValidateSocial::Awareness.check(ctx))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
function schemaRun(list) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    JSON::Validator.use_multi_json = false
    out = JSON.parse($stdin.read).map do |j|
      social, other = ValidateSocial.split_schema_errors(validate_json(j, ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}))
      { social: social, other: other }
    end
    puts JSON.generate(out)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(list), maxBuffer: 64 << 20 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const ep = (j) => j.social.awarenessEpisode;
const cue = (j) => lint(j).filter((s) => /stepAway beat '/.test(s));
const hits = (arr, re) => arr.filter((s) => re.test(s)).length;

// A full episode with one post-defend beat, a named NPC (Darren Cole) and the ca06 task recipe.
function mk(copy = 'Go and read the parking notice by the notice board. Darren may ask you something.') {
  const j = fx('clean_full.json');
  j.globalVariables = { ...(j.globalVariables || {}), kit_x_done: false, kit_x_out: false };
  j.objectives = [{ aimId: 'a', title: 'A', status: 'active', tasks: [{ taskId: 'read_notice', title: 'Read the notice', type: 'manual', status: 'locked', optional: true }] }];
  j.rooms.ep_room.npcs = [...(j.rooms.ep_room.npcs || []), { id: 'darren', displayName: 'Darren Cole' }];
  j.rooms.ep_room.eventMappings = [
    { eventPattern: 'episode_step_away', onceOnly: true, unlockTask: 'read_notice' },
    { eventPattern: 'global_variable_changed:kit_x_done', condition: 'value === true', completeTask: 'read_notice' }
  ];
  const e = ep(j);
  e.strings = { ...(e.strings || {}), stepAway: copy };
  e.stepAways = [{ id: 'b1', after: 'defend', event: 'episode_step_away', doneGlobal: 'kit_x_done', resumeOnDone: true }];
  return j;
}

test('E1: the ca06 shape (names an NPC, unlocks and completes a task) is clean', { skip }, () => {
  assert.deepEqual(cue(mk()), []);
});

test('E1: a room named by its id words counts as naming a place', { skip }, () => {
  const j = mk('Head back to the ep room for a minute.');
  assert.deepEqual(cue(j).filter((s) => /names no room/.test(s)), [], cue(j).join('\n'));
});

test('E1: generic copy that names no room and no NPC warns', { skip }, () => {
  const w = cue(mk('Go and see how a case like this plays out here.'));
  assert.equal(hits(w, /names no room and no NPC/), 1, w.join('\n'));
  assert.equal(hits(w, /unlockTask|never completed/), 0);
});

test('E1: a beat with no strings text warns (the engine falls back to generic copy)', { skip }, () => {
  const j = mk();
  delete ep(j).strings.stepAway;
  assert.equal(hits(cue(j), /names no room and no NPC/), 1);
});

test('E1: no unlockTask on the beat event warns', { skip }, () => {
  const j = mk();
  delete j.rooms.ep_room.eventMappings[0].unlockTask;
  const w = cue(j);
  assert.equal(hits(w, /no eventMapping on episode_step_away has an unlockTask/), 1, w.join('\n'));
  assert.equal(hits(w, /names no room/), 0);
});

test('E1: unlockAim on the beat event counts, through its first task', { skip }, () => {
  const j = mk();
  const m = j.rooms.ep_room.eventMappings[0];
  delete m.unlockTask;
  m.unlockAim = 'a';
  const w = cue(j);
  assert.equal(hits(w, /has an unlockTask/), 0, w.join('\n'));
  assert.equal(hits(w, /never completed/), 0, w.join('\n'));
  j.objectives[0].tasks.unshift({ taskId: 'earlier', title: 'Earlier', type: 'manual', status: 'locked' });
  assert.equal(hits(cue(j), /has an unlockTask/), 0);
  assert.equal(hits(cue(j), /earlier unlocked on episode_step_away is never completed/), 1);
});

test('E1: an unlocked task nothing completes warns', { skip }, () => {
  const j = mk();
  j.rooms.ep_room.eventMappings.pop();
  const w = cue(j);
  assert.equal(hits(w, /read_notice unlocked on episode_step_away is never completed/), 1, w.join('\n'));
});

test('E1: a legacy stepAway: true beat is checked too; a brief episode is not', { skip }, () => {
  const j = mk('Go and see how a case like this plays out here.');
  delete ep(j).stepAways;
  ep(j).stepAway = true;
  assert.equal(hits(cue(j), /names no room/), 1);
  const b = mk('x');
  ep(b).variant = 'brief';
  assert.deepEqual(cue(b), []);
});

// ---- E1b ----
test('E1b: resumeGraceMs and resumeAfterGlobal on a resumeOnDone beat are accepted by the validator and schema', { skip }, () => {
  const j = mk();
  ep(j).stepAways[0].resumeGraceMs = 9000;
  ep(j).stepAways[0].resumeAfterGlobal = 'kit_x_out';
  j.rooms.ep_room.eventMappings.push({ eventPattern: 'npc_used:darren', setGlobal: { kit_x_out: true } });
  assert.deepEqual(lint(j).filter((s) => /resume/.test(s)), []);
  const [r] = schemaRun([j]);
  assert.deepEqual(r.social.filter((s) => /resume/.test(s)), [], r.social.join('\n'));
});

test('E1b: a grace out of range or not a whole number is an error', { skip }, () => {
  for (const bad of [500, 30000, 4500.5, '4000']) {
    const j = mk();
    ep(j).stepAways[0].resumeGraceMs = bad;
    assert.equal(hits(lint(j), /resumeGraceMs .* must be a whole number of milliseconds from 2000 to 20000/), 1, String(bad));
  }
});

test('E1b: resumeAfterGlobal must be declared; both fields warn without resumeOnDone', { skip }, () => {
  const j = mk();
  ep(j).stepAways[0].resumeAfterGlobal = 'never_declared';
  assert.equal(hits(lint(j), /resumeAfterGlobal 'never_declared' is not declared/), 1);
  const k = mk();
  Object.assign(ep(k).stepAways[0], { resumeOnDone: false, resumeGraceMs: 5000, resumeAfterGlobal: 'kit_x_out' });
  k.rooms.ep_room.eventMappings.push({ eventPattern: 'npc_used:darren', setGlobal: { kit_x_out: true } });
  const w = lint(k);
  assert.equal(hits(w, /resumeGraceMs is set but resumeOnDone is not true/), 1, w.join('\n'));
  assert.equal(hits(w, /resumeAfterGlobal is set but resumeOnDone is not true/), 1);
});

// ---- E1 review fixes (R1): list tasks, per-beat tasks, completion rule, setters, word matching ----
const world = (j, ids = ['w1', 'w2']) => {
  ep(j).strings = { ...ep(j).strings, wb1: 'Darren has the first thing.', wb2: 'Darren has the second thing.' };
  ep(j).stepAways = ids.map((id, n) => ({ id, after: 'brief', event: 'episode_world_beat', doneGlobal: 'kit_x_done', strings: `wb${n + 1}` }));
  j.objectives[0].tasks.push({ taskId: 't2', title: 'T2', type: 'manual', status: 'locked', optional: true });
};
const maps = (j, list) => { j.rooms.ep_room.eventMappings = list; };

test('E1 M1: a list unlockTask and a list completeTask are seen (clean)', { skip }, () => {
  const j = mk();
  maps(j, [
    { eventPattern: 'episode_step_away', unlockTask: ['read_notice', 'other'] },
    { eventPattern: 'global_variable_changed:kit_x_done', condition: 'value === true', completeTask: ['read_notice', 'other'] }
  ]);
  assert.deepEqual(cue(j), []);
});

test('E1 M2: a task for one beat does not satisfy another beat on the same event', { skip }, () => {
  const j = mk();
  world(j);
  maps(j, [
    { eventPattern: 'episode_world_beat', condition: "data.beatId === 'w1'", unlockTask: 'read_notice' },
    { eventPattern: 'global_variable_changed:kit_x_done', completeTask: 'read_notice' }
  ]);
  const w = cue(j);
  assert.equal(hits(w, /stepAway beat 'w2': no eventMapping on episode_world_beat has an unlockTask/), 1, w.join('\n'));
  assert.equal(hits(w, /beat 'w1'.*unlockTask/), 0);
  // an unconditioned mapping counts for every beat on the event
  maps(j, [
    { eventPattern: 'episode_world_beat', unlockTask: 'read_notice' },
    { eventPattern: 'global_variable_changed:kit_x_done', completeTask: 'read_notice' }
  ]);
  assert.deepEqual(cue(j).filter((x) => /unlockTask/.test(x)), []);
  // double-quoted beatId in an || condition names both beats
  maps(j, [
    { eventPattern: 'episode_world_beat', condition: `data.beatId === "w1" || data.beatId === 'w2'`, unlockTask: 'read_notice' },
    { eventPattern: 'global_variable_changed:kit_x_done', completeTask: 'read_notice' }
  ]);
  assert.deepEqual(cue(j), []);
});

test('E1 m1: a completeTask on a non-global event counts as completed', { skip }, () => {
  const j = mk();
  maps(j, [
    { eventPattern: 'episode_step_away', unlockTask: 'read_notice' },
    { eventPattern: 'room_entered:ep_room', completeTask: 'read_notice' }
  ]);
  assert.deepEqual(cue(j), []);
});

test('E1 m1: a task completed only on a global already true before the step-away warns', { skip }, () => {
  for (const g of ['kit_defend_done', 'episode_x_defend_complete']) {
    const j = mk();
    maps(j, [
      { eventPattern: 'episode_step_away', unlockTask: 'read_notice' },
      { eventPattern: `global_variable_changed:${g}`, completeTask: 'read_notice' }
    ]);
    const w = cue(j);
    assert.equal(hits(w, /read_notice \(on .*\) unlocked on episode_step_away completes on a global that is already true/), 1, `${g}: ${w.join('\n')}`);
  }
  // a beat's own readyGlobal is pre-beat too; a completion on a second, later event as well clears it
  const k = mk();
  k.globalVariables.kit_x_ready = false;
  ep(k).stepAways[0].readyGlobal = 'kit_x_ready';
  maps(k, [
    { eventPattern: 'episode_step_away', unlockTask: 'read_notice' },
    { eventPattern: 'global_variable_changed:kit_x_ready', completeTask: 'read_notice' }
  ]);
  assert.equal(hits(cue(k), /already true before the step-away/), 1);
  k.rooms.ep_room.eventMappings.push({ eventPattern: 'item_picked_up:note', completeTask: 'read_notice' });
  assert.equal(hits(cue(k), /already true before the step-away/), 0);
});

test('E1 m2: a resumeAfterGlobal nothing sets warns; a setGlobal mapping clears it', { skip }, () => {
  const j = mk();
  ep(j).stepAways[0].resumeAfterGlobal = 'kit_x_out';
  assert.equal(hits(lint(j), /resumeAfterGlobal 'kit_x_out' is declared but nothing sets it/), 1);
  j.rooms.ep_room.eventMappings.push({ eventPattern: 'npc_used:darren', setGlobal: { kit_x_out: true } });
  assert.equal(hits(lint(j), /nothing sets it/), 0);
});

test('m-A1: an ink assignment `~ name = true` counts as a setter for resumeAfterGlobal (and a comparison does not)', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'cue-ink-'));
  const j = mk();
  ep(j).stepAways[0].resumeAfterGlobal = 'kit_x_out';
  j.social.characters = { darren: { storyPath: 'darren.json' } };
  const hasWarn = () => hits(lint(j, dir), /resumeAfterGlobal 'kit_x_out' is declared but nothing sets it/);
  writeFileSync(join(dir, 'darren.ink'), 'VAR kit_x_out = false\n=== start ===\n{ kit_x_out == true: done }\n-> END\n');
  assert.equal(hasWarn(), 1, 'a comparison is not a setter');
  writeFileSync(join(dir, 'darren.ink'), 'VAR kit_x_out = false\n=== start ===\nHello.\n~ kit_x_out = true\n-> END\n');
  assert.equal(hasWarn(), 0, 'an assignment is');
});

test('C2: endAfter global set only in a room NPC storyPath ink is not flagged; an unset one still is', { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'endafter-ink-'));
  const j = mk();
  ep(j).endAfter = [{ global: 'kit_x_said', line: 'Have a word with Darren.' }];
  j.globalVariables = { ...(j.globalVariables || {}), kit_x_said: false };
  j.rooms.ep_room.npcs = [{ id: 'darren', storyPath: 'darren.json' }];
  const hasWarn = () => hits(lint(j, dir), /endAfter\[0\]\.global 'kit_x_said' is declared but nothing sets it/);
  writeFileSync(join(dir, 'darren.ink'), 'VAR kit_x_said = false\n=== start ===\nHello.\n-> END\n');
  assert.equal(hasWarn(), 1, 'truly unset warns');
  writeFileSync(join(dir, 'darren.ink'), 'VAR kit_x_said = false\n=== start ===\nHello.\n~ kit_x_said = true\n-> END\n');
  assert.equal(hasWarn(), 0, 'room-NPC ink assignment counts');
});

test('E1 nits: place names match whole words, and cafe matches Cafe with an accent', { skip }, () => {
  const j = mk('Check the label on the box and see what shall happen.');
  j.rooms.lab = { type: 'room_office', connections: {}, objects: [] };
  assert.equal(hits(cue(j), /names no room and no NPC/), 1, 'lab must not match label, and shall must not match hall');
  const k = mk('Pop over to the Caf\u00e9 for a minute.');
  k.rooms.cafe = { type: 'room_office', connections: {}, objects: [] };
  assert.equal(hits(cue(k), /names no room and no NPC/), 0);
  // the Waiting text is read as cue copy too
  const m = mk('Go and see how a case like this plays out here.');
  ep(m).strings.stepAwayWaiting = 'Waiting for you in the ep room.';
  assert.equal(hits(cue(m), /names no room and no NPC/), 0);
});
