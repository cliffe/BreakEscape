// DL49, the casebook lint (mistakes-cost plan slice I): a lead's `leadFor` names a cell, and the lead is neither a cell nor
// hearsay; `deduction.witnesses` names social.people ids that are not suspects.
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
    const tmp = mkdtempSync(join(tmpdir(), 'ded-casebook-'));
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

const errs = (issues) => issues.filter((s) => s.startsWith('❌') && s.includes('DL49: '));
const has = (list, sub) => assert.ok(list.some((s) => s.includes(sub)), `'${sub}' missing in:\n${list.join('\n')}`);
const CELL = 'b_okoro_access';
const withLead = (f = () => {}) => {
  const j = load();
  j.globalVariables.se_intel_b_lead_one = false;
  j.social.intelFacts.b_lead_one = { text: 'Ngozi keeps a spare badge in her desk.', label: 'Okoro: her desk', subject: 'ded_b_okoro', source: 'ask_about', leadFor: CELL };
  f(j, j.social.intelFacts.b_lead_one);
  return j;
};
const withWitness = (ids) => { const j = load(); j.social.deduction.witnesses = ids; return j; };

test('a well-formed lead and a witness who is a person and not a suspect raise no DL49; the clean fixture has none', { skip }, () => {
  const r = lintAll([load(), withLead(), withWitness(['ded_b_security_manager'])]);
  for (const x of r) assert.deepEqual(errs(x), []);
});

test('DL49: leadFor must name a deduction cell', { skip }, () => {
  const r = lintAll([
    withLead((j, f) => { f.leadFor = 'no_such_cell'; }),
    withLead((j, f) => { f.leadFor = 'b_lead_one'; }) // a lead is not a cell
  ]);
  has(errs(r[0]), "lead 'b_lead_one' has `leadFor` 'no_such_cell', which is not a deduction cell");
  has(errs(r[1]), "which is not a deduction cell");
});

test('DL49: a lead that is itself a cell, or hearsay, may not carry leadFor', { skip }, () => {
  const r = lintAll([
    withLead((j, f) => { f.deduction = JSON.parse(JSON.stringify(j.social.intelFacts[CELL].deduction)); }),
    withLead((j, f) => { f.hearsay = { suspect: 'ded_b_okoro', clue: 'personal_device', slot: 'device', source: 'ded_b_haddad' }; }),
    // the other cell itself carrying leadFor
    (() => { const j = load(); j.social.intelFacts[CELL].leadFor = 'b_lindqvist_access'; return j; })()
  ]);
  has(errs(r[0]), "is itself a cell or hearsay");
  has(errs(r[1]), "is itself a cell or hearsay");
  has(errs(r[2]), "lead 'b_okoro_access' has `leadFor`");
});

test('DL49: witnesses must be social.people ids and not suspects', { skip }, () => {
  const r = lintAll([withWitness(['nobody_here']), withWitness(['ded_b_okoro']), withWitness(['ded_b_security_manager', 'nobody_here'])]);
  has(errs(r[0]), "deduction.witnesses 'nobody_here' is not a social.people id");
  has(errs(r[1]), "deduction.witnesses 'ded_b_okoro' is a suspect");
  assert.equal(errs(r[2]).length, 1, 'only the unknown id is reported');
});
