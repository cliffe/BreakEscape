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
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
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
    s.social.mailClient = { mailboxes: [{ id: 'mb' }], seededMessages: [{ id: 'dl51_mail', mailbox: 'mb', folder: 'inbox', subject: 'A leaf for you', body: 'Hello.' }] };
    const room = Object.values(s.rooms)[0];
    room.objects = room.objects || [];
    room.objects.push({ type: 'notes', id: 'dl51_named', name: 'Reading glasses', takeable: true, readable: true, text: 'Plain.' });
  });
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_block/);
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_mail[^\n]*subject/);
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_named[^\n]*name/);
});

// R3 M1: the mail scan reads seededMessages (the real shape) and keys the allowance on the root message id.
test('DL51 finds a mark phrase in a seeded mail body, and a highlight id does not hide it', { skip }, () => {
  const out = validate((s) => {
    s.social.mailClient = { mailboxes: [{ id: 'mb' }], seededMessages: [{ id: 'dl51_cover', mailbox: 'mb', folder: 'inbox', subject: 'Cover', body: 'She keeps a Codex leaf in her bag.', highlights: [{ id: 'lodge_g_rite_time_h', text: 'in her bag' }] }] };
  });
  assert.match(out, /ERROR[^\n]*DL51[^\n]*mail 'dl51_cover'[^\n]*body/);
});

// R3 M2: the O-clean words are caught in an object's text.
test('DL51 catches "no account on the forum" and "own name" in an object text', { skip }, () => {
  const out = validate((s) => {
    const room = Object.values(s.rooms)[0];
    room.objects = room.objects || [];
    room.objects.push({ type: 'notes', id: 'dl51_noacct', name: 'Slip', takeable: true, readable: true, text: 'She has no account on the forum.' });
    room.objects.push({ type: 'notes', id: 'dl51_ownname', name: 'Slip 2', takeable: true, readable: true, text: 'Posts under her own name.' });
  });
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_noacct/);
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_ownname/);
});

// R1 m8: DL51 also reads accountProfiles contents and an NPC's feed post text; "a handle" is a whole-phrase match.
test('DL51 reads accountProfiles and NPC feed post text, and matches "a handle" on word boundaries', { skip }, () => {
  const out = validate((s) => {
    s.accountProfiles = { dl51_prof: { for: { people: ['ded_pq_vale'] }, contents: [{ type: 'text_file', id: 'dl51_profile', name: 'Profile', takeable: false, readable: true, text: 'Forum name: a handle. Member since 1987.' }] } };
    const room = Object.values(s.rooms)[0];
    room.npcs = room.npcs || [];
    room.npcs.push({ id: 'dl51_feeder', displayName: 'Feeder', npcType: 'person', position: { x: 2, y: 2 },
      feed: { site: 'dl51_site', person: 'dl51_feeder', posts: [{ id: 'dl51_post', text: 'Posting as a handle again.', date: 'Friday' }] } });
    room.objects = room.objects || [];
    room.objects.push({ type: 'notes', id: 'dl51_wordish', name: 'Slip', takeable: true, readable: true, text: 'The handleless door of the Chandler, a handlebar.' });
  });
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_profile[^\n]*a handle/);
  assert.match(out, /ERROR[^\n]*DL51[^\n]*dl51_post[^\n]*a handle/);
  assert.doesNotMatch(out, /DL51[^\n]*dl51_wordish/);
});

// R3 B1: a mail that grants a dealt cell may not sit in the inbox of the suspect who owns the box (its read-state is the value).
test('DL51 flags a cell-granting mail in the owner suspect inbox, and not in a shared box or a sent folder', { skip }, () => {
  const setup = (box, folder) => (s) => {
    const cell = s.social.deduction.roleSets.cells.ded_pq_vale.M;
    s.social.mailClient = {
      mailboxes: [{ id: 'shared' }, { id: 'vale_box', owner: 'ded_pq_vale' }],
      seededMessages: [{ id: 'dl51_state', mailbox: box, folder, unread: true, subject: 'Notice', body: 'Tonight is on.', highlights: [{ id: 'h', text: 'Tonight is on', grants: cell }] }]
    };
  };
  assert.match(validate(setup('vale_box', 'inbox')), /ERROR[^\n]*DL51[^\n]*dl51_state[^\n]*unread\/read state/);
  assert.doesNotMatch(validate(setup('shared', 'inbox')), /DL51[^\n]*dl51_state/);
  assert.doesNotMatch(validate(setup('vale_box', 'sent')), /DL51[^\n]*dl51_state/);
});

test('test_pq_deal raises no DL51 error', { skip }, () => {
  assert.doesNotMatch(validate(), /DL51/);
});
