// eh_lodge handler look text (C8). The old call-beat walker (a named beat after every #verdict, the five reports and the two
// sigil calls) retired in PQ 7e: no lodge ink emits #verdict now. Its replacement is the route set in
// scripts/ink_runtime_check/eh_lodge_routes (hand-in confirm once, Report in all three ways, seal and bell, accuse
// beaten / wronged / lost), run with maxRun 9.
// Run with: bin/test-js test/js/lodge-call-beat.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';

test('no lodge ink emits a #verdict tag (the old call beats are retired)', () => {
    const dir = new URL('../../scenarios/eh_lodge/ink/', import.meta.url);
    for (const n of ['handler', 'quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const j = readFileSync(new URL(`ded_l_${n}.json`, dir), 'utf8');
        assert.equal(/"#":"verdict:/.test(j) || /verdict:(trust|accuse)/.test(j), false, n);
    }
});

test('C8: the look text (sent after a wrong name or a vouch) names no member and is a plain text, no knot', () => {
    const sc = JSON.parse(execFileSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(new URL('../../scenarios/eh_lodge/scenario.json.erb', import.meta.url), 'utf8'), encoding: 'utf8', env: plainRubyEnv() }));
    const h = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const m = h.eventMappings.find((x) => x.eventPattern === 'global_variable_changed:lodge_hint_offered').sendTimedMessage;
    assert.ok(!m.targetKnot);
    assert.ok(!/Quayle|Menon|Oduya|Wrona|Hargreaves/.test(m.message), m.message);
});
