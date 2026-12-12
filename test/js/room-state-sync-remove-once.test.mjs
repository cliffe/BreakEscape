// A picked-up readable note is removed from the room by the notes minigame and again by the
// inventory pickup; removeItemFromRoom sends one remove_object for both. A failed send may be
// retried, and a server add of the same id (a drop) lets a later pick-up send again.
// Run with: node --test test/js/room-state-sync-remove-once.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { removeItemFromRoom, addItemToRoom, putDownObject, koDropObject, resetSentRemovals } from '../../public/break_escape/js/systems/room-state-sync.js';

globalThis.window = { breakEscapeConfig: { gameId: 1 } };
globalThis.document = { querySelector: () => null };
globalThis.console = { ...console, log() {}, warn() {}, error() {} };

let calls;
function mockFetch(results) {
    calls = [];
    globalThis.fetch = async (url, opts) => {
        const body = JSON.parse(opts.body);
        calls.push(body);
        const r = results.length ? results.shift() : { success: true };
        return { ok: true, status: 200, json: async () => r };
    };
}
const removes = () => calls.filter(c => c.actionType === 'remove_object');

test('two removals of one item (even concurrent) send one request', async () => {
    resetSentRemovals();
    mockFetch([]);
    const [a, b] = await Promise.all([removeItemFromRoom('office', 'visitor_slip'), removeItemFromRoom('office', 'visitor_slip')]);
    assert.equal(a, true);
    assert.equal(b, true);
    assert.equal(await removeItemFromRoom('office', 'visitor_slip'), true);
    assert.equal(removes().length, 1);
});

test('different items and different rooms each send their own', async () => {
    resetSentRemovals();
    mockFetch([]);
    await removeItemFromRoom('office', 'a');
    await removeItemFromRoom('office', 'b');
    await removeItemFromRoom('lab', 'a');
    assert.equal(removes().length, 3);
});

test('a failed removal is not remembered, so a retry sends again', async () => {
    resetSentRemovals();
    mockFetch([{ success: false, message: 'no' }]);
    assert.equal(await removeItemFromRoom('office', 'x'), false);
    assert.equal(await removeItemFromRoom('office', 'x'), true);
    assert.equal(removes().length, 2);
});

test('a drop (server add of the same id) lets the copy be picked up and removed again', async () => {
    resetSentRemovals();
    mockFetch([]);
    await removeItemFromRoom('office', 'mug');
    await addItemToRoom('office', { id: 'mug', type: 'mug' });
    await removeItemFromRoom('office', 'mug');
    assert.equal(removes().length, 2);
});

test('a stand-in temp id is never sent', async () => {
    resetSentRemovals();
    mockFetch([]);
    assert.equal(await removeItemFromRoom('office', 'temp_12345'), false);
    assert.equal(removes().length, 0);
});

test('putDownObject clears the memo so the put-down copy can be removed again', async () => {
    resetSentRemovals();
    mockFetch([]);
    await removeItemFromRoom('office', 'box');
    await putDownObject('npc1', 'box', 'office', { px: 1, py: 2 });
    await removeItemFromRoom('office', 'box');
    assert.equal(removes().length, 2);
});

test('koDropObject clears the memo so the dropped copy can be removed again', async () => {
    resetSentRemovals();
    mockFetch([]);
    await removeItemFromRoom('office', 'box');
    await koDropObject('npc1', 'box', 'office', { px: 1, py: 2 });
    await removeItemFromRoom('office', 'box');
    assert.equal(removes().length, 2);
});

test('addItemToRoom clears the memo before its answer arrives (quick re-pickup)', async () => {
    resetSentRemovals();
    mockFetch([]);
    await removeItemFromRoom('office', 'mug');
    let release;
    const real = globalThis.fetch;
    globalThis.fetch = (url, opts) => new Promise(res => { release = () => res(real(url, opts)); });
    const add = addItemToRoom('office', { id: 'mug', type: 'mug' });
    globalThis.fetch = real;
    const rem = removeItemFromRoom('office', 'mug');
    assert.equal(removes().length, 2, 'the second remove was sent, not swallowed by the memo');
    release();
    await add; await rem;
});

test('a failed add also clears the memo (one redundant remove, no lost one)', async () => {
    resetSentRemovals();
    mockFetch([{ success: true }, { success: false, message: 'no' }, { success: true }]);
    await removeItemFromRoom('office', 'mug');
    assert.equal(await addItemToRoom('office', { id: 'mug', type: 'mug' }), false);
    await removeItemFromRoom('office', 'mug');
    assert.equal(removes().length, 2);
});

test('when the shared removal fails, the deduplicated caller retries once', async () => {
    resetSentRemovals();
    mockFetch([{ success: false, message: 'busy' }, { success: true }]);
    const [a, b] = await Promise.all([removeItemFromRoom('office', 'n'), removeItemFromRoom('office', 'n')]);
    assert.equal(a, false);
    assert.equal(b, true);
    assert.equal(removes().length, 2);
});

test('when the shared removal and the retry both fail it stops (no loop)', async () => {
    resetSentRemovals();
    mockFetch([{ success: false }, { success: false }, { success: false }]);
    const [a, b] = await Promise.all([removeItemFromRoom('office', 'n'), removeItemFromRoom('office', 'n')]);
    assert.equal(a, false);
    assert.equal(b, false);
    assert.equal(removes().length, 2);
});

test('a rejected fetch counts as failure and is not remembered', async () => {
    resetSentRemovals();
    calls = [];
    globalThis.fetch = async () => { throw new Error('offline'); };
    assert.equal(await removeItemFromRoom('office', 'x'), false);
    mockFetch([]);
    assert.equal(await removeItemFromRoom('office', 'x'), true);
    assert.equal(removes().length, 1);
});
