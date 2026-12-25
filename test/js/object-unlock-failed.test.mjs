// object_unlock_failed: a wrong key, a refused pick, a wrong PIN or a wrong password at a
// lockable that is not a door emits object_unlock_failed (and the :<objectId> form) with
// { objectId, roomId, lockType, method, reason } and nothing else. Doors keep
// door_unlock_failed; a network error or no answer emits nothing.
// The two helpers are extracted from unlock-system.js and run for real; the call sites in it
// and in the PIN pad need Phaser, so they are checked at source level.
// Run with: node test/js/object-unlock-failed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const src = (f) => readFileSync(join(js, f), 'utf8');

// The helpers live in unlock-system.js (harnesses stub its imports); pull them out of the source.
const whole = src('systems/unlock-system.js');
const start = whole.indexOf('// BEGIN object_unlock_failed helpers');
const end = whole.indexOf('// END object_unlock_failed helpers');
assert.ok(start > 0 && end > start, 'object_unlock_failed helpers present in unlock-system.js');
const dir = mkdtempSync(join(tmpdir(), 'object-unlock-failed-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'lock-scope-refusal.js'), src('utils/lock-scope-refusal.js'));
writeFileSync(join(dir, 'helpers.js'),
    "import { lockScopeRefusal } from './lock-scope-refusal.js';\n" +
    whole.slice(start, end).replace('function isWrongGuessRefusal', 'export function isWrongGuessRefusal')
        .replace('function emitObjectUnlockFailed', 'export function emitObjectUnlockFailed'));
const { emitObjectUnlockFailed, isWrongGuessRefusal } = await import(pathToFileURL(join(dir, 'helpers.js')));
const { unlockAnswerKind } = await import(pathToFileURL(join(dir, 'lock-scope-refusal.js')));

function dispatcher() {
    const emitted = [];
    return { emitted, emit: (name, data) => emitted.push([name, data]) };
}
const names = (d) => d.emitted.map(e => e[0]);
const fields = { objectId: 'case', roomId: 'office', lockType: 'key', method: 'key', reason: 'wrong_key' };

test('emits the plain and the scoped event with exactly five fields', () => {
    const d = dispatcher();
    emitObjectUnlockFailed(d, fields);
    assert.deepEqual(names(d), ['object_unlock_failed', 'object_unlock_failed:case']);
    for (const [, payload] of d.emitted) {
        assert.deepEqual(Object.keys(payload).sort(), ['lockType', 'method', 'objectId', 'reason', 'roomId']);
        assert.deepEqual(payload, fields);
    }
});

test('extra fields passed by a caller never reach the payload (guess, pins, cuts)', () => {
    const d = dispatcher();
    emitObjectUnlockFailed(d, { ...fields, guess: '1234', answer: '4321', keyPins: [1, 2], cuts: [3] });
    const json = JSON.stringify(d.emitted);
    for (const secret of ['guess', 'answer', 'keyPins', 'cuts', '1234', '4321']) {
        assert.ok(!json.includes(secret), `${secret} not in the payload`);
    }
});

test('nothing is emitted without a dispatcher or an object id', () => {
    assert.equal(emitObjectUnlockFailed(null, fields), null);
    const d = dispatcher();
    assert.equal(emitObjectUnlockFailed(d, { ...fields, objectId: undefined }), null);
    assert.equal(d.emitted.length, 0);
});

test('key refusal and pick refusal from the server count as wrong guesses', () => {
    assert.equal(isWrongGuessRefusal({ success: false, refused: true, reason: 'wrong_key', error: { status: 422, body: {} } }), true);
    assert.equal(isWrongGuessRefusal({ success: false, refused: true, error: { status: 403, body: { reason: 'pick_failed' } } }), true);
});

test('a network error, no answer, a cancelled step or a scope refusal is not a wrong guess', () => {
    assert.equal(isWrongGuessRefusal({ success: false, networkError: true }), false);
    assert.equal(isWrongGuessRefusal(undefined), false);
    assert.equal(isWrongGuessRefusal({ success: false, secondStepCancelled: true }), false);
    assert.equal(isWrongGuessRefusal({ success: false, notPickable: true }), false);
    assert.equal(isWrongGuessRefusal({ success: false, refused: true, reason: 'room_not_reachable' }), false);
    assert.equal(isWrongGuessRefusal({ success: false, refused: true, error: { status: 403, body: { reason: 'off' } } }), false);
    assert.equal(isWrongGuessRefusal({ success: true }), false);
});

test('unlock-system: key and pick refusal sites emit for objects, gated on a wrong-guess answer', () => {
    const s = src('systems/unlock-system.js');
    const keySite = /if \(isWrongGuessRefusal\(serverResponse\)\) emitObjectFailed\(method === 'key' \? 'wrong_key' : 'pick_refused', method\);/g;
    assert.equal((s.match(keySite) || []).length, 2, 'key-selection path and lockpick path');
    // both sit inside the serverRefusedUnlock branch, after refusedAttemptAlert
    assert.equal((s.match(/refusedAttemptAlert\(serverResponse, method, lockable\);\n[^\n]*emitDoorUnlockFailed\('wrong_key'\);\n[^\n]*isWrongGuessRefusal/g) || []).length, 2);
});

test('unlock-system: the emitter skips doors and carries no guess', () => {
    const s = src('systems/unlock-system.js');
    const body = s.slice(s.indexOf('const emitObjectFailed ='), s.indexOf('const refusedWithHint ='));
    assert.match(body, /if \(type === 'door'\) return;/);
    assert.match(body, /objectId: lockable\.scenarioData\?\.id \|\| lockable\.objectId/);
    assert.doesNotMatch(body, /guess|answer|keyPins|requires/i);
});

test('unlock-system: password and PIN refusals reach the object emitter', () => {
    const s = src('systems/unlock-system.js');
    assert.match(s, /onRefused: \(reason, info\) => \{ emitDoorUnlockFailed\(reason\); if \(info\?\.serverAnswered\) emitObjectFailed\(reason, 'password'\); \}/);
    assert.match(s, /\{ onRefused: \(reason\) => emitObjectFailed\(reason, 'pin'\) \}/);
});

test('PIN pad: only a server answer reports a wrong PIN, with a reason that holds no code', () => {
    const p = src('minigames/pin/pin-minigame.js');
    assert.match(p, /this\.lastAttemptServerRefused = false;/);
    assert.match(p, /serverRefused && typeof this\.params\.onRefused === 'function'[\s\S]{0,120}onRefused\('wrong_pin'\)/);
    // Set only for the server's wrong-code answer: a 403 with no scope reason checked nothing
    assert.match(p, /if \(kind === 'wrong'\) \{[\s\S]{0,160}this\.lastAttemptServerRefused = true;/);
    assert.equal(unlockAnswerKind({ status: 422, body: { success: false } }), 'wrong');
    assert.equal(unlockAnswerKind({ status: 403, body: {} }), 'unchecked');
    assert.match(p, /showPinMessage\(kind === 'signed_out' \? SIGNED_OUT_LINE : PIN_NETWORK_LINE/);
    assert.match(src('systems/minigame-starters.js'), /startPinMinigame\(lockable, type, correctPin, callback, options = \{\}\)/);
    assert.match(src('systems/minigame-starters.js'), /onRefused: options\.onRefused/);
});

test('doors still use door_unlock_failed, not the object event', () => {
    const s = src('systems/unlock-system.js');
    assert.match(s, /window\.eventDispatcher\.emit\('door_unlock_failed', payload\)/);
});
