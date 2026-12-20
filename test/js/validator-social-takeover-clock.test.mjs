// ca08: the validator's takeover-clock param checks (scripts/validate_social/awareness.rb, play_scene_checks).
// One failing case per lint, on a play-before-flip episode built from clean_mistake.json that names the
// takeover-clock scene with test/js/fixtures/takeover_clock_params.json.
// Run with: node test/js/validator-social-takeover-clock.test.mjs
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

const tcParams = () => JSON.parse(readFileSync(join(root, 'test/js/fixtures/takeover_clock_params.json'), 'utf8'));

function episode() {
  const j = fx('clean_mistake.json');
  const e = ep(j);
  e.stages = ['brief', 'play', 'flip', 'defend', 'debrief'];
  delete e.mistake;
  delete e.flip;
  e.play = { scene: 'takeover-clock', landedGlobal: 'kit_tc_landed', params: tcParams() };
  j.globalVariables.kit_tc_landed = false;
  j.globalVariables.kit_ca08_response = '';
  e.strings = { ...e.strings, flipHeading: 'What it did', flipPlay: { landed: 'It landed.', missed: 'It missed.' },
    stages: { play: { heading: 'Play', text: 'Go.', button: 'Go' } } };
  delete e.strings.flipMontageByChoice;
  return j;
}
const mutate = (fn) => { const j = episode(); fn(ep(j).play.params, j); return lint(j); };

test('the full takeover-clock params are clean', { skip }, () => {
  assert.deepEqual(lint(episode()), []);
});

test('params must be an object with every group', { skip }, () => {
  for (const g of ['hana', 'words', 'end', 'count', 'replay', 'actions']) {
    const out = mutate((p) => { delete p[g]; });
    assert.ok(hits(out, new RegExp(`play\\.params\\.${g}[ .]`)) >= 1, `${g}\n${out.join('\n')}`);
  }
  const j = episode();
  ep(j).play.params = 'nope';
  expectIn(lint(j), /play\.params must be an object/);
});

test('blank words are errors, one per key', { skip }, () => {
  expectIn(mutate((p) => { p.hana.name = ''; }), /params\.hana\.name is empty or missing/);
  expectIn(mutate((p) => { delete p.hana.lines.oneSign; }), /params\.hana\.lines\.oneSign is empty/);
  expectIn(mutate((p) => { delete p.hana.status.rang; }), /params\.hana\.status\.rang is empty/);
  expectIn(mutate((p) => { delete p.words.backLog; }), /params\.words\.backLog is empty/);
  expectIn(mutate((p) => { delete p.end.realCases; }), /params\.end\.realCases is empty/);
  expectIn(mutate((p) => { delete p.count.never; }), /params\.count\.never is empty/);
  expectIn(mutate((p) => { delete p.replay.fixedLine; }), /params\.replay\.fixedLine is empty/);
  expectIn(mutate((p) => { delete p.replay.buttons.password; }), /params\.replay\.buttons\.password is empty/);
  expectIn(mutate((p) => { delete p.replay.summaries.let; }), /params\.replay\.summaries\.let is empty/);
  expectIn(mutate((p) => { delete p.replay.lines.signout; }), /params\.replay\.lines\.signout is empty/);
  expectIn(mutate((p) => { delete p.replay.tallyLabels.deskKnew; }), /params\.replay\.tallyLabels\.deskKnew is empty/);
});

test('words.lockedRead and words.hiddenByRule are optional, and must be non-blank strings when present', { skip }, () => {
  assert.deepEqual(mutate((p) => { p.words.lockedRead = 'Read her mail first.'; p.words.hiddenByRule = 'Hidden by your rule'; }), []);
  expectIn(mutate((p) => { p.words.lockedRead = ''; }), /params\.words\.lockedRead must be a non-blank string/);
  expectIn(mutate((p) => { p.words.hiddenByRule = 5; }), /params\.words\.hiddenByRule must be a non-blank string/);
  expectIn(mutate((p) => { p.words.hiddenByRule = null; }), /params\.words\.hiddenByRule must be a non-blank string/);
});

test('all seven actions need a label and a log; the four with a sign need the sign', { skip }, () => {
  expectIn(mutate((p) => { delete p.actions.rule; }), /actions\.rule must be an object/);
  expectIn(mutate((p) => { delete p.actions.copy.label; }), /actions\.copy\.label is empty/);
  expectIn(mutate((p) => { delete p.actions.read.log; }), /actions\.read\.log is empty/);
  expectIn(mutate((p) => { delete p.actions.reply.sign; }), /actions\.reply\.sign is empty/);
  expectIn(mutate((p) => { delete p.actions.send.sign; }), /actions\.send\.sign is empty/);
  const out = mutate((p) => { p.actions.read.sign = undefined; });
  assert.deepEqual(out, [], 'a quiet action needs no sign');
  expectIn(mutate((p) => { p.actions.extra = { label: 'x', log: 'y' }; }), /actions\.extra is not one of the seven action ids/);
});

test('the six things left behind and the search each need a stamp and a still line', { skip }, () => {
  for (const id of ['rule', 'phone', 'payment', 'system', 'contacts', 'clients', 'search']) {
    expectIn(mutate((p) => { delete p.replay.leftBehind[id]; }), new RegExp(`leftBehind\\.${id} must be an object`));
    expectIn(mutate((p) => { delete p.replay.leftBehind[id].still; }), new RegExp(`leftBehind\\.${id}\\.still is empty`));
  }
  expectIn(mutate((p) => { delete p.replay.leftBehind; }), /leftBehind must be an object with the six/);
});

test('hana.avatar is optional, a plain assets png path, and must exist under public/break_escape', { skip }, () => {
  assert.deepEqual(mutate((p) => { delete p.hana.avatar; }), [], 'optional');
  assert.deepEqual(mutate((p) => { p.hana.avatar = 'assets/characters/irina_volkova_headshot.png'; }), []);
  expectIn(mutate((p) => { p.hana.avatar = ''; }), /hana\.avatar must be a non-blank/);
  expectIn(mutate((p) => { p.hana.avatar = '   '; }), /hana\.avatar must be a non-blank/);
  expectIn(mutate((p) => { p.hana.avatar = 7; }), /hana\.avatar must be a non-blank/);
  expectIn(mutate((p) => { p.hana.avatar = 'https://x.test/a.png'; }), /must be a plain assets\/\.\.\.\.png path/);
  expectIn(mutate((p) => { p.hana.avatar = 'assets/../secret.png'; }), /must be a plain assets/);
  expectIn(mutate((p) => { p.hana.avatar = 'assets/characters/nobody_headshot.png'; }), /is not a file under public\/break_escape/);
});

test('responseGlobal must be declared (default kit_ca08_response) and revealMs a number', { skip }, () => {
  let j = episode();
  delete j.globalVariables.kit_ca08_response;
  expectIn(lint(j), /responseGlobal 'kit_ca08_response' is not declared in globalVariables/);
  j = episode();
  ep(j).play.params.responseGlobal = 'kit_tc_response';
  expectIn(lint(j), /responseGlobal 'kit_tc_response' is not declared/);
  j.globalVariables.kit_tc_response = '';
  assert.deepEqual(lint(j), []);
  j = episode();
  ep(j).play.params.revealMs = -5;
  expectIn(lint(j), /revealMs must be a number/);
  j = episode();
  ep(j).play.params.revealMs = 0;
  assert.deepEqual(lint(j), []);
});

test('the scene is registered, and the schema accepts the params block', { skip }, () => {
  const [good] = schemaRun([episode()]);
  assert.deepEqual(good.social, []);
  const j = episode();
  ep(j).play.scene = 'takeover-clocks';
  expectIn(lint(j), /'takeover-clocks' is not registered in minigames\/index\.js/);
});
