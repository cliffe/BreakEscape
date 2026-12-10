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

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = 'test/js/fixtures/social_deduction';
const load = () => JSON.parse(readFileSync(join(root, FIX, 'good', 'scenario.json'), 'utf8'));
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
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
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env, input: JSON.stringify(input), maxBuffer: 64 << 20 });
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
  assert.deepEqual(ok, base);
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
