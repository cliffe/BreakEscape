// Server trust S10 R2 n1: the reader half of requiresSample. A requiresSample lock's reader says
// "Print accepted." and raises no success toast (the unlock system speaks once the server agrees);
// requiresSample() reads scenarioData and doorProperties (and the room, for a door).
// Run with: bin/test-js test/js/fingerprint-reader-require-sample.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const abs = (rel) => pathToFileURL(join(js, rel)).href;

// The scene base and the drawing helpers are stubs; the helpers and biometric-lock are the real files.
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
const { FingerprintReaderMinigame } = await import(dataUrl(src));

const LIFT = { id: 's1', owner: 'Ann', ownerName: 'Ann', quality: 0.9, identified: true };

function reader(lockable, scenarioRooms = {}) {
    window.gameScenario = { rooms: scenarioRooms };
    const alerts = [];
    window.gameAlert = (...a) => alerts.push(a);
    const r = Object.create(FingerprintReaderMinigame.prototype);
    Object.assign(r, { lockable, lockType: lockable.doorProperties ? 'door' : 'object', requires: 'Ann', threshold: 0.4,
        samples: [LIFT], messages: [], timers: [], _timers: [], cards: [] });
    r.setResult = (message, result) => r.messages.push([message, result]);
    r.setLed = () => {};
    r.markSuccessPending = () => {};
    r.after = () => {};
    r.complete = () => {};
    return { r, alerts };
}

test('requiresSample() reads scenarioData, doorProperties and the room', () => {
    assert.equal(reader({ scenarioData: { requiresSample: true } }).r.requiresSample(), true);
    assert.equal(reader({ scenarioData: {} }).r.requiresSample(), false);
    assert.equal(reader({ doorProperties: { requiresSample: true } }).r.requiresSample(), true);
    assert.equal(reader({ doorProperties: { connectedRoom: 'vault' } }, { vault: { requiresSample: true } }).r.requiresSample(), true);
    assert.equal(reader({ doorProperties: { connectedRoom: 'vault' } }, { vault: {} }).r.requiresSample(), false);
});

test('a requiresSample lock says "Print accepted." and raises no success toast', () => {
    const { r, alerts } = reader({ scenarioData: { requiresSample: true } });
    r.finishScan(LIFT);
    assert.equal(r.messages[0][0], 'Print accepted.');
    assert.deepEqual(alerts, []);
});

test('an ordinary biometric lock still gives the full accept message and the success toast', () => {
    const { r, alerts } = reader({ scenarioData: {} });
    r.finishScan(LIFT);
    assert.notEqual(r.messages[0][0], 'Print accepted.');
    assert.ok(alerts.some(a => a[1] === 'success'), JSON.stringify(alerts));
});
