// A1: validator checks for the slip-gated post-defend beat (slipGlobal / slipOnly) and its copy keys.
// Run with: node --test test/js/validator-social-slip-beat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fx = (n) => JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_awareness', n), 'utf8'));
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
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
const ep = (j) => j.social.awarenessEpisode;
const slip = (j) => lint(j).filter((s) => /slipGlobal|slipOnly|Slip|no timer sets doneGlobal|fires in under 30 s/.test(s));
const hits = (arr, re) => arr.filter((s) => re.test(s)).length;

function mk() {
  const j = fx('clean_full.json');
  j.globalVariables = { ...(j.globalVariables || {}), kit_x_ready: false, kit_x_done: false, kit_x_caught: false };
  j.timers = [{ id: 't_done', startOnGlobal: 'kit_x_ready', delayMs: 45000, setGlobal: { kit_x_done: true } }];
  const e = ep(j);
  e.strings = { ...(e.strings || {}), stepAway: 'Go and read the notice in the ep room.', stepAwaySlip: 'You missed the key message. Go to the ep room.' };
  e.stepAways = [{ id: 'b1', after: 'defend', event: 'episode_step_away', readyGlobal: 'kit_x_ready', doneGlobal: 'kit_x_done', resumeOnDone: true, slipGlobal: 'kit_x_caught' }];
  return j;
}
const beat = (j) => ep(j).stepAways[0];

test('A1: a well-formed slip beat raises nothing slip-related', { skip }, () => {
  assert.deepEqual(slip(mk()), []);
  const j = mk(); beat(j).slipOnly = true;
  assert.deepEqual(slip(j), []);
});

test('A1: slipOnly must be a boolean and needs slipGlobal', { skip }, () => {
  let j = mk(); beat(j).slipOnly = 'yes';
  assert.equal(hits(slip(j), /slipOnly must be true or false/), 1);
  j = mk(); delete beat(j).slipGlobal; beat(j).slipOnly = true;
  assert.equal(hits(slip(j), /slipOnly is true with no slipGlobal/), 1);
});

test('A1: slipGlobal must be a declared non-empty string', { skip }, () => {
  let j = mk(); beat(j).slipGlobal = '';
  assert.ok(hits(slip(j), /slipGlobal must be the name of a declared global/) >= 1);
  j = mk(); beat(j).slipGlobal = 'kit_never_declared';
  assert.equal(hits(slip(j), /slipGlobal 'kit_never_declared' is not declared/), 1);
});

test('A1: slipGlobal needs readyGlobal, doneGlobal and resumeOnDone', { skip }, () => {
  let j = mk(); delete beat(j).readyGlobal;
  assert.equal(hits(slip(j), /needs a readyGlobal/), 1);
  j = mk(); delete beat(j).doneGlobal; beat(j).resumeOnDone = false;
  assert.equal(hits(slip(j), /needs a doneGlobal/), 1);
  j = mk(); beat(j).resumeOnDone = false;
  assert.equal(hits(slip(j), /needs resumeOnDone: true/), 1);
});

test('A1: slipGlobal on a beat that is not after defend is an error', { skip }, () => {
  const j = mk();
  const e = ep(j);
  e.stepAways.unshift({ id: 'early', after: 'brief', event: 'episode_early_away', readyGlobal: 'kit_x_ready', doneGlobal: 'kit_x_done', resumeOnDone: true, slipGlobal: 'kit_x_caught' });
  assert.equal(hits(slip(j), /not after defend/), 1);
});

test('A1: no timer setting doneGlobal is an error; only fast timers warn', { skip }, () => {
  let j = mk(); j.timers = [];
  assert.equal(hits(slip(j), /no timer sets doneGlobal/), 1);
  j = mk(); j.timers[0].delayMs = 5000;
  assert.equal(hits(slip(j), /fires in under 30 s/), 1, slip(j).join('\n'));
  assert.equal(hits(slip(j), /no timer sets/), 0);
});

test('A1: a missing stepAwaySlip warns', { skip }, () => {
  const j = mk(); delete ep(j).strings.stepAwaySlip;
  assert.equal(hits(slip(j), /stepAwaySlip/), 1, slip(j).join('\n'));
});
