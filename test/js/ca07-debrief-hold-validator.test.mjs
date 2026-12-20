// The opt-in debrief hold and the outcome card, as the validator sees them (ca07 R1205).
// Run with: node --test test/js/ca07-debrief-hold-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scenario = () => JSON.parse(readFileSync(join(root, 'scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8'));
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };
const clone = (o) => JSON.parse(JSON.stringify(o));

function check(json) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_social.rb'))}
    json = JSON.parse(${JSON.stringify(JSON.stringify(json))})
    puts JSON.generate(ValidateSocial.check(json, repo_root: ${JSON.stringify(root)}))`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split("\n").pop());
}
const mine = (issues, re) => issues.filter((m) => re.test(m));
const beat = (j) => j.social.awarenessEpisode.stepAways[0];

test('ca07 as shipped raises no outcome or hold warning', { skip }, () => {
  assert.deepEqual(mine(check(scenario()), /WaitingOutcome|holdDebrief|outcomeGlobal/), []);
});

test('outcomeGlobal without strings.stepAwayWaitingOutcome warns', { skip }, () => {
  const j = clone(scenario());
  delete j.social.awarenessEpisode.strings.stepAwayWaitingOutcome;
  const hits = mine(check(j), /stepAwayWaitingOutcome is missing/);
  assert.equal(hits.length, 1, hits.join('\n'));
  assert.ok(hits[0].startsWith('⚠️'));
});

test('an empty stepAwayWaitingOutcome warns too; no outcomeGlobal means no warning', { skip }, () => {
  const j = clone(scenario());
  j.social.awarenessEpisode.strings.stepAwayWaitingOutcome = '  ';
  assert.equal(mine(check(j), /stepAwayWaitingOutcome is missing/).length, 1);
  const k = clone(scenario());
  delete beat(k).outcomeGlobal;
  delete k.social.awarenessEpisode.strings.stepAwayWaitingOutcome;
  assert.equal(mine(check(k), /stepAwayWaitingOutcome is missing/).length, 0);
});

test('holdDebrief: a non-boolean is an error; true without resumeOnDone warns', { skip }, () => {
  const j = clone(scenario());
  beat(j).holdDebrief = 'yes';
  assert.equal(mine(check(j), /holdDebrief must be true or false/).length, 1);
  const k = clone(scenario());
  beat(k).resumeOnDone = false;
  assert.equal(mine(check(k), /holdDebrief is set but/).length, 1);
});
