// caepfix: the awareness validator and schema for the shared `defend.practice` slot
// (scripts/validate_social/awareness.rb, scripts/scenario-schema.json). One failing case per lint,
// built by mutating test/js/fixtures/social_awareness/clean_mistake.json.
// Run with: node test/js/validator-social-practice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fx = (n) => JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness', n), 'utf8'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lint(json) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'], imports: json['importGlobals'])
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
const hits = (arr, re) => arr.filter((s) => re.test(s)).length;
const expectIn = (arr, re, n = 1) => assert.equal(hits(arr, re), n, `${re}: ${hits(arr, re)} hit(s)\n${arr.join('\n')}`);
const clone = (o) => JSON.parse(JSON.stringify(o));
const ep = (j) => j.social.awarenessEpisode;

/** A clean consequence episode with a practice slot (scene: the test stand-in, so the id is test_*). */
function withPractice() {
  const j = fx('clean_mistake.json');
  j.scenario_id = 'test_practice_slot';
  ep(j).defend.practice = {
    scene: 'play-stage-test',
    params: { heading: 'Practice' },
    strings: { launchHeading: 'The week', launchText: 'Try it.', launchButton: 'Open the desk' }
  };
  return j;
}

test('a practice slot with a registered scene and all three lines is clean; so is none at all', { skip }, () => {
  assert.deepEqual(lint(withPractice()), []);
  assert.deepEqual(lint(fx('clean_mistake.json')), []);
});

test('the slot is clean in a defendOnly twin and with a play stage in either order', { skip }, () => {
  const j = withPractice();
  ep(j).stages = ['brief', 'play', 'flip', 'defend', 'debrief'];
  delete ep(j).mistake;
  delete ep(j).flip;
  ep(j).play = { scene: 'play-stage-test', landedGlobal: 'tpr_landed' };
  j.globalVariables.tpr_landed = false;
  ep(j).strings = { ...ep(j).strings, flipHeading: 'What it did', flipPlay: { landed: 'It landed.', missed: 'It missed.' },
    stages: { play: { heading: 'Play', text: 'Go.', button: 'Go' } } };
  delete ep(j).strings.flipMontageByChoice;
  assert.deepEqual(lint(j), []);
});

test('practice must be an object with a registered scene; the stand-in is for test_* scenarios only', { skip }, () => {
  let j = withPractice();
  ep(j).defend.practice = 'week';
  expectIn(lint(j), /defend\.practice must be an object/);
  j = withPractice();
  delete ep(j).defend.practice.scene;
  expectIn(lint(j), /defend\.practice\.scene is empty or missing/);
  j = withPractice();
  ep(j).defend.practice.scene = 'no-such-scene';
  expectIn(lint(j), /defend\.practice\.scene 'no-such-scene' is not registered in minigames\/index\.js/);
  j = withPractice();
  j.scenario_id = 'ca99_real_episode';
  expectIn(lint(j), /defend\.practice\.scene 'play-stage-test' is the test stand-in; only a test_\* scenario may use it/);
});

test('practice.params must be an object; unknown keys are named', { skip }, () => {
  let j = withPractice();
  ep(j).defend.practice.params = 'x';
  expectIn(lint(j), /defend\.practice\.params must be an object/);
  j = withPractice();
  ep(j).defend.practice.mode = 'week';
  expectIn(lint(j), /defend\.practice\.mode is not a known key/);
});

test('practice launch strings: a blank or non-string line is an error, a missing one a warning, an unknown one an error', { skip }, () => {
  for (const k of ['launchHeading', 'launchText', 'launchButton']) {
    let j = withPractice();
    ep(j).defend.practice.strings[k] = '  ';
    expectIn(lint(j), new RegExp(`practice\\.strings\\.${k} is empty or not a string`));
    j = withPractice();
    delete ep(j).defend.practice.strings[k];
    expectIn(lint(j), new RegExp(`practice\\.strings\\.${k} is missing`));
  }
  let j = withPractice();
  ep(j).defend.practice.strings.launchTitle = 'x';
  expectIn(lint(j), /practice\.strings\.launchTitle is not a known line/);
  j = withPractice();
  ep(j).defend.practice.strings = 'x';
  expectIn(lint(j), /practice\.strings must be an object/);
});

test('practice with no defend stage is an error (a check mission never runs it)', { skip }, () => {
  const j = withPractice();
  ep(j).stages = ['brief', 'mistake', 'flip', 'debrief'];
  expectIn(lint(j), /defend\.practice is set but stages has no 'defend'/);
});

test('the schema accepts the slot and rejects unknown keys at both levels', { skip }, () => {
  const bad1 = clone(withPractice());
  ep(bad1).defend.practice.junk = 1;
  const bad2 = clone(withPractice());
  ep(bad2).defend.practice.strings.junk = 'x';
  const bad3 = clone(withPractice());
  delete ep(bad3).defend.practice.scene;
  const [good, b1, b2, b3] = schemaRun([withPractice(), bad1, bad2, bad3]);
  assert.deepEqual(good.social, []);
  for (const b of [b1, b2, b3]) assert.ok(b.social.length > 0, 'rejected');
});
