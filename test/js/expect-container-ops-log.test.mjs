// expectContainerAfterUnlock also holds the unlock toast for a locked log terminal (no contents, not on
// a PC desktop): unlockTarget opens its log 500 ms later, so the toast would otherwise flash and be dropped.
// Run with: bin/test-js test/js/expect-container-ops-log.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
globalThis.window = {};
const T = await import(join(js, 'systems/notifications.js'));

const term = (extra = {}) => ({ scenarioData: { id: 'l', type: 'ops_log_terminal', locked: true }, ...extra });

test('a locked log terminal with no contents expects a panel', () => {
    T.clearExpectedPanel();
    assert.equal(T.expectContainerAfterUnlock(term(), 'item'), true);
    assert.equal(T.panelExpected(), true, 'the toast is held');
    T.clearExpectedPanel();
});

test('a log terminal on a PC desktop expects nothing', () => {
    T.clearExpectedPanel();
    assert.equal(T.expectContainerAfterUnlock(term({ pcScreen: {} }), 'item'), false);
    assert.equal(T.panelExpected(), false);
});

test('a log terminal that is a door-type call, or has contents, keeps the old answer', () => {
    T.clearExpectedPanel();
    assert.equal(T.expectContainerAfterUnlock(term(), 'door'), false);
    assert.equal(T.expectContainerAfterUnlock(term({ doorProperties: { roomId: 'a' } }), 'item'), false);
    const withContents = { scenarioData: { id: 'l', type: 'ops_log_terminal', contents: [{ id: 'x' }] } };
    assert.equal(T.expectContainerAfterUnlock(withContents, 'item'), true);
    T.clearExpectedPanel();
});

test('other types with no contents still expect nothing', () => {
    T.clearExpectedPanel();
    for (const type of ['notes', 'safe', 'phone', 'pc']) {
        assert.equal(T.expectContainerAfterUnlock({ scenarioData: { id: 'o', type, locked: true } }, 'item'), false, type);
    }
    assert.equal(T.expectContainerAfterUnlock(null, 'item'), false);
    assert.equal(T.panelExpected(), false);
});
