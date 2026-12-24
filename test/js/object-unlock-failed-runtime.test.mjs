// object_unlock_failed, behaviour at the call sites (the helpers are covered in object-unlock-failed.test.mjs).
// The key branch runs the real KeyOperations.checkKeyCorrectness; the PIN pad runs the real
// _checkCurrentInput and the password pad the real submitPassword, with the unlock API stubbed. Run with: node test/js/object-unlock-failed-runtime.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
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

test('both key starters hand onWrongKey to the minigame; unlock-system emits the object event only', () => {
    const st = src('systems/minigame-starters.js');
    assert.equal((st.match(/onWrongKey: opts\.onWrongKey/g) || []).length, 2);
    const u = src('systems/unlock-system.js');
    assert.match(u, /const onWrongKey = \(\) => \{\s*emitObjectFailed\('wrong_key', 'key'\);\s*\};/);
    assert.match(u, /noPick: !!wardedLine, onWrongKey \}/);
    assert.match(u, /\}, keyPins, \{ onWrongKey, noKeyFits: noHeldKeyFits \}\);/);
});

// A client-refused wrong key: run the real emitters and onWrongKey out of unlock-system.js.
// At a door nothing is emitted (neither door_unlock_failed nor an object event); at an object
// exactly one object_unlock_failed (plus its :<objectId> form) goes out.
{
    const u = src('systems/unlock-system.js');
    const a = u.indexOf('const doorAttemptData');
    const b = u.indexOf('switch(lockRequirements.lockType)');
    const c = u.indexOf('const onWrongKey = ');
    const d = u.indexOf('};', c) + 2;
    assert.ok(a > 0 && b > a && c > b && d > c);
    const h0 = u.indexOf('// BEGIN object_unlock_failed helpers');
    const h1 = u.indexOf('// END object_unlock_failed helpers');
    writeFileSync(join(dir, 'lock-scope-refusal.js'), src('utils/lock-scope-refusal.js'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    writeFileSync(join(dir, 'wrongkey.js'),
        "import { lockScopeRefusal } from './lock-scope-refusal.js';\n" + u.slice(h0, h1) +
        '\nexport function build(type, lockable, lockRequirements) {\n' + u.slice(a, b) + u.slice(c, d) + '\nreturn onWrongKey;\n}\n');
    const { build } = await import(pathToFileURL(join(dir, 'wrongkey.js')).href);
    const run = (type, lockable) => {
        const emitted = [];
        globalThis.window = { eventDispatcher: { emit: (n, dta) => emitted.push([n, dta]) }, currentPlayerRoom: 'office' };
        build(type, lockable, { lockType: 'key' })();
        return emitted;
    };
    test('a client-refused wrong key at a door emits no door_unlock_failed and no object event', () => {
        const ev = run('door', { doorProperties: { roomId: 'hall', connectedRoom: 'vault', direction: 'north' } });
        assert.deepEqual(ev.map(e => e[0]).filter(n => /unlock_failed/.test(n)), []);
    });
    test('a client-refused wrong key at an object emits one object_unlock_failed', () => {
        const ev = run('object', { scenarioData: { id: 'case', roomId: 'office' }, roomId: 'office' });
        assert.equal(ev.filter(e => e[0] === 'object_unlock_failed').length, 1);
        assert.equal(ev.filter(e => e[0] === 'door_unlock_failed').length, 0);
        assert.equal(ev.find(e => e[0] === 'object_unlock_failed')[1].reason, 'wrong_key');
    });
}

// --- pads: staged beside stub framework files, as password-case-hint.test.mjs does ---------
const stage = mkdtempSync(join(tmpdir(), 'object-unlock-failed-pads-'));
for (const d of ['minigames/pin', 'minigames/password', 'minigames/framework', 'utils']) mkdirSync(join(stage, d), { recursive: true });
writeFileSync(join(stage, 'package.json'), '{"type":"module"}');
writeFileSync(join(stage, 'config.js'), 'export const ASSETS_PATH = "";\n');
writeFileSync(join(stage, 'utils/helpers.js'), 'export function makeDraggable() {}\n');
writeFileSync(join(stage, 'utils/display-dashes.js'), 'export function displayDashes(s) { return s; }\n');
for (const u of ['escape-html', 'lock-scope-refusal', 'scroll-cue', 'computer-keywords', 'pc-monitor', 'npc-headshot', 'remote-host-text']) {
    writeFileSync(join(stage, `utils/${u}.js`), src(`utils/${u}.js`));
}
writeFileSync(join(stage, 'minigames/framework/base-minigame.js'), 'export class MinigameScene { constructor() {} }\n');
writeFileSync(join(stage, 'minigames/password/password-minigame.js'), src('minigames/password/password-minigame.js'));
writeFileSync(join(stage, 'minigames/pin/pin-minigame.js'), src('minigames/pin/pin-minigame.js'));

const events = [];
globalThis.window = {
    breakEscapeConfig: { gameId: 1 },
    eventDispatcher: { emit: (name, data) => events.push([name, data]) },
};
const { PinMinigame } = await import(pathToFileURL(join(stage, 'minigames/pin/pin-minigame.js')).href);
const { PasswordMinigame } = await import(pathToFileURL(join(stage, 'minigames/password/password-minigame.js')).href);

const httpError = (status, body = {}) => Object.assign(new Error(`HTTP ${status}`), { status, body });
// What startPinMinigame/unlock-system wire in: the object emitter, recording the reason
const objectEvents = [];
const onRefused = (reason) => objectEvents.push(reason);

async function pinAttempt({ answer, gameId = 1 }) {
    objectEvents.length = 0;
    events.length = 0;
    window.breakEscapeConfig = { gameId };
    window.ApiClient = { unlock: async () => { if (answer instanceof Error) throw answer; return answer; } };
    const g = Object.create(PinMinigame.prototype);
    Object.assign(g, {
        params: { type: 'object', lockable: { scenarioData: { id: 'case' } }, onRefused },
        currentInput: '1234', attempts: [], attemptCount: 0, lastAttemptWasNetworkError: false,
        lastAttemptServerRefused: false, lastAttemptRefusal: null, lastServerFeedback: null,
        outcomes: [],
    });
    g.updateAttemptsDisplay = () => {};
    g.updateDisplay = () => {};
    g.showPinMessage = () => {};
    g.feedbackFor = () => null;
    g.handleSuccess = () => g.outcomes.push('success');
    g.handleFailure = () => g.outcomes.push('failure');
    await g._checkCurrentInput();
    return g;
}

test('PIN pad: a 422 reports one wrong_pin, with no code in the reason', async () => {
    const g = await pinAttempt({ answer: httpError(422, { success: false }) });
    assert.deepEqual(objectEvents, ['wrong_pin']);
    assert.deepEqual(g.outcomes, ['failure']);
    // and the next attempt does not carry the flag over
    assert.equal(g.lastAttemptServerRefused, false);
});

test('PIN pad: a right PIN, a network error, a 5xx, a 403 room_not_reachable and no gameId report nothing', async () => {
    let g = await pinAttempt({ answer: { success: true } });
    assert.deepEqual(objectEvents, []);
    assert.deepEqual(g.outcomes, ['success']);
    g = await pinAttempt({ answer: new Error('Failed to fetch') });
    assert.deepEqual(objectEvents, []);
    assert.equal(g.lastAttemptWasNetworkError, false);
    assert.deepEqual(g.outcomes, [], 'no answer is no verdict');
    g = await pinAttempt({ answer: httpError(500) });
    assert.deepEqual(objectEvents, []);
    assert.deepEqual(g.outcomes, [], 'a server fault judged nothing');
    g = await pinAttempt({ answer: httpError(403, { reason: 'room_not_reachable' }) });
    assert.deepEqual(objectEvents, []);
    g = await pinAttempt({ answer: httpError(422), gameId: null });
    assert.deepEqual(objectEvents, []);
});

async function passwordAttempt({ type = 'object', answer, gameId = 1 }) {
    objectEvents.length = 0;
    events.length = 0;
    const infos = [];
    window.breakEscapeConfig = { gameId };
    window.ApiClient = { unlock: async () => { if (answer instanceof Error) throw answer; return answer; } };
    const g = Object.create(PasswordMinigame.prototype);
    const lockable = type === 'door'
        ? { doorProperties: { connectedRoom: 'control_room' } }
        : { scenarioData: { id: 'safe' } };
    // The unlock-system wrapper, as wired: door event always, object event only when the server judged
    const wrapper = (reason, info) => { infos.push('door'); if (info?.serverAnswered) objectEvents.push(reason); };
    Object.assign(g, {
        params: { type, lockable, onRefused: wrapper },
        gameState: { isActive: true },
        gameData: { attempts: 0, maxAttempts: 3 },
        passwordField: { value: 'x', focus() {} },
        attemptsDisplay: { textContent: '' },
        checkPending: false,
    });
    g.showScreenMessage = () => {};
    g.showFailure = () => {};
    g.cleanup = () => {};
    await g.submitPassword();
    return { g, infos };
}

test('password pad: a server refusal (422, or 200 success:false) reports one wrong_password', async () => {
    await passwordAttempt({ answer: httpError(422, { success: false }) });
    assert.deepEqual(objectEvents, ['wrong_password']);
    await passwordAttempt({ answer: httpError(422, { caseMismatch: true }) });
    assert.deepEqual(objectEvents, ['wrong_password_case']);
    await passwordAttempt({ answer: { success: false } });
    assert.deepEqual(objectEvents, ['wrong_password']);
});

test('password pad: offline, no gameId and a network error report no object event', async () => {
    delete window.ApiClient;
    let r = await passwordAttempt({ answer: httpError(422), gameId: null });
    assert.deepEqual(objectEvents, []);
    assert.deepEqual(r.infos, ['door'], 'the door callback itself still runs, unchanged');
    r = await passwordAttempt({ answer: new Error('Failed to fetch') });
    assert.deepEqual(objectEvents, []);
    assert.deepEqual(r.infos, []);
    r = await passwordAttempt({ answer: httpError(500) });
    assert.deepEqual(objectEvents, []);
});
