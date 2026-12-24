// A biometric lockable may override the "no prints lifted" refusal with readerRefusalText (scenario
// data); with no field the generic NO_SAMPLES_MESSAGE stays. Plain text through gameAlert either way.
// Run with: bin/test-js test/js/fingerprint-reader-refusal-text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const abs = (rel) => pathToFileURL(join(js, rel)).href;

const stubs = {
    '../framework/base-minigame.js': dataUrl('export class MinigameScene { complete() {} }'),
    '../../systems/biometric-lock.js': abs('systems/biometric-lock.js'),
    '../../systems/biometric-samples.js': dataUrl('export const normaliseSample = (s) => s;'),
    '../dusting/fingerprint-generator.js': dataUrl('export const generatePrint = () => ({}); export const drawPrint = () => {}; export const patternForOwner = () => "loop";'),
    './fingerprint-reader-helpers.js': abs('minigames/biometrics/fingerprint-reader-helpers.js'),
    './fingerprint-art.js': dataUrl('export const applyArtSlot = () => {};'),
    '../../utils/display-dashes.js': dataUrl('export const displayDashes = (s) => s;'),
    '../../utils/locked-hint.js': abs('utils/locked-hint.js'),
    '../../utils/scroll-cue.js': abs('utils/scroll-cue.js')
};
let src = readFileSync(join(js, 'minigames/biometrics/fingerprint-reader-minigame.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) {
    assert.ok(src.includes(`'${spec}'`), `reader imports ${spec}`);
    src = src.split(`'${spec}'`).join(`'${url}'`);
}
globalThis.window = {};
const { startFingerprintReader } = await import(dataUrl(src));
const { NO_SAMPLES_MESSAGE } = await import(abs('minigames/biometrics/fingerprint-reader-helpers.js'));

function tryWithNoPrints(scenarioData) {
    const alerts = [];
    const events = [];
    const refusals = [];
    window.getBiometricSamples = () => [];
    window.gameAlert = (...a) => alerts.push(a);
    window.eventDispatcher = { emit: (name, data) => events.push([name, data]) };
    const out = startFingerprintReader({ scenarioData }, 'object', { requires: 'Ann' }, null, (r) => refusals.push(r));
    return { out, alerts, events, refusals };
}

test('readerRefusalText replaces the no-prints toast text', () => {
    const { out, alerts, events, refusals } = tryWithNoPrints({ id: 'case', readerRefusalText: 'The reader stays red.' });
    assert.equal(out, null);
    assert.deepEqual(alerts, [['The reader stays red.', 'error', 'Fingerprint Reader', 5000]]);
    assert.deepEqual(refusals, ['biometric_missing']);
    assert.equal(events[0][0], 'biometric_scan');
    assert.equal(events[0][1].targetId, 'case');
    assert.equal(events[0][1].result, 'no_samples');
});

test('without readerRefusalText the generic text is unchanged', () => {
    const { alerts } = tryWithNoPrints({ id: 'case' });
    assert.deepEqual(alerts, [[NO_SAMPLES_MESSAGE, 'error', 'Fingerprint Reader', 5000]]);
});

test('a blank or non-string readerRefusalText falls back to the generic text', () => {
    for (const bad of ['', '   ', 7, null]) {
        assert.equal(tryWithNoPrints({ id: 'case', readerRefusalText: bad }).alerts[0][0], NO_SAMPLES_MESSAGE);
    }
});
