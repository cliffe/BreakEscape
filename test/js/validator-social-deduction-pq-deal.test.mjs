// DL50 (personal quests slice 1): the dealer's rule checks run by the validator on a scenario with
// social.deduction.roleSets. test_pq_deal must enumerate its deals with zero failures; a broken rule set must error.
// Run with: bin/test-js test/js/validator-social-deduction-pq-deal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function validate(mutate) {
  const tmp = mkdtempSync(join(tmpdir(), 'pq-deal-'));
  const dir = join(tmp, 'scenarios', 'test_pq_deal');
  cpSync(join(root, 'scenarios', 'test_pq_deal'), dir, { recursive: true });
  const file = join(dir, 'scenario.json.erb');
  if (mutate) {
    const s = JSON.parse(readFileSync(file, 'utf8'));
    mutate(s);
    writeFileSync(file, JSON.stringify(s, null, 2));
  }
  const r = spawnSync('bundle', ['exec', 'ruby', join(root, 'scripts/validate_scenario.rb'), file], { cwd: root, env, encoding: 'utf8' });
  return (r.stdout || '') + (r.stderr || '');
}

test('test_pq_deal: DL50 counts the deals and reports no failure', { skip }, () => {
  const out = validate();
  assert.match(out, /DL50: 360 deals counted \(360 for 1\.\.1; per-member checks cover every deal\), 0 failure\(s\), 3 fixture\(s\) checked/);
  assert.doesNotMatch(out, /DL50.*ERROR|ERROR.*DL50/);
});

test('a range beyond maxRangeProven is an error', { skip }, () => {
  const out = validate((s) => { s.social.deduction.cultists = { min: 1, max: 2 }; });
  assert.match(out, /DL50/);
  assert.match(out, /ERROR[^\n]*DL50|DL50[^\n]*ERROR/);
});

test('a broken rule set (one route to a required lock) is an error', { skip }, () => {
  const out = validate((s) => { s.social.deduction.roleSets.requiredLocks.pq_vestry_cabinet = ['pq_brass_key']; });
  assert.match(out, /R12/);
});

test('a clue count is refused for a roleSets scenario', { skip }, () => {
  const out = validate((s) => { s.social.deduction.clues.w_mark.count = 1; });
  assert.match(out, /DL50[^\n]*count|count[^\n]*DL50/);
});

// The DL50 additions of the R2 review: written-out rules and tide, and the opening walk feeding R4.
test('a missing roleSets.tide is an error', { skip }, () => {
  const out = validate((s) => { delete s.social.deduction.roleSets.tide; });
  assert.match(out, /ERROR[^\n]*DL50: a dealt case needs roleSets\.tide/);
});

for (const key of ['marksPerCultist', 'herrings', 'hearsayTrue']) {
  test(`a roleSets.rules.${key} left to the code default is an error`, { skip }, () => {
    const out = validate((s) => { delete s.social.deduction.roleSets.rules[key]; });
    assert.match(out, new RegExp(`ERROR[^\\n]*DL50: a dealt case needs roleSets\\.rules\\.${key} written out`));
  });
}

test('a tide value that is not a whole number is an error', { skip }, () => {
  const out = validate((s) => { s.social.deduction.roleSets.tide.reveal = '20'; });
  assert.match(out, /ERROR[^\n]*DL50: range: roleSets\.tide\.reveal must be a whole number/);
});

test('herringMarks 0 and a member who can never be a cultist are errors', { skip }, () => {
  assert.match(validate((s) => { s.social.deduction.roleSets.rules.herringMarks = 0; }), /ERROR[^\n]*DL50: range: roleSets\.rules\.herringMarks must be at least 1/);
  assert.match(validate((s) => { s.social.deduction.roleSets.questOnly.ded_pq_vale = []; }), /ERROR[^\n]*DL50: range: ded_pq_vale can never be dealt as a cultist/);
});

test('a second wording that names another member is an R11 error', { skip }, () => {
  const out = validate((s) => { s.social.deduction.roleSets.templates.W.mark[1].lines = ['ADA VALE was here']; });
  assert.match(out, /ERROR[^\n]*DL50: R11: document [^\n]*wording 1[^\n]*mentions ADA VALE/);
});

test('an opening room that gives cells settles members (R4 reads the validator opening walk)', { skip }, () => {
  const clean = validate();
  assert.doesNotMatch(clean, /DL50: R4/);
  const out = validate((s) => { delete s.rooms.pq_archive.locked; });
  assert.match(out, /ERROR[^\n]*DL50: R4:/);
});

// DL51 (PQ 7b R1 B2): an object's readable text holds in every deal, so it may not state a mark.
test('an object whose text states a mark is a DL51 error', { skip }, () => {
  const out = validate((s) => {
    const room = Object.values(s.rooms)[0];
    room.objects = room.objects || [];
    room.objects.push({ type: 'notes', id: 'dl51_probe', name: 'Probe', takeable: true, readable: true, text: 'A Codex leaf, folded small.' });
  });
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_probe/);
});

test('DL51 reads an OSINT block, a mail subject and an object name too', { skip }, () => {
  const out = validate((s) => {
    s.social.osint = { sites: [{ id: 'dl51_site', name: 'Probe site', pages: [{ id: 'p', title: 'P', path: '/p', blocks: [{ id: 'dl51_block', text: 'Someone posted a hip flask photo.' }] }] }] };
    s.social.mailClient = { mailboxes: [{ id: 'mb', messages: [{ id: 'dl51_mail', subject: 'A leaf for you', body: 'Hello.' }] }] };
    const room = Object.values(s.rooms)[0];
    room.objects = room.objects || [];
    room.objects.push({ type: 'notes', id: 'dl51_named', name: 'Reading glasses', takeable: true, readable: true, text: 'Plain.' });
  });
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_block/);
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_mail[^\n]*subject/);
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_named[^\n]*name/);
});

test('test_pq_deal raises no DL51 error', { skip }, () => {
  assert.doesNotMatch(validate(), /DL51/);
});
