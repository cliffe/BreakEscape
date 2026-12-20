// The icon board's keys in scripts/scenario-schema.json (review ICON_BOARD_CORE_R1): a profile's `icon` sits on the
// profile (it was once placed inside `parts`, so the schema rejected it), and every overridable icon-board string is a
// declared `strings` key. Run with: bin/test-js test/js/validator-social-deduction-icons-schema.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SCHEMA = join(root, 'scripts/scenario-schema.json');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const schema = JSON.parse(readFileSync(SCHEMA, 'utf8'));
const dedProps = schema.definitions.socialDeduction.properties;

const schemaErrors = (doc) => {
  const script = `require 'set'
require 'json'
require 'json-schema'
schema = JSON.parse(File.read(${JSON.stringify(SCHEMA)}))
puts JSON.generate(JSON::Validator.fully_validate(schema, JSON.parse(STDIN.read), strict: false))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(doc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
};
const base = () => JSON.parse(readFileSync(join(root, 'test/js/fixtures/social_deduction/good/scenario.json'), 'utf8'));

test('the profile icon is declared on the profile, not inside parts', () => {
  const profile = dedProps.profiles.items;
  assert.ok(profile.properties.icon, 'profiles[].icon');
  assert.ok(!profile.properties.parts.icon, 'no stray icon keyword inside parts');
});

test('a profile icon, short, slot icon and the icon-board strings pass the schema; a bad icon id does not', { skip }, () => {
  const doc = base();
  const d = doc.social.deduction;
  d.boardView = 'icons';
  d.profiles[0].icon = 'suspect-guilty';
  d.slots[0].icon = 'slot-where';
  d.slots[0].short = 'Where';
  d.strings = { keyHeading: 'Key', leafNo: 'no', leafHas: 'has', leafRuledOut: 'ruled out', leafNotFound: 'not found', supplyCount: '<label>: <found> of <count>' };
  assert.deepEqual(schemaErrors(doc), []);
  d.profiles[0].icon = 'Not A File';
  assert.ok(schemaErrors(doc).some((e) => /profiles\/0\/icon/.test(e)), 'a bad profile icon id is rejected');
});

test('every overridable icon-board string the engine reads is declared in the schema strings list', async () => {
  const { OVERRIDABLE_KEYS } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/deduction-strings.js')));
  const declared = Object.keys(dedProps.strings.properties);
  const iconKeys = OVERRIDABLE_KEYS.slice(OVERRIDABLE_KEYS.indexOf('keyHeading'));
  assert.ok(iconKeys.length >= 20, `found ${iconKeys.length}`);
  for (const k of iconKeys) assert.ok(declared.includes(k), `schema strings lacks ${k}`);
});

test('the schema placeholder names match what the engine fills', () => {
  const p = dedProps.strings.properties;
  assert.match(p.keyGuilty.description, /<k>/);
  assert.match(p.settledByCount.description, /<k>/);
  assert.match(p.tileUnknown.description, /<slot label>/);
  assert.match(p.tileDestroyed.description, /<slot label>/);
});
