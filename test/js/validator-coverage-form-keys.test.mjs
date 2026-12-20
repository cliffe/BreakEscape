// R3-E2 (R3-6.3(c), R3-6.4): the coverage form's five new opt-in keys (sectionDefaults, refLabel,
// managerLabel, submitLabel, submittedLabel) are declared in scripts/minigame-data-schemas.json, so
// validate_scenario.rb's undeclared-field check (check_unknown_fields) accepts them and still
// rejects a typo. Inline fixture, no live scenario.
// Run with: bin/test-js test/js/validator-coverage-form-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

const NEW_KEYS = ['sectionDefaults', 'refLabel', 'managerLabel', 'submitLabel', 'submittedLabel'];
const form = (id, extra) => ({
  type: 'coverage_decision_form', id, name: id, takeable: true,
  minigameData: { sections: [{ id: 's', title: 't', description: 'd', options: [] }], completionActions: [], ...extra }
});
const scenario = {
  rooms: { hall: { type: 'room_office', connections: {}, objects: [
    form('f_none', {}),
    form('f_new', {
      sectionDefaults: { s: { fromGlobal: 'g', value: 'referred' } },
      refLabel: 'Ref', managerLabel: 'Lead', submitLabel: 'Send', submittedLabel: 'Recorded'
    }),
    form('f_typo', { submitLable: 'Send' })
  ] } }
};

test('the five new keys are in the schema\'s optional list', () => {
  const schemas = JSON.parse(readFileSync(join(root, 'scripts/minigame-data-schemas.json'), 'utf8'));
  const optional = schemas.coverage_decision_form.optional;
  for (const k of NEW_KEYS) assert.ok(optional.includes(k), `${k} is declared`);
  assert.equal(new Set(optional).size, optional.length, 'no key listed twice');
});

test('the validator accepts the new keys and still rejects a typo', { skip }, () => {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    puts JSON.generate(check_unknown_fields(JSON.parse(STDIN.read)))`;
  const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  const issues = JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('minigameData'));
  const of = (id) => issues.filter((s) => s.includes(`(${id})`));
  assert.deepEqual(of('f_none'), [], issues.join('\n'));
  assert.deepEqual(of('f_new'), [], issues.join('\n'));
  assert.equal(of('f_typo').length, 1, issues.join('\n'));
  assert.match(of('f_typo')[0], /undeclared field 'submitLable'/);
});
