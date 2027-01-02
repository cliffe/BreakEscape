// SE-C: the lints for urgency.rushed and urgency.gates (ValidateSocial::Mail.target_urgency),
// called in-process.
// Run with: node test/js/validator-social-urgency.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

if (ruby.status !== 0 && process.env.CI) {
  test('ruby is available (required under CI)', () => {
    assert.fail('ruby not found: the validator tests cannot run, and CI must not skip them');
  });
}

const templates = {
  pre_low: { part: 'pretext', urgency: 'low' },
  ask_low: { part: 'ask', urgency: 'low' },
  ask_medium: { part: 'ask', urgency: 'medium' },
  ask_high: { part: 'ask', urgency: 'high' },
};
const sets = (...asks) => ({ pretext: ['pre_low'], ask: ['ask_low', ...asks] });

const rushed = (over = {}) => ({
  id: 't', urgency: { rushed: true, clue: 'a post' }, requiredFactors: ['pretextRelevant'],
  primedFor: { distinctiveValues: ['a', 'b'], minDistinct: 2 }, templateSets: sets('ask_high'), ...over,
});
const gates = (over = {}) => ({
  id: 't', urgency: { gates: true, advisoryMax: 'medium', clue: 'a post' }, requiredFactors: ['pretextRelevant'],
  factorStrings: { urgencyCalibrated: { fail: 'Too pushy.' } }, templateSets: sets('ask_high'), ...over,
});

// [name, target, expected issue or null, mark]
const E = '❌';
const W = '⚠️';
const cases = [
  ['good rushed', rushed(), null],
  ['good gates', gates(), null],
  ['good gates at low, medium template over it', gates({ urgency: { gates: true, advisoryMax: 'low', clue: 'a post' }, templateSets: sets('ask_medium') }), null],
  ['flags set to false', rushed({ urgency: { rushed: false, gates: false } }), null],
  ['rushed not a boolean', rushed({ urgency: { rushed: 'yes' } }), /urgency\.rushed must be true or false/, E],
  ['gates not a boolean', gates({ urgency: { gates: 1, advisoryMax: 'medium' } }), /urgency\.gates must be true or false/, E],
  ['rushed with serverJudge', rushed({ serverJudge: true }), /rushed is set on a serverJudge target/, E],
  ['gates with serverJudge', gates({ serverJudge: true }), /gates is set on a serverJudge target/, E],
  ['both flags', gates({ urgency: { rushed: true, gates: true, advisoryMax: 'medium' } }), /sets both rushed and gates/, E],
  ['gates with no advisoryMax', gates({ urgency: { gates: true, clue: 'a post' } }), /there is no advisoryMax/, E],
  ['gates at high', gates({ urgency: { gates: true, advisoryMax: 'high', clue: 'a post' } }), /advisoryMax is high/, E],
  ['gates with no own fail line', gates({ factorStrings: {} }), /factorStrings\.urgencyCalibrated\.fail is missing/, E],
  ['rushed, pretext not required', rushed({ requiredFactors: ['senderTrust'] }), /does not require pretextRelevant/, E],
  ['rushed, no distinctiveValues', rushed({ primedFor: { minDistinct: 2 } }), /distinctiveValues is empty/, E],
  ['rushed, minDistinct 1', rushed({ primedFor: { distinctiveValues: ['a'], minDistinct: 1 } }), /minDistinct is 1/, E],
  ['rushed, no high template', rushed({ templateSets: sets('ask_medium') }), /none of the target's pretext or ask templates is high urgency/, W],
  ['gates, nothing over the limit', gates({ templateSets: sets('ask_medium') }), /no pretext or ask template of the target goes over medium/, W],
  ['gates with boostIfGlobal naming urgency', gates({ boostIfGlobal: { g: 'urgencyCalibrated' } }), /are ignored/, W],
  ['gates with urgency advisory', gates({ advisoryFactors: ['urgencyCalibrated'] }), /are ignored/, W],
  ['gates with urgency advisory in factors', gates({ factors: [{ id: 'urgencyCalibrated', mode: 'advisory' }] }), /are ignored/, W],
  ['gates with urgency required in factors', gates({ factors: [{ id: 'urgencyCalibrated', mode: 'required' }] }), null],
  ['gates, boostIfGlobal naming another factor', gates({ boostIfGlobal: { g: 'pretextRelevant' } }), null],
  ['gates on a character target', gates({ character: 'c' }), /on_email ink must handle email_first_fail == urgencyCalibrated/, W],
  ['rushed on a character target', rushed({ character: 'c' }), null],
  ['rushed with no clue', rushed({ urgency: { rushed: true } }), /rushed is set but there is no clue note.*this person is rushed\./, W],
  ['rushed with a blank clue', rushed({ urgency: { rushed: true, clue: '  ' } }), /there is no clue note/, W],
  ['gates with no clue', gates({ urgency: { gates: true, advisoryMax: 'medium' } }), /gates is set but there is no clue note.*this person is careful\./, W],
  ['neither flag, no clue', rushed({ urgency: {} }), null],
  ['clue that is not a string is left to the schema', rushed({ urgency: { rushed: true, clue: 5 } }), null],
];

let results;
function lintAll() {
  if (results) return results;
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    require 'json'
    targets = JSON.parse(${JSON.stringify(JSON.stringify(cases.map((c) => c[1])))})
    json = { 'globalVariables' => {}, 'social' => { 'templates' => JSON.parse(${JSON.stringify(JSON.stringify(templates))}) } }
    ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'])
    puts JSON.generate(targets.map { |t| ValidateSocial::Mail.target_urgency(ctx, t, 't') })`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  results = JSON.parse(r.stdout.trim().split('\n').pop());
  return results;
}

cases.forEach(([name, , expected, mark], i) => {
  test(`urgency lint: ${name}`, { skip }, () => {
    const out = lintAll()[i];
    if (!expected) return assert.deepEqual(out, []);
    assert.equal(out.length, 1, out.join('\n'));
    assert.ok(out[0].startsWith(mark), out[0]);
    assert.match(out[0], expected);
  });
});

// JSON.stringify writes 2.0 as 2, so the Float is put in on the Ruby side.
test('urgency lint: rushed with minDistinct written as 2.0', { skip }, () => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    require 'json'
    t = JSON.parse(${JSON.stringify(JSON.stringify(rushed()))})
    t['primedFor']['minDistinct'] = 2.0
    json = { 'social' => { 'templates' => JSON.parse(${JSON.stringify(JSON.stringify(templates))}) } }
    ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'])
    puts JSON.generate(ValidateSocial::Mail.target_urgency(ctx, t, 't'))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), []);
});

// The closed-target decoy: a rushed person needs one detail fewer, so the decoy must carry none.
const decoyTemplates = {
  ...templates,
  pre_none: { part: 'pretext', urgency: 'low' },
  pre_one: { part: 'pretext', urgency: 'low', implies: [{ value: 'a' }] },
  pre_two: { part: 'pretext', urgency: 'low', implies: [{ value: 'a' }, { value: 'b' }] },
};
const closed = (pretext, over = {}) => rushed({ templateSets: { pretext, ask: ['ask_high'] }, ...over });
const decoyCases = [
  ['rushed, decoy one detail short', closed(['pre_one', 'pre_two']), true],
  ['rushed, decoy with no detail', closed(['pre_none', 'pre_two']), false],
  ['not rushed, decoy one detail short', closed(['pre_one', 'pre_two'], { urgency: {} }), false],
  ['rushed but no high template', closed(['pre_one', 'pre_two'], { templateSets: { pretext: ['pre_one', 'pre_two'], ask: ['ask_low'] } }), false],
  ['rushed on serverJudge', closed(['pre_one', 'pre_two'], { serverJudge: true }), false],
];
decoyCases.forEach(([name, target, flagged]) => {
  test(`decoy lint: ${name}`, { skip }, () => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
      require 'json'
      tpls = JSON.parse(${JSON.stringify(JSON.stringify(decoyTemplates))})
      json = { 'social' => { 'templates' => tpls } }
      ctx = ValidateSocial::Context.new(json: json, repo_root: '.', social: json['social'])
      puts JSON.generate(ValidateSocial::Mail.closed_target_decoy(ctx, JSON.parse(${JSON.stringify(JSON.stringify(target))}), tpls, 't'))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout.trim().split('\n').pop());
    assert.equal(out.length, flagged ? 1 : 0, out.join('\n'));
  });
});
