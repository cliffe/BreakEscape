// E1 (CA R5): the step-away cue must name a room or an NPC and give the objective list a task; and
// E1b: resumeGraceMs / resumeAfterGlobal validation and schema. Built from clean_full.json.
// Run with: node --test test/js/validator-social-step-away-cue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fx = (n) => JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness', n), 'utf8'));
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lint(json) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: json['importGlobals'])
    puts JSON.generate(ValidateSocial::Awareness.check(ctx))`;
  const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env });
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
  const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env, input: JSON.stringify(list), maxBuffer: 64 << 20 });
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
  const w = lint(k);
  assert.equal(hits(w, /resumeGraceMs is set but resumeOnDone is not true/), 1, w.join('\n'));
  assert.equal(hits(w, /resumeAfterGlobal is set but resumeOnDone is not true/), 1);
});
