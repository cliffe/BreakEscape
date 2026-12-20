// DL47, the hearsay lint (mistakes-cost plan slice B): a `hearsay` block names a valid suspect, clue (and slot) and a
// social.people source, never sits beside `deduction`, has its se_intel_ global, and its text is reported speech.
// Built on the clean fixture test/js/fixtures/social_deduction/good/, as validator-social-deduction does.
// Run with: bin/test-js test/js/validator-social-deduction-hearsay.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = 'test/js/fixtures/social_deduction';
const load = () => JSON.parse(readFileSync(join(root, FIX, 'good', 'scenario.json'), 'utf8'));
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function lintAll(cases) {
  const temps = cases.map(() => {
    const tmp = mkdtempSync(join(tmpdir(), 'ded-hearsay-'));
    const dir = join(tmp, FIX, 'good');
    mkdirSync(dirname(dir), { recursive: true });
    cpSync(join(root, FIX, 'good'), dir, { recursive: true });
    return [tmp, dir];
  });
  try {
    const input = cases.map((c, i) => ({ json: c, root: temps[i][0], dir: temps[i][1] }));
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      out = JSON.parse($stdin.read).map { |c| ValidateSocial.check(c['json'], repo_root: c['root'], valid_item_types: nil, scenario_dir: c['dir']) }
      puts JSON.generate(out)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(input), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  } finally {
    temps.forEach(([tmp]) => rmSync(tmp, { recursive: true, force: true }));
  }
}

const SUSPECT = 'ded_b_okoro';
const withHearsay = (f = () => {}) => {
  const j = load();
  j.globalVariables.se_intel_b_hs_one = false;
  j.social.intelFacts.b_hs_one = {
    text: 'Samira Haddad says Ngozi Okoro had a personal device on the network.',
    label: 'Haddad says: Okoro had a device',
    subject: SUSPECT,
    source: 'ded_b_haddad',
    hearsay: { suspect: SUSPECT, clue: 'personal_device', slot: 'device', source: 'ded_b_haddad' }
  };
  f(j, j.social.intelFacts.b_hs_one);
  return j;
};
const errs = (issues) => issues.filter((s) => s.startsWith('❌') && s.includes('DL47: '));
const has = (list, sub) => assert.ok(list.some((s) => s.includes(sub)), `'${sub}' missing in:\n${list.join('\n')}`);

test('a well-formed hearsay fact raises no issue; the clean fixture is unchanged', { skip }, () => {
  const [base, ok] = lintAll([load(), withHearsay()]);
  assert.deepEqual(errs(base), []);
  const board = (list) => list.filter((x) => !x.includes('boardView is not'));
  assert.deepEqual(board(ok), board(base));
});

test('reported speech: a bare statement fails, a source-name-first verb passes (full name or first word)', { skip }, () => {
  const r = lintAll([
    withHearsay((j, f) => { f.text = 'Ngozi Okoro had a personal device on the network.'; }),
    withHearsay((j, f) => { f.text = 'The cleaner told Ngozi Okoro had a device.'; }),
    withHearsay((j, f) => { f.text = 'Samira told me Okoro had a device.'; }),
    withHearsay((j, f) => { f.text = 'Samira claims Okoro had a device.'; })
  ]);
  has(errs(r[0]), 'bare statement');
  has(errs(r[1]), 'bare statement');
  assert.deepEqual(errs(r[2]), []); // "Samira told me ..." is reported speech
  assert.deepEqual(errs(r[3]), []);
});

test('reported speech accepts first name, surname, two-word first name and the title-dropped forms; rejects other openings', { skip }, () => {
  const person = (j, name, extra = {}) => { Object.assign(j.social.people.find((p) => p.id === 'ded_b_haddad'), { name }, extra); };
  const mk = (name, text, extra) => withHearsay((j, f) => { person(j, name, extra); f.text = text; });
  const r = lintAll([
    mk('Prof. Harriet Quayle', 'Harriet says Delphine signs under her own name.'),
    mk('Prof. Harriet Quayle', 'Quayle says Delphine signs under her own name.'),
    mk('Prof. Harriet Quayle', 'Prof. Quayle says Delphine signs under her own name.'),
    mk('Prof. Harriet Quayle', 'Professor Quayle told me Delphine signs under her own name.'),
    mk('Prof. Harriet Quayle', 'Harriet Quayle says Delphine signs under her own name.'),
    mk('Mei Lin Hargreaves', 'Mei Lin says Ravi has a Codex copy.'),
    mk('Mei Lin Hargreaves', 'Hargreaves says Ravi has a Codex copy.'),
    mk('Mei Lin Hargreaves', 'Mei says Ravi has a Codex copy.'),
    mk('Samira Haddad', 'Sam says Okoro had a device.', { displayName: 'Sam Haddad', aliases: ['Sam'] }),
    mk('Prof. Harriet Quayle', 'Someone says Delphine signs under her own name.'),
    mk('Prof. Harriet Quayle', 'Delphine signs under her own name, says Harriet.'),
    mk('Mei Lin Hargreaves', 'Lin says Ravi has a Codex copy.'),
    mk('Prof. Harriet Quayle', 'Prof. says Delphine signs under her own name.')
  ]);
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) assert.deepEqual(errs(r[i]), [], `case ${i}`);
  for (const i of [9, 10, 11, 12]) has(errs(r[i]), 'bare statement');
});

test('reported speech: a bare statement in a later sentence fails; quoted speech and "Prof." inside the claim pass', { skip }, () => {
  const mk = (text) => withHearsay((j, f) => { f.text = text; });
  const r = lintAll([
    mk('Samira heard the clock strike. Okoro had a device on the network.'),
    mk('Samira thought it was odd. Okoro was in the hall.'),
    mk('Samira says: "Okoro had a device. He hid it." That is all she said.'),
    mk('Samira says Prof. Okoro had a device on the network.')
  ]);
  has(errs(r[0]), 'bare statement');
  has(errs(r[1]), 'bare statement');
  assert.deepEqual(errs(r[2]), []); // quoted speech may hold its own sentences
  assert.deepEqual(errs(r[3]), []);
});

test('reported speech: initials, abbreviations, times, ellipses and UK single quotes are not sentence breaks (MCI B R2 m2)', { skip }, () => {
  const mk = (text) => withHearsay((j, f) => { f.text = text; });
  const pass = [
    'Samira says Okoro left at 9 p.m. Okoro was seen on the stairs.',
    'Samira says J. Smith was in the hall.',
    'Samira says St. John was in the hall.',
    'Samira says... Okoro was in the hall.',
    'Samira says\u2026 Okoro was in the hall.',
    "Samira says 'Okoro was in the hall. He left.'",
    'Samira says \u2018Okoro was in the hall. He left.\u2019',
    "Samira says Okoro's device was on the desk."
  ];
  const fail = [
    'Samira says Okoro had a device. He hid it.',
    'Samira says Okoro left at 9 p.m. Okoro was seen. He hid it.',
    "Samira says 'Okoro had a device' and left. Okoro lied.",
    'Samira says J. Smith left. Okoro lied.',
    'Samira heard the clock strike. Okoro had a device on the network.'
  ];
  const r = lintAll([...pass, ...fail].map(mk));
  pass.forEach((t, i) => assert.deepEqual(errs(r[i]), [], t));
  fail.forEach((t, i) => has(errs(r[pass.length + i]), 'bare statement'));
});

test('reported speech: an abbreviation, initial, time or etc. before a sentence-starting word is a break; a lower-case title never is (MCI B R3 m1)', { skip }, () => {
  const mk = (text) => withHearsay((j, f) => { f.text = text; });
  const fail = [
    'Samira says Okoro had the device at 9 p.m. He hid it.',
    'Samira says Okoro had a visit from the doctor. He hid it.',
    'Samira says Okoro had a visit from the Doctor. He hid it.',
    'Samira says Okoro was in Ward B. He hid it.',
    'Samira says Okoro had a phone, a laptop etc. He hid them.'
  ];
  const pass = [
    'Samira says Okoro had the device at 9 p.m. Okoro hid it.',
    'Samira says Dr. Okoro had a device.',
    'Samira says Okoro met Prof. Smith at St. John Ward.',
    'Samira says J. Smith and K. Okoro left.',
    "Samira says Okoro's device was there... He hid it.",
    'Samira says "Okoro hid it at 9 p.m. He left."'
  ];
  const r = lintAll([...fail, ...pass].map(mk));
  fail.forEach((t, i) => has(errs(r[i]), 'bare statement'));
  pass.forEach((t, i) => assert.deepEqual(errs(r[fail.length + i]), [], t));
});

test('known gap (MCI B R2 m4): a surname that is also a reporting verb passes as the source', { skip }, () => {
  const [r] = lintAll([withHearsay((j, f) => {
    j.social.people.find((p) => p.id === 'ded_b_haddad').name = 'Ada Mark';
    f.text = 'Mark added the totals.';
    f.label = 'Mark added the totals';
  })]);
  // Documents today's behaviour. If this starts failing because the lint got stricter, flip it to has(..., 'bare statement').
  assert.deepEqual(errs(r), []);
});

test('debriefText on a fact with no hearsay block warns (MCI B R3 m3)', { skip }, () => {
  const plain = (j) => {
    j.globalVariables.se_intel_b_plain = false;
    j.social.intelFacts.b_plain = { text: 'A plain note.', label: 'Plain note', debriefText: 'Ada told you wrong.' };
  };
  const mistyped = (j, f) => { delete f.hearsay; f.hearsy = {}; f.debriefText = 'Ada told you wrong.'; };
  const [a, b, ok] = lintAll([
    (() => { const j = load(); plain(j); return j; })(),
    withHearsay(mistyped),
    withHearsay((j, f) => { f.debriefText = 'Ada told you wrong.'; })
  ]);
  const warns = (list) => list.filter((s) => s.includes('DL47: ') && s.includes('debriefText'));
  assert.equal(warns(a).length, 1);
  assert.equal(warns(b).length, 1);
  assert.equal(warns(ok).length, 0);
});

test('the label is linted too, since it shows in the Noted toast', { skip }, () => {
  const [bad, good] = lintAll([
    withHearsay((j, f) => { f.label = 'Okoro: own name'; }),
    withHearsay((j, f) => { f.label = 'Samira says: Okoro had a device'; })
  ]);
  has(errs(bad), 'label');
  assert.deepEqual(errs(good), []);
});

test('an outer subject or source that differs from the hearsay block is an error', { skip }, () => {
  const [a, b] = lintAll([
    withHearsay((j, f) => { f.subject = 'ded_b_haddad'; }),
    withHearsay((j, f) => { f.source = SUSPECT; })
  ]);
  has(errs(a), 'differs from hearsay.suspect');
  has(errs(b), 'differs from hearsay.source');
});

test('an item settled before any cell is held warns; a text-board scenario warns that pencils never show', { skip }, () => {
  const [open, nocell, base] = lintAll([
    withHearsay(),
    withHearsay((j, f) => { j.social.deduction.suspects.push('ded_b_nocell'); f.hearsay.suspect = 'ded_b_nocell'; f.subject = 'ded_b_nocell'; }),
    load()
  ]);
  const w = (list) => list.filter((x) => x.includes('DL47: ') && x.includes('with no cell held'));
  assert.deepEqual(w(open), []);
  assert.equal(w(nocell).length, 1, nocell.join('\n'));
  assert.ok(open.some((x) => x.includes('boardView is not')), 'boardView warning');
  assert.deepEqual(base.filter((x) => x.includes('DL47')), []);
});

test('hearsay and deduction never share a fact', { skip }, () => {
  const [r] = lintAll([withHearsay((j, f) => { f.deduction = { suspect: SUSPECT, clue: 'personal_device', routes: [] }; })]);
  has(errs(r), 'also has a `deduction` block');
});

test('suspect, clue, slot, source and the se_intel_ global must be valid', { skip }, () => {
  const r = lintAll([
    withHearsay((j, f) => { f.hearsay.suspect = 'nobody'; }),
    withHearsay((j, f) => { f.hearsay.clue = 'no_such_clue'; }),
    withHearsay((j, f) => { f.hearsay.slot = 'grievance'; }),
    withHearsay((j, f) => { f.hearsay.slot = 'no_slot'; }),
    withHearsay((j, f) => { f.hearsay.source = 'nobody'; }),
    withHearsay((j) => { delete j.globalVariables.se_intel_b_hs_one; })
  ]);
  has(errs(r[0]), 'not in social.deduction.suspects');
  has(errs(r[1]), 'not in social.deduction.clues');
  has(errs(r[2]), "sits in slot 'device'");
  has(errs(r[3]), 'is not in social.deduction.slots');
  has(errs(r[4]), 'not a social.people id');
  has(errs(r[5]), 'se_intel_b_hs_one in globalVariables');
});
