// Closing the lockpick minigame without a failed attempt showed two "Failed to pick
// the lock" toasts (one from minigame-starters.js, one from unlock-system.js). Closing
// is not a failure: no toast. A real failed attempt (the no-framework fallback) still
// toasts once. Both files need Phaser to import, so the two callbacks are lifted out of
// the source and run against a stubbed window.
// Run with: node --test test/js/lockpick-close-toast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const starters = readFileSync(join(js, 'systems/minigame-starters.js'), 'utf8');
const unlock = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');

// The first arrow function `marker` after `anchor`, up to its matching closing brace.
function arrowAt(src, marker, anchor = '') {
    const start = src.indexOf(marker, src.indexOf(anchor));
    assert.ok(start >= 0, `marker not found: ${marker}`);
    const open = src.indexOf('{', src.indexOf('=>', start));
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
    }
    throw new Error('unbalanced');
}

const onCompleteSrc = arrowAt(starters, 'onComplete: (success, result) =>', "startMinigame('lockpicking'").replace(/^onComplete: /, '');
const unlockCbSrc = arrowAt(unlock, 'async (success, outcome) =>');

function harness({ hitByDamage = false } = {}) {
    const toasts = [];
    const window = {
        gameAlert: (msg, kind) => toasts.push({ msg, kind }),
        minigameClosedByDamage: () => hitByDamage,
    };
    const make = (src) => new Function('window', 'refusalOptions', 'lockable', 'callback', `return (${src});`);
    const unlockCb = make(unlockCbSrc)(window, () => ({}), {}, null);
    const onComplete = make(onCompleteSrc)(window, () => ({}), {}, unlockCb);
    return { toasts, onComplete, unlockCb };
}

test('closing the lockpick minigame shows no failure toast', async () => {
    const h = harness();
    h.onComplete(false, undefined);
    await new Promise(r => setImmediate(r));
    assert.deepEqual(h.toasts.filter(t => t.kind === 'error'), []);
});

test('a real failed attempt toasts once', async () => {
    const h = harness();
    await h.unlockCb(false, { failed: true });
    assert.equal(h.toasts.filter(t => t.kind === 'error').length, 1);
    assert.match(h.toasts[0].msg, /Failed to pick the lock/);
});

test('a failure after a hit stays quiet (player-damage-interrupt shows its own notice)', async () => {
    const h = harness({ hitByDamage: true });
    await h.unlockCb(false, { failed: true });
    assert.equal(h.toasts.length, 0);
});

test('the no-framework fallback reports a failure without its own toast', () => {
    const fn = starters.slice(starters.indexOf('if (!window.MinigameFramework) {'), starters.indexOf('// Use the advanced minigame framework'));
    assert.match(fn, /callback\(false, \{ failed: true \}\)/);
    assert.doesNotMatch(fn, /Failed to pick the lock/);
});

// Key-first lock (startKeySelectionMinigame): a wrong key is handled inside the minigame
// ("Wrong key!" and the key list again), so a failed completion is only ever a close. Closing
// with X, Esc, a hit or a conversation showed "The selected key doesn't work with this lock."
// (also on main). Only a result that says wrongKey toasts.
const keyFirstSrc = arrowAt(starters, 'onComplete: (success, result) =>', 'export function startKeySelectionMinigame').replace(/^onComplete: /, '');
function keyFirstHarness({ hitByDamage = false } = {}) {
    const toasts = [];
    const window = {
        gameAlert: (msg, kind) => toasts.push({ msg, kind }),
        minigameClosedByDamage: () => hitByDamage,
        expectContainerAfterUnlock() {},
        MinigameFramework: { currentMinigame: { keyMode: true } },
    };
    const quiet = { log() {}, warn() {}, error() {} };
    const onComplete = new Function('window', 'console', 'lockable', 'type', 'unlockTargetCallback', 'withLockedHint', 'lockedHintDuration', 'lockItemId', 'refusalOptions',
        `return (${keyFirstSrc});`)(window, quiet, {}, 'door', null, (m) => m, () => 4000, () => null, () => ({}));
    return { toasts, onComplete };
}

test('closing the key minigame (X, Esc, any close) shows no wrong-key toast', () => {
    for (const result of [undefined, null, {}, { closedByPlayer: true }, { lockable: {} }]) {
        const h = keyFirstHarness();
        h.onComplete(false, result);
        assert.deepEqual(h.toasts, [], `result ${JSON.stringify(result)}`);
    }
});

test('a real wrong key (result.wrongKey) still toasts once, unless the player was hit', () => {
    const h = keyFirstHarness();
    h.onComplete(false, { wrongKey: true });
    assert.equal(h.toasts.length, 1);
    assert.match(h.toasts[0].msg, /selected key doesn't work with this lock/);
    const hit = keyFirstHarness({ hitByDamage: true });
    hit.onComplete(false, { wrongKey: true });
    assert.deepEqual(hit.toasts, []);
});

test('a correct key still toasts its success once', () => {
    const h = keyFirstHarness();
    h.onComplete(true, { method: 'key' });
    assert.deepEqual(h.toasts.map(t => t.kind), ['success']);
});

// A refused key or pick must not show success. While the server is asked (a gameId and an api
// client) the starters hold the toast; unlock-system.js raises it on the server's yes. With no
// server to ask (offline, tests) the starter toasts as before.
test('onComplete: no success toast while the server is asked; the callback toasts after its yes', async () => {
    const quiet = { log() {}, warn() {}, error() {} };
    const run = (asked, response) => {
        const toasts = [];
        const window = {
            gameAlert: (msg, kind) => toasts.push({ msg, kind }),
            expectContainerAfterUnlock() {},
            MinigameFramework: { currentMinigame: { keyMode: true } },
            ...(asked ? { ApiClient: {}, breakEscapeConfig: { gameId: 1 } } : {}),
        };
        return { toasts, window };
    };
    // key mode, server asked: the starter raises nothing at completion
    const a = run(true);
    const onComplete = new Function('window', 'console', 'lockable', 'type', 'unlockTargetCallback', 'withLockedHint', 'lockedHintDuration', 'lockItemId', 'refusalOptions',
        `return (${keyFirstSrc});`)(a.window, quiet, {}, 'door', () => {}, (m) => m, () => 4000, () => null, () => ({}));
    onComplete(true, {});
    assert.deepEqual(a.toasts, []);
    // pick mode, server asked: likewise
    const b = run(true);
    const pickComplete = new Function('window', 'console', 'callback', 'lockable', 'lockItemId',
        `return (${onCompleteSrc});`)(b.window, quiet, () => {}, {}, () => null);
    pickComplete(true, { method: 'lockpick' });
    assert.deepEqual(b.toasts, []);
    // no server to ask: the starter toasts at once, as before
    const c = run(false);
    const offline = new Function('window', 'console', 'lockable', 'type', 'unlockTargetCallback', 'withLockedHint', 'lockedHintDuration', 'lockItemId', 'refusalOptions',
        `return (${keyFirstSrc});`)(c.window, quiet, {}, 'door', () => {}, (m) => m, () => 4000, () => null, () => ({}));
    offline(true, {});
    assert.deepEqual(c.toasts.map(t => t.kind), ['success']);
});

test('pick callback: the success toast shows after the server says yes, never on a refusal (real refusedAttemptAlert)', async () => {
    const quiet = { log() {}, warn() {}, error() {} };
    const alertFrom = unlock.indexOf('function refusedAttemptAlert(');
    const alertSrc = unlock.slice(alertFrom, unlock.indexOf('\n// S8c: the error a cancelled second step', alertFrom));
    assert.ok(alertFrom > 0 && alertSrc.length > 50, 'refusedAttemptAlert found');
    const run = async (answer) => {
        const toasts = [];
        const window = { gameAlert: (msg, kind) => toasts.push({ msg, kind }), expectContainerAfterUnlock() {}, minigameClosedByDamage: () => false };
        const refusedAttemptAlert = new Function('window', 'appendLockedHint', 'lockedHintDuration', 'lockScopeRefusalLine', 'refusalOptions',
            `${alertSrc}\nreturn refusedAttemptAlert;`)(window, (m) => m, () => 3000, () => null, () => ({}));
        const cb = new Function('window', 'console', 'notifyServerUnlock', 'unlockTarget', 'lockable', 'type', 'setTimeout', 'lockItemId', 'serverRefusedUnlock', 'refusedAttemptAlert', 'emitDoorUnlockFailed', 'isWrongGuessRefusal', 'emitObjectFailed',
            `return (${unlockCbSrc});`)(window, quiet, async () => answer, () => {}, {}, 'object', (f) => f(), () => null,
            (r) => !r || r.success === false, refusedAttemptAlert, () => {}, () => false, () => {});
        await cb(true, { method: 'lockpick' });
        return toasts;
    };
    assert.deepEqual((await run({ success: true })).map(t => t.msg), ['Successfully picked the lock!']);
    // the real refusal text (a server 422 shape), not a stub's
    assert.deepEqual((await run({ success: false, refused: true })).map(t => t.msg), ["The lock won't give."]);
});
