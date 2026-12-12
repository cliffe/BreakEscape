// eh_lodge t_lodge_stage_circle: the "Nobody named her/him upstairs" hints read the same with the verdict key
// missing (the server writes it only once judged) as with '' (the client's declared default).
// Run with: bin/test-js test/js/lodge-circle-hints.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const trig = sc.triggers.find((t) => t.id === 't_lodge_stage_circle');
const hints = trig.actions.filter((a) => a.type === 'hint' && /steps out of the circle/.test(a.message));

test('no condition compares a deduction_* global to the empty string', () => {
    const bad = JSON.stringify(sc).match(/globalVars\.deduction_\w+ *[!=]==? *(?:''|\\"\\")/g);
    assert.equal(bad, null);
});

test('each missed-guilty suspect gets exactly one circle hint, the same with the verdict key missing or ""', () => {
    assert.ok(hints.length >= 10);
    const pron = { quayle: 'her', menon: 'him', oduya: 'her', wrona: 'him', hargreaves: 'her' };
    for (const who of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const mine = hints.filter((h) => h.condition.includes(`deduction_outcome_ded_l_${who} `));
        assert.equal(mine.length, 2, who);
        const cases = [
            [{ [`deduction_verdict_ded_l_${who}`]: 'clear' }, new RegExp(`You spoke for ${pron[who]} upstairs\\.`)],
            [{}, new RegExp(`Nobody named ${pron[who]} upstairs\\.`)],
            [{ [`deduction_verdict_ded_l_${who}`]: '' }, new RegExp(`Nobody named ${pron[who]} upstairs\\.`)]
        ];
        for (const [v, want] of cases) {
            const g = { [`deduction_outcome_ded_l_${who}`]: 'missed_guilty', ...v };
            const fired = mine.filter((h) => evaluateActionCondition(h.condition, g));
            assert.equal(fired.length, 1, `${who} ${JSON.stringify(v)}`);
            assert.match(fired[0].message, want);
        }
        const none = mine.filter((h) => evaluateActionCondition(h.condition, { [`deduction_outcome_ded_l_${who}`]: 'right_guilty' }));
        assert.equal(none.length, 0);
    }
});
