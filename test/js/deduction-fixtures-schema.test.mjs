// F5 (deduction milestone R1): every deduction test fixture scenario is valid against
// scripts/scenario-schema.json, so a key the schema rejects (the EQ3 skeleton bug: `slot` on a fact's
// `deduction`) cannot hide in a fixture the code reads. The Ruby-built support scenario is checked in
// test/models/break_escape/deduction_scenario_schema_test.rb.
// Run with: bin/test-js test/js/deduction-fixtures-schema.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fixtures = join(root, 'test/js/fixtures/social_deduction');
const SCHEMA = join(root, 'scripts/scenario-schema.json');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

const errorsFor = (docs) => {
  const script = `require 'set'
require 'json'
require 'json-schema'
schema = JSON.parse(File.read(${JSON.stringify(SCHEMA)}))
puts JSON.generate(JSON.parse(STDIN.read).map { |d| JSON::Validator.fully_validate(schema, d, strict: false) })`;
  const r = rubySync(['-e', script], { input: JSON.stringify(docs), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

const dirs = readdirSync(fixtures, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(fixtures, d.name, 'scenario.json')))
  .map((d) => d.name).sort();

test('there are deduction fixture scenarios to check', () => {
  assert.ok(dirs.length >= 8, `found ${dirs.length}: ${dirs.join(', ')}`);
});

for (const name of dirs) {
  test(`fixture ${name}/scenario.json is valid against the scenario schema`, { skip }, () => {
    const doc = JSON.parse(readFileSync(join(fixtures, name, 'scenario.json'), 'utf8'));
    assert.deepEqual(errorsFor([doc])[0], []);
  });
}

test('the check catches the EQ3 shape: a fact whose deduction block names a slot', { skip }, () => {
  const doc = JSON.parse(readFileSync(join(fixtures, 'good', 'scenario.json'), 'utf8'));
  const facts = doc.social.intelFacts;
  const id = Object.keys(facts).find((k) => facts[k].deduction);
  assert.ok(id, 'the good fixture has a cell');
  facts[id].deduction.slot = 'motive';
  assert.ok(errorsFor([doc])[0].length > 0);
});
