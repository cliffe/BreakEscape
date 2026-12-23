// CA08 fix (After the click): a DELETED sign must not count as "spotted" in the debrief.
//   scoring.deleteCountsAsCaught:false leaves a deleted phish out of phishCaught (like ca11/ca15),
//   and this is proven safe: it changes only the "Signs spotted" count and wording, never the
//   percentage or the headline band.
// Run with: bin/test-js test/js/social-ca08-scoring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dom = new (await import('jsdom')).JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { scoreTriage, notCaughtText } = await imp('minigames/inbox-triage/triage-scoring.js');
const { buildTriageResult } = await imp('minigames/inbox-triage/triage-result.js');

const VARIANTS = [
    ['ca08_after_the_click', 'e8_used_account'],
    ['ca08_after_the_click_defend', 'e8_used_account_b'],
];
const load = (d) => JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8'));
const setOf = (sc, id) => sc.social.triageSets.find((s) => s.id === id);
const answers = (...pairs) => pairs.map(([id, verdict]) => ({ id, verdict }));

test('both ca08 variants carry scoring.deleteCountsAsCaught:false and keep the "Signs spotted" label', () => {
    for (const [d, id] of VARIANTS) {
        const set = setOf(load(d), id);
        assert.equal(set.scoring.deleteCountsAsCaught, false, d);
        assert.equal(set.labels.phishCaughtLabel, 'Signs spotted', `${d}: count label unchanged`);
    }
});

test('a deleted sign is not counted as spotted; Report and Verify still are', () => {
    for (const [d, id] of VARIANTS) {
        const set = setOf(load(d), id);
        const phish = set.messages.filter((m) => m.truth?.isPhish);
        assert.ok(phish.length >= 2, d);
        const allDeleted = scoreTriage({ messages: set.messages, answers: answers(...phish.map((m) => [m.id, 'delete'])), scoring: set.scoring });
        assert.equal(allDeleted.phishCaught, 0, `${d}: deleting every sign spots none`);
        const mixed = scoreTriage({ messages: set.messages, answers: answers([phish[0].id, 'delete'], ...phish.slice(1).map((m) => [m.id, 'report'])), scoring: set.scoring });
        assert.equal(mixed.phishCaught, phish.length - 1, `${d}: one deleted sign drops out of the count`);
        if (d === 'ca08_after_the_click') {
            // phish[0] is the push card e8_push_abroad: a denied push must read "denied", never "deleted".
            assert.equal(notCaughtText(buildTriageResult(mixed, answers([phish[0].id, 'delete'])), set.scoring, (i) => set.messages.find((m) => m.id === i).kind || 'email'), '1 denied without reporting');
        }
        const reported = scoreTriage({ messages: set.messages, answers: answers(...phish.map((m) => [m.id, 'report'])), scoring: set.scoring });
        assert.equal(reported.phishCaught, phish.length, `${d}: reporting spots all`);
        const verified = scoreTriage({ messages: set.messages, answers: answers([phish[0].id, 'verify']), scoring: set.scoring });
        assert.equal(verified.phishCaught, 1, `${d}: verify counts as spotted`);
    }
});

test('the flag changes only the count, never the percentage or headline band', () => {
    for (const [d, id] of VARIANTS) {
        const set = setOf(load(d), id);
        const withFlag = set.scoring;
        const without = { ...set.scoring }; delete without.deleteCountsAsCaught;
        const phish = set.messages.filter((m) => m.truth?.isPhish);
        const real = set.messages.filter((m) => !m.truth?.isPhish);
        const patterns = {
            allRight: [...phish.map((m) => [m.id, 'report']), ...real.map((m) => [m.id, 'trust'])],
            oneDeleted: [[phish[0].id, 'delete'], ...phish.slice(1).map((m) => [m.id, 'report']), ...real.map((m) => [m.id, 'trust'])],
            allDeleted: [...phish.map((m) => [m.id, 'delete']), ...real.map((m) => [m.id, 'trust'])],
        };
        for (const [name, pairs] of Object.entries(patterns)) {
            const a = scoreTriage({ messages: set.messages, answers: answers(...pairs), scoring: withFlag, bands: set.bands });
            const b = scoreTriage({ messages: set.messages, answers: answers(...pairs), scoring: without, bands: set.bands });
            assert.equal(a.percent, b.percent, `${d}/${name}: percent unchanged by the flag`);
            assert.equal(a.headline, b.headline, `${d}/${name}: headline band unchanged by the flag`);
        }
    }
});

test('the validator and schema accept deleteCountsAsCaught', () => {
    const rb = readFileSync(join(root, 'scripts/validate_social/triage.rb'), 'utf8');
    assert.match(rb, /deleteCountsAsCaught/);
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    assert.ok(JSON.stringify(schema).includes('"deleteCountsAsCaught"'));
});
