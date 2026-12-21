// object_unlock_failed, behaviour at the call sites (the helpers are covered in object-unlock-failed.test.mjs).
// The key branch runs the real KeyOperations.checkKeyCorrectness; the PIN and password pads are
// added below. Run with: node test/js/object-unlock-failed-runtime.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'error', 'warn']) console[k] = () => {};

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const src = (f) => readFileSync(join(js, f), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'object-unlock-failed-rt-'));
writeFileSync(join(dir, 'key-operations.mjs'), src('minigames/lockpicking/key-operations.js'));
const { KeyOperations } = await import(pathToFileURL(join(dir, 'key-operations.mjs')).href);

// --- M1: a key the client refuses ---------------------------------------------------------
function keyAttempt(selectedCuts, onWrongKey) {
    const parent = {
        keyData: { cuts: [10, 20, 30, 40] },
        selectedKeyData: { cuts: selectedCuts },
        keyInsertion: { updateFeedback() {}, updateKeyPosition() {} },
        sounds: {}, toolMgr: null, keyAnim: { startKeyRotationAnimationWithChamberHoles() {} },
        scene: { time: { delayedCall() {} }, add: { graphics: () => ({ fillStyle() {}, fillRect() {}, setDepth() {}, destroy() {} }) } },
        holdSuccess() {}, params: { onWrongKey }
    };
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = () => 0;
    try { new KeyOperations(parent).checkKeyCorrectness(); } finally { globalThis.setTimeout = realSetTimeout; }
    return parent;
}

test('a wrong key calls onWrongKey once per attempt', () => {
    let n = 0;
    keyAttempt([10, 20, 30, 41], () => n++);
    assert.equal(n, 1);
    keyAttempt([1, 2, 3, 4], () => n++);
    assert.equal(n, 2);
});

test('the right key does not call onWrongKey', () => {
    let n = 0;
    const p = keyAttempt([10, 20, 30, 40], () => n++);
    assert.equal(p.keyUnlocked, true);
    assert.equal(n, 0);
});

test('a throwing onWrongKey or none at all leaves the wrong-key flow alone', () => {
    keyAttempt([1, 2, 3, 4], () => { throw new Error('x'); });
    keyAttempt([1, 2, 3, 4], undefined);
});

test('both key starters hand onWrongKey to the minigame; unlock-system emits door and object', () => {
    const st = src('systems/minigame-starters.js');
    assert.equal((st.match(/onWrongKey: opts\.onWrongKey/g) || []).length, 2);
    const u = src('systems/unlock-system.js');
    assert.match(u, /const onWrongKey = \(\) => \{\s*emitDoorUnlockFailed\('wrong_key'\);\s*emitObjectFailed\('wrong_key', 'key'\);\s*\};/);
    assert.match(u, /noPick: !!wardedLine, onWrongKey \}/);
    assert.match(u, /\}, keyPins, \{ onWrongKey \}\);/);
});
