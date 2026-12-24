// CA0 R2 09-1: scoring.tellsCreditedByVerdict (opt-in). A correct Deny and report on a push scores
// as correct whether or not the tell box is ticked ("Confirm twice" loses nothing), so the debrief
// cannot say "caught 0 of 1" beside "Risks spotted 2 of 2".
// Run with: bin/test-js test/js/social-ca09-push-credit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { scoreTriage, weakestFactor } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-scoring.js')).href);

const load = (d) => JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8'));
const setOf = (d) => load(d).social.triageSets.find((s) => s.id === 'e9_lock_it_down');
const run = (set, answers, scoring = set.scoring) =>
    scoreTriage({ messages: set.messages, answers, profile: set.scoringProfile, scoring });
const base = [{ id: 'e9_push_own', verdict: 'trust' }];

for (const d of ['ca09_passwords', 'ca09_passwords_defend']) {
    test(`${d}: Deny and report with no ticks scores full and counts as caught`, () => {
        const set = setOf(d);
        const r = run(set, [...base, { id: 'e9_push_unstarted', verdict: 'report', flags: [] }]);
        const pm = r.perMessage.find((m) => m.id === 'e9_push_unstarted');
        assert.equal(pm.score, 100);
        assert.equal(pm.missed.length, 0);
        assert.equal(r.perFactor.unrequested_mfa_push.caught, 1);
        assert.equal(r.perFactor.unrequested_mfa_push.missed, 0);
        assert.equal(weakestFactor(r.perFactor), null);
    });

    test(`${d}: the same card with the tick scores the same (Confirm twice loses nothing)`, () => {
        const set = setOf(d);
        const none = run(set, [...base, { id: 'e9_push_unstarted', verdict: 'report', flags: [] }]);
        const ticked = run(set, [...base, { id: 'e9_push_unstarted', verdict: 'report', flags: ['unrequested_mfa_push'] }]);
        assert.equal(none.perMessage[1].score, ticked.perMessage[1].score);
    });

    test(`${d}: approving the prompt still earns nothing for the tell`, () => {
        const set = setOf(d);
        const r = run(set, [...base, { id: 'e9_push_unstarted', verdict: 'trust', flags: [] }]);
        const pm = r.perMessage.find((m) => m.id === 'e9_push_unstarted');
        assert.ok(pm.score < 60);
        assert.equal(pm.tellsCredited, false);
    });

    test(`${d}: the email phish still needs its ticks`, () => {
        const set = setOf(d);
        const r = run(set, [...base, { id: 'e9_fake_it_number', verdict: 'report', flags: [] }]);
        assert.equal(r.perMessage.find((m) => m.id === 'e9_fake_it_number').score, 60);
    });
}

test('without the option the unticked report still scores 60 (default unchanged)', () => {
    const set = setOf('ca09_passwords');
    const r = run(set, [{ id: 'e9_push_unstarted', verdict: 'report', flags: [] }], { ...set.scoring, tellsCreditedByVerdict: undefined });
    assert.equal(r.perMessage.find((m) => m.id === 'e9_push_unstarted').score, 60);
});

test('no stale narrated-audit lines in the ca09 debrief', () => {
    for (const d of ['ca09_passwords', 'ca09_passwords_defend']) {
        const t = readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8');
        assert.ok(!/audit could not|audit cannot|when the audit came/.test(t), d);
    }
});

test('annual: on the sign-in prompt plain Deny is 60 and Deny and report 100, with or without the tell ticked (needs the choiceBands engine)', () => {
    const sc = load('ca_annual_2027_defend');
    const set = sc.social.triageSets.find((s) => s.messages.some((m) => m.id === 'e3_push_early'));
    for (const verdict of ['delete', 'report']) {
        for (const flags of [[], ['unrequested_mfa_push']]) {
            const r = run(set, [{ id: 'e3_push_early', verdict, flags }]);
            assert.equal(r.perMessage.find((m) => m.id === 'e3_push_early').score, verdict === 'delete' ? 60 : 100, `${verdict} ${flags.length}`);
        }
    }
    assert.equal(run(set, [{ id: 'e3_push_early', verdict: 'trust', flags: [] }]).perMessage.find((m) => m.id === 'e3_push_early').score, 0);
    const text = JSON.stringify(set.messages.find((m) => m.id === 'e3_push_early'));
    assert.ok(!/asleep|service desk access/.test(text));
});
