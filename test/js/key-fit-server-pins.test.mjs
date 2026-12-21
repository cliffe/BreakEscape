// A key only turns in a lock it opens: the server gives a cutless key the pins of the lock it
// opens (keyPins) and marks a key that opens nothing `noFit`. The key minigame's key-list
// helper (lifted from minigame-starters.js) turns those into cuts, and the real
// KeyOperations.checkKeyCorrectness compares them with the lock's cuts.
// Run with: node test/js/key-fit-server-pins.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'error', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'key-fit-server-pins-'));
writeFileSync(join(dir, 'key-cut-calculator.mjs'), read('utils/key-cut-calculator.js'));
writeFileSync(join(dir, 'key-operations.mjs'), read('minigames/lockpicking/key-operations.js'));
const { default: KeyCutCalculator } = await import(pathToFileURL(join(dir, 'key-cut-calculator.mjs')).href);
const { KeyOperations } = await import(pathToFileURL(join(dir, 'key-operations.mjs')).href);

const starters = read('systems/minigame-starters.js');
const from = starters.indexOf('function keyCutsForMinigame');
assert.ok(from > 0, 'helper found');
const helperSrc = starters.slice(from, starters.indexOf('\nexport {', from));
globalThis.window = {};
const derived = [9, 9, 9, 9];
const keyCuts = new Function('window', 'KeyCutCalculator', 'generateKeyCutsForLock', `${helperSrc}\nreturn keyCutsForMinigame;`)(
    globalThis.window, KeyCutCalculator, () => derived);

const LOCK_PINS = [40, 60, 30, 50];
const OTHER_PINS = [60, 20, 50, 30];
const lockCuts = KeyCutCalculator.calculateCutDepthsRounded(LOCK_PINS);

// the entry the real builders make: pinCount 0 for noFit
const entry = (data) => {
    const key = { scenarioData: data };
    const cuts = keyCuts(key, { id: 'lock' });
    return { cuts, pinCount: data.noFit ? 0 : (cuts.length || data.pinCount || 4) };
};
// the real checkKeyCorrectness: does this key turn in a lock with LOCK_PINS?
function turns(keyEntry) {
    const fb = [];
    const parent = {
        keyData: { cuts: lockCuts },
        selectedKeyData: keyEntry,
        keyInsertion: { updateFeedback: (m) => fb.push(m), updateKeyPosition() {} },
        sounds: {}, toolMgr: null, keyAnim: {}, scene: { time: { delayedCall() {} }, add: { graphics: () => ({ fillStyle() {}, fillRect() {}, setDepth() {}, destroy() {} }) } },
        holdSuccess() {}, params: {}
    };
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = () => 0;
    try { new KeyOperations(parent).checkKeyCorrectness(); } finally { globalThis.setTimeout = realSetTimeout; }
    return parent.keyUnlocked === true;
}

test('a key carrying another lock\'s pins fails in this lock', () => {
    assert.equal(turns(entry({ name: 'k', keyPins: OTHER_PINS })), false);
});
test('a key carrying this lock\'s pins turns', () => {
    assert.equal(turns(entry({ name: 'k', keyPins: LOCK_PINS })), true);
});
test('exact fit: a key 1 or 5 off on one pin is wrong, an exact key is right', () => {
    assert.equal(turns(entry({ name: 'k', keyPins: LOCK_PINS })), true);
    for (const off of [1, 5]) {
        const near = LOCK_PINS.slice();
        near[1] += off;
        assert.equal(turns(entry({ name: 'k', keyPins: near })), false, `${off} off one pin`);
    }
});
test('a noFit key fails and has no cuts', () => {
    const e = entry({ name: 'k', noFit: true });
    assert.deepEqual(e.cuts, []);
    assert.equal(e.pinCount, 0);
    assert.equal(turns(e), false);
});
test('noFit wins even if the key somehow carries pins', () => {
    assert.equal(turns(entry({ name: 'k', noFit: true, keyPins: LOCK_PINS })), false);
});
test('online, a key with neither cuts nor keyPins (server predates the fix) fits nothing', () => {
    window.breakEscapeConfig = { gameId: 7 };
    try {
        const e = entry({ name: 'k' });
        assert.deepEqual(e.cuts, []);
        assert.equal(turns(e), false);
    } finally { delete window.breakEscapeConfig; }
});
test('offline, a key with no data still derives cuts from the lock, as before', () => {
    assert.deepEqual(entry({ name: 'k' }).cuts, derived);
});
test('both key-list builders use the helper and zero the pin count for noFit', () => {
    const uses = starters.match(/const cuts = keyCutsForMinigame\(key, lockable\);/g) || [];
    assert.equal(uses.length, 2);
    assert.equal((starters.match(/pinCount: noFit \? 0 :/g) || []).length, 2);
    assert.match(starters, /keyData\.noFit \? \[\] : keyData\.cuts/);
});
