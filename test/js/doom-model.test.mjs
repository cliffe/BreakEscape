// Doom bar model (DB-B): every case of test/fixtures/doom/vectors.json, plus readout and aria text.
// The Ruby twin (test/lib/break_escape/doom_model_test.rb) runs the same file.
// Run with: bin/test-js test/js/doom-model.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { freshState, levelOf, driftOf, applySource, tick, readout, ariaValueText, riteView, RITE_ACTION, RITE_THRESHOLD } from '../../public/break_escape/js/systems/doom-model.js';

const here = dirname(fileURLToPath(import.meta.url));
const FILE = JSON.parse(readFileSync(join(here, '../fixtures/doom/vectors.json'), 'utf8'));

function actual(config, state, key, res) {
    switch (key) {
        case 'applied': return res.applied;
        case 'reason': return res.reason;
        case 'level': return levelOf(config, state);
        case 'newlyCrossed': return res.newlyCrossed;
        case 'crossed': return state.crossed;
        case 'added': return state.added;
        case 'appliedCounts': return state.applied;
        case 'recent': return state.recent;
        case 'activeMs': return state.activeMs;
        case 'lastTickAt': return state.lastTickAt;
        case 'driftFromMs': return state.driftFromMs;
        case 'drift': return driftOf(config, state);
        default: throw new Error(`unknown expect key ${key}`);
    }
}

for (const c of FILE.cases) {
    test(`vector ${c.id}`, () => {
        const state = freshState();
        Object.assign(state, c.init || {});
        const globals = { ...(c.globals || {}) };
        const check = (expect, res, where) => {
            for (const [k, v] of Object.entries(expect || {})) {
                assert.deepEqual(actual(c.config, state, k, res), v, `${c.id} ${where} ${k}`);
            }
        };
        check(c.initExpect, {}, 'init');
        c.steps.forEach((s, i) => {
            let res = {};
            if (s.do === 'add') res = applySource(c.config, state, s.source, s.n);
            else if (s.do === 'tick') res = tick(c.config, state, s.now, { elapsedMs: s.elapsedMs, globals });
            else if (s.do === 'global') globals[s.key] = s.value;
            else throw new Error(`unknown step ${s.do}`);
            check(s.expect, res, `step ${i}`);
        });
    });
}

test('the vector file is the frozen size (25 cases, 234 checks)', () => {
    assert.equal(FILE.cases.length, 25);
    const checks = FILE.cases.reduce((n, c) => n + c.steps.reduce((m, s) => m + Object.keys(s.expect || {}).length, 0)
        + Object.keys(c.initExpect || {}).length, 0);
    assert.equal(checks, 234);
});

test('readout formats', () => {
    assert.equal(readout({ format: 'percent' }, 50, 200), '25%');
    assert.equal(readout(undefined, 1, 3), '33%');
    assert.equal(readout({ format: 'value' }, 7, 10), '7');
    assert.equal(readout({ format: 'unit', scale: 0.5, unit: 'ft', decimals: 1 }, 5, 10), '2.5 ft');
    assert.equal(readout({ format: 'unit', unit: 'ft' }, 2, 10), '2 ft');
    assert.equal(readout({ format: 'unit', scale: 0.5, unit: 'ft' }, 5, 10), '3 ft'); // 2.5, half up
    assert.equal(readout({ format: 'unit', scale: 0.125, decimals: 2 }, 1, 10), '0.13');
    // one short of the end never reads as the end; the end itself does
    assert.equal(readout({ format: 'unit', scale: 0.05, unit: 'ft', decimals: 1 }, 99, 100), '4.9 ft');
    assert.equal(readout({ format: 'unit', scale: 0.05, unit: 'ft', decimals: 1 }, 100, 100), '5.0 ft');
    const bands = [{ from: 0, label: 'Calm' }, { from: 40, label: 'Rising' }];
    assert.equal(readout({ format: 'band', bands }, 39, 100), 'Calm');
    assert.equal(readout({ format: 'band', bands }, 40, 100), 'Rising');
});

test('aria value text names the next mark, and stops at the last', () => {
    const view = { label: 'Tide', max: 10, display: { format: 'unit', unit: 'ft' },
        thresholds: [{ id: 'a', at: 3, label: 'the circle stirs' }, { id: 'b', at: 8, label: 'the rite' }] };
    assert.equal(ariaValueText(view, 2), 'Tide: 2 ft. Next: the circle stirs at 3 ft.');
    assert.equal(ariaValueText(view, 3), 'Tide: 3 ft. Next: the rite at 8 ft.');
    assert.equal(ariaValueText(view, 9), 'Tide: 9 ft');
    assert.equal(ariaValueText(view, 2, { cardNext: 'Then {threshold} ({at})' }), 'Tide: 2 ft. Then the circle stirs (3 ft).');
});

test('aria value text does not name a mark that hideLabelsUntilNear hides', () => {
    const view = { label: 'Tide', max: 100, hideLabelsUntilNear: true, display: { format: 'value' },
        thresholds: [{ id: 'a', at: 50, label: 'the circle stirs' }] };
    assert.equal(ariaValueText(view, 10), 'Tide: 10. Next: ? at 50.');
    assert.equal(ariaValueText(view, 35), 'Tide: 35. Next: the circle stirs at 50.'); // within 15 % of max
    assert.equal(ariaValueText({ ...view, hideLabelsUntilNear: false }, 10), 'Tide: 10. Next: the circle stirs at 50.');
});

test('H-m2: a resume tick counts a gap of 0 even inside the grace; a plain one counts it', () => {
    const config = { start: 0, max: 100, drift: { perMinute: 1, from: null }, thresholds: [] };
    const a = freshState();
    tick(config, a, 1000, {});
    tick(config, a, 61000, {});
    assert.equal(a.activeMs, 60000);
    const b = freshState();
    tick(config, b, 1000, {});
    tick(config, b, 61000, { resume: true });
    assert.equal(b.activeMs, 0);
    assert.equal(b.lastTickAt, 61000);
});

test('the schema example for doomDisplay.unit has no leading space (the readout adds one)', () => {
    const text = readFileSync(new URL('../../scripts/scenario-schema.json', import.meta.url), 'utf8');
    assert.ok(text.includes('unit format: text after the number, e.g. \\"ft\\"'));
    assert.ok(!text.includes('e.g. \\" ft\\"'));
});

// Personal quests S6c: the model names the rite action and builds the rite screen's causes.
test('the model names the rite action and threshold', () => {
    assert.equal(RITE_ACTION, 'open_rite');
    assert.equal(RITE_THRESHOLD, 'rite');
});

test('riteView lists only the sources applied, with their amount and reason, and the drift apart', () => {
    const config = { start: 20, max: 100, drift: null, thresholds: [['rite', 100]], serverOnly: [],
        sources: { a: { amount: 5, reason: 'You rang the bell', repeat: 2 }, b: [8, 1, 'A friend was wronged'], c: { amount: 9, reason: 'Never happened' } } };
    const state = freshState();
    applySource(config, state, 'b');
    applySource(config, state, 'a');
    applySource(config, state, 'a');
    const view = riteView(config, state);
    assert.deepEqual(view.causes, [
        { amount: 8, reason: 'A friend was wronged', count: 1 },
        { amount: 10, reason: 'You rang the bell', count: 2 },
    ]);
    assert.equal(view.level, 38);
    assert.equal(view.max, 100);
    assert.equal(view.drift, 0);
    assert.ok(!JSON.stringify(view).includes('Never happened'));
    assert.equal(view.start, 20); // its own figure, so the screen's lines add up to the level
    assert.ok(!('start' in riteView({ ...config, start: 0 }, freshState())));
});
