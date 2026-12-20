// caepfix: the awareness validator and schema for the shared `play` stage
// (scripts/validate_social/awareness.rb, scripts/scenario-schema.json). One failing case per lint,
// built by mutating test/js/fixtures/social_awareness/clean_mistake.json into a play episode.
// Run with: node test/js/validator-social-play.test.mjs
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

/** play before the flip: brief play flip defend debrief. */
function before() {
  const j = fx('clean_mistake.json');
  const e = ep(j);
  e.stages = ['brief', 'play', 'flip', 'defend', 'debrief'];
  delete e.mistake;
  delete e.flip;
  e.play = { scene: 'play-stage-test', landedGlobal: 'tps_landed' };
  j.globalVariables.tps_landed = false;
  e.strings = { ...e.strings, flipHeading: 'What it did', flipPlay: { landed: 'It landed.', missed: 'It missed.' },
    stages: { play: { heading: 'Play', text: 'Go.', button: 'Go' } } };
  delete e.strings.flipMontageByChoice;
  return j;
}
/** play after the flip: brief mistake flip play defend debrief. */
function after() {
  const j = fx('clean_mistake.json');
  const e = ep(j);
  e.stages = ['brief', 'mistake', 'flip', 'play', 'defend', 'debrief'];
  e.play = { scene: 'play-stage-test' };
  return j;
}

test('both play orders are clean', { skip }, () => {
  assert.deepEqual(lint(before()), []);
  assert.deepEqual(lint(after()), []);
});

test('other orders with play are rejected, and the error names both play orders', { skip }, () => {
  const j = before();
  ep(j).stages = ['brief', 'flip', 'play', 'defend', 'debrief'];
  const out = lint(j);
  expectIn(out, /variant 'full' has stages/);
  expectIn(out, /a play episode/);
  const k = before();
  ep(k).stages = ['brief', 'osint', 'play', 'flip', 'defend', 'debrief'];
  expectIn(lint(k), /variant 'full' has stages/);
});

test('play stage and block must come together; a defendOnly shell may not carry the block', { skip }, () => {
  let j = before();
  delete ep(j).play;
  expectIn(lint(j), /stages lists 'play' but there is no awarenessEpisode.play block/);
  j = before();
  ep(j).stages = ['brief', 'flip', 'defend', 'debrief'];
  expectIn(lint(j), /awarenessEpisode\.play is set but stages has no 'play'/);
  j = before();
  ep(j).variant = 'defendOnly';
  ep(j).id = 'e11_stub_defend';
  j.social.awarenessEpisode.stages = ['brief', 'defend', 'debrief'];
  j.rooms.ep_room.objects[0].minigameData.episodeId = 'e11_stub_defend';
  expectIn(lint(j), /defendOnly episode has an awarenessEpisode\.play block/);
});

test('play.scene: missing, unregistered, and the test scene outside a test_* scenario', { skip }, () => {
  let j = before();
  delete ep(j).play.scene;
  expectIn(lint(j), /play\.scene is empty or missing/);
  j = before();
  ep(j).play.scene = 'no-such-scene';
  expectIn(lint(j), /'no-such-scene' is not registered in minigames\/index\.js/);
  j = before();
  j.scenario_id = 'ca99_real_episode';
  expectIn(lint(j), /'play-stage-test' is the test stand-in; only a test_\* scenario may use it/);
  j = after();
  j.scenario_id = 'm01_first_contact';
  expectIn(lint(j), /only a test_\* scenario may use it/);
  j = before();
  delete j.scenario_id;
  expectIn(lint(j), /only a test_\* scenario may use it/);
  j = before();
  j.scenario_id = 'test_play_stage';
  assert.deepEqual(lint(j), []);
});

test('play before the flip: landedGlobal required and declared false; flip.mode absent; both flipPlay leads', { skip }, () => {
  let j = before();
  delete ep(j).play.landedGlobal;
  expectIn(lint(j), /play\.landedGlobal is missing/);
  j = before();
  delete j.globalVariables.tps_landed;
  expectIn(lint(j), /landedGlobal 'tps_landed' is not declared in globalVariables/);
  j = before();
  j.globalVariables.tps_landed = true;
  expectIn(lint(j), /must be declared false/);
  j = before();
  ep(j).flip = { mode: 'montage' };
  expectIn(lint(j), /flip\.mode is set on an episode that plays before the flip/);
  for (const k of ['landed', 'missed']) {
    j = before();
    delete ep(j).strings.flipPlay[k];
    expectIn(lint(j), new RegExp(`strings\\.flipPlay\\.${k} is missing`));
  }
  j = before();
  delete ep(j).strings.flipHeading;
  expectIn(lint(j), /strings\.flipHeading is missing/);
});

test('play after the flip: landedGlobal optional but checked when given; the flip keeps its mode', { skip }, () => {
  let j = after();
  ep(j).play.landedGlobal = 'undeclared_one';
  expectIn(lint(j), /landedGlobal 'undeclared_one' is not declared/);
  j = after();
  ep(j).play.landedGlobal = 'tps_landed';
  j.globalVariables.tps_landed = false;
  assert.deepEqual(lint(j), []);
  j = after();
  delete ep(j).flip;
  expectIn(lint(j), /flip\.mode is not "montage"/);
});

test('strings.stages.play needs a heading, text and button', { skip }, () => {
  for (const k of ['heading', 'text', 'button']) {
    const j = before();
    delete ep(j).strings.stages.play[k];
    expectIn(lint(j), new RegExp(`strings\\.stages\\.play\\.${k} is empty or missing`));
  }
});

test('a play-only episode with an attack block gets a warning, not an error', { skip }, () => {
  const j = before();
  ep(j).attack = { target: 'nobody', maxMessages: 9 };
  const out = lint(j);
  expectIn(out, /the only attack stage is 'play'/);
  assert.ok(!out.some((s) => /needs an attack block/.test(s)), out.join('\n'));
});

test('play is a valid facilitator key and stage id; schema accepts the block and flipPlay', { skip }, () => {
  const j = before();
  ep(j).strings.facilitator = { play: 'Say this.' };
  assert.deepEqual(lint(j), []);
  ep(j).strings.facilitator.bogus = 'x';
  expectIn(lint(j), /strings\.facilitator\.bogus is not a stage id/);
  const [good, bad] = schemaRun([before(), (() => { const b = clone(before()); ep(b).play.junk = 1; return b; })()]);
  assert.deepEqual(good.social, []);
  assert.ok(bad.social.length > 0, 'an unknown play key is rejected');
});
