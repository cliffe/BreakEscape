// Play companion slice 1: companion/redact.js keeps parity with the playtest harness's
// typed-redact.js (same fixtures as playtest-typed-redact.test.mjs), with `[masked]` in place
// of the length marker, plus the digit-run rule.
// Run with: node test/js/companion-redact.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as esm from '../../public/break_escape/js/companion/redact.js';

const require = createRequire(import.meta.url);
const cjs = require('../../.claude/skills/playtest-scenario/scripts/typed-redact.js');

// The harness says how long a value was; the companion never does
const norm = (v) => JSON.parse(JSON.stringify(v ?? null).replace(/\[redacted \d+ chars\]/g, '[masked]'));

const echo = (typed) => ({ ok: true, typed, submit: true, submittedVia: 'enter' });

const TYPED_CASES = [
    [echo('hunter2-made-up'), { state: { id: 'flag-station', text: 'Submit a flag' }, text: 'hunter2-made-up' }],
    [echo('flag{made_up}'), { state: { id: 'password', text: 'Enter password' }, text: 'flag{made_up}' }],
    [echo('Hospital1987'), { state: { id: 'password', text: 'Enter password' }, text: 'Hospital1987' }],
    [echo('flag{made_up}'), { state: { id: 'flag-station' }, text: 'flag{made_up}', show: true }],
    [{ ok: false, reason: 'no-field-at-index-0' }, { state: { id: 'flag-station' }, text: 'x' }],
    [{ ok: true, typed: 'admin' }, { state: { id: 'inbox', title: 'Flag suspicious lines' }, text: 'admin' }]
];

test('redactTyped: same decision as typed-redact.js on every fixture', () => {
    for (const [result, opts] of TYPED_CASES) {
        assert.deepEqual(norm(esm.redactTyped(result, opts)), norm(cjs.redactTyped(result, opts)), JSON.stringify(opts));
    }
});

const STATES = [
    { id: 'flag-station', title: 'Flag Terminal', text: 'History: flag{made_up_1}', submittedFlags: ['flag{made_up_1}'],
      fields: [{ index: 0, value: 'typed-but-unsent' }, { index: 1, value: '' }] },
    { id: 'password', text: 'Enter password', fields: [{ value: 'Hospital1987' }] },
    { id: 'inbox', title: 'Flag suspicious lines', text: 'Flag the bad ones', fields: [{ value: 'admin_office' }] },
    { id: 'inbox', fields: [{ value: 'flag{made_up_x}' }, { value: 'admin_office' }] },
    { id: 'x', stationId: 's1' },
    { type: 'FlagStationMinigame' },
    { id: 'flag-station', submittedFlags: [{ flag: 'flag{made_up_z}', status: 'accepted' }] }
];

test('stateSecrets, isFlagStation, isFlagTyped, looksLikeFlagTarget: parity', () => {
    for (const s of STATES) {
        assert.deepEqual(esm.stateSecrets(s), cjs.stateSecrets(s));
        assert.equal(esm.isFlagStation(s), cjs.isFlagStation(s));
        assert.equal(esm.looksLikeFlagTarget(s), cjs.looksLikeFlagTarget(s));
        for (const t of ['abcdef', 'flag{x}', 'Hospital1987', 'admin', '']) assert.equal(esm.isFlagTyped(s, t), cjs.isFlagTyped(s, t));
    }
});

test('scrub: parity on the harness fixtures, markers normalised', () => {
    const entry = { kind: 'action', action: 'minigame.type', detail: { text: 'made-up-secret-9' }, result: { typed: 'made-up-secret-9', ok: true } };
    const cases = [
        [{ log: [entry] }, new Set(['made-up-secret-9']), false],
        [STATES[0], new Set(cjs.stateSecrets(STATES[0])), false],
        [{ in: 'type flag{made_up_y} now', nested: ['a flag{b}'] }, new Set(), true],
        [{ a: 'b' }, new Set(), false],
        [{ a: 'abc and abcd' }, new Set(['abc', 'abcd']), false]
    ];
    for (const [node, secrets, shape] of cases) {
        assert.deepEqual(norm(esm.scrub(node, secrets, shape)), norm(cjs.scrub(node, secrets, shape)));
    }
    assert.equal(entry.detail.text, 'made-up-secret-9', 'the input is not mutated');
});

test('the marker never gives a length', () => {
    const out = JSON.stringify(esm.scrub({ a: 'x made-up-secret-9 y flag{abc}' }, new Set(['made-up-secret-9']), true));
    assert.equal(out, JSON.stringify({ a: 'x [masked] y [masked]' }));
    assert.equal(esm.redactTyped(echo('flag{q}'), { state: {}, text: 'flag{q}' }).typed, '[masked]');
});

test('digit runs of 4 or more become [code]; 3 digits stay', () => {
    assert.equal(esm.maskText('PIN 4821, room 101, call 07700900123'), 'PIN [code], room 101, call [code]');
    assert.equal(esm.scrub({ t: ['door 1234'] }, null, false, { codes: true }).t[0], 'door [code]');
    // Off by default: the harness rules alone leave digits
    assert.equal(esm.scrubString('door 1234', null), 'door 1234');
});

test('maskFlags keeps digits (dialogue may say years and times)', () => {
    assert.equal(esm.maskFlags('In 1987 at 1430 she typed flag{x_y}'), 'In 1987 at 1430 she typed [masked]');
});
