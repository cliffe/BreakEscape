// CA R1205 (ca16 persona): a wrong flag tick costs points when scoring.falseClaimsCost is true, and is free
// when it is off or absent (every other awareness set). Run with: bin/test-js test/js/social-ca16-false-claims-cost.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { scoreTriage, flagPoints } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-scoring.js')).href);

const load = (d) => JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8'));
const setOf = (sc) => sc.social.triageSets.find((s) => s.id === 'e16_leaver_week_inbox');

test('flagPoints: awareness ignores false claims by default and nets them when the option is on', () => {
    const c = { caught: 1, falseClaims: 1, authored: 1 };
    assert.equal(flagPoints('awareness', true, c), 40);
    assert.equal(flagPoints('awareness', true, c, { falseClaimsCost: false }), 40);
    assert.equal(flagPoints('awareness', true, c, { falseClaimsCost: true }), 0);
    assert.equal(flagPoints('awareness', false, { caught: 0, falseClaims: 1, authored: 0 }), 40);
    assert.equal(flagPoints('awareness', false, { caught: 0, falseClaims: 1, authored: 0 }, { falseClaimsCost: true }), 20);
    assert.equal(flagPoints('awareness', false, { caught: 0, falseClaims: 2, authored: 0 }, { falseClaimsCost: true }), 0);
    assert.equal(flagPoints('awareness', false, { caught: 0, falseClaims: 0, authored: 0 }, { falseClaimsCost: true }), 40);
    // analyst is unchanged either way
    assert.equal(flagPoints('analyst', true, c), 0);
    assert.equal(flagPoints('analyst', true, c, { falseClaimsCost: true }), 0);
});

for (const d of ['ca16_insider_risk', 'ca16_insider_risk_defend']) {
    test(`${d}: the sort opts in, and a wrong tick on the offer and on Hana now lowers the score`, () => {
        const set = setOf(load(d));
        assert.equal(set.scoring.falseClaimsCost, true);
        const offer = set.messages.find((m) => m.id === 'e16_offer');
        const hana = set.messages.find((m) => m.id === 'e16_genuine_lockout');
        const base = [{ id: offer.id, verdict: 'report', flags: ['insider_offer'] }, { id: hana.id, verdict: 'verify', flags: [] }];
        const wrong = [{ id: offer.id, verdict: 'report', flags: ['insider_offer', 'secrecy_or_bypass'] }, { id: hana.id, verdict: 'verify', flags: ['secrecy_or_bypass'] }];
        const run = (answers, scoring) => scoreTriage({ messages: [offer, hana], answers, scoring });
        const sc = set.scoring;
        const off = { ...sc, falseClaimsCost: false };
        const total = (r) => r.score ?? r.total ?? r.percent;
        const clean = run(base, sc);
        const dirty = run(wrong, sc);
        assert.ok(total(dirty) < total(clean), 'a wrong tick scores lower with the option on');
        assert.equal(total(run(wrong, off)), total(run(base, off)), 'with the option off a wrong tick is free');
    });
}
