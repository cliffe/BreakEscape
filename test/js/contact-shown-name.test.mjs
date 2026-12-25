// contactShownName / contactNameHidden (phone-chat-speaker.js): a phone contact's `shownName`
// shows until its `until` global is truthy. No setting gives displayName || id exactly as before;
// a malformed setting counts as none; displayName is never written.
// Run with: node test/js/contact-shown-name.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { contactShownName, contactNameHidden, contactShownNameGlobal } from '../../public/break_escape/js/minigames/phone-chat/phone-chat-speaker.js';

const caller = () => ({ id: 'test_caller', displayName: 'Victor Hale', shownName: { name: 'Unknown number', until: 'test_caller_named' } });

test('no setting: displayName, then id, then empty', () => {
    assert.equal(contactShownName({ id: 'a', displayName: 'Ann' }, {}), 'Ann');
    assert.equal(contactShownName({ id: 'a' }, {}), 'a');
    assert.equal(contactShownName(null, {}), '');
    assert.equal(contactNameHidden({ id: 'a', displayName: 'Ann' }, {}), false);
    assert.equal(contactShownNameGlobal({ id: 'a' }), null);
});

test('hidden while the global is undefined or falsy', () => {
    for (const g of [{}, { test_caller_named: false }, { test_caller_named: 0 }, { test_caller_named: '' }, { test_caller_named: null }]) {
        assert.equal(contactShownName(caller(), g), 'Unknown number', JSON.stringify(g));
        assert.equal(contactNameHidden(caller(), g), true);
    }
});

test('the real name once the global is truthy', () => {
    for (const v of [true, 1, 'yes']) {
        assert.equal(contactShownName(caller(), { test_caller_named: v }), 'Victor Hale');
        assert.equal(contactNameHidden(caller(), { test_caller_named: v }), false);
    }
});

test('defaults to window.gameState.globalVariables, read on every call', () => {
    globalThis.window = { gameState: { globalVariables: { test_caller_named: false } } };
    const c = caller();
    assert.equal(contactShownName(c), 'Unknown number');
    window.gameState.globalVariables.test_caller_named = true;
    assert.equal(contactShownName(c), 'Victor Hale');
    delete globalThis.window;
    assert.equal(contactShownName(c), 'Unknown number', 'no game state: hidden');
});

test('malformed settings count as none and never throw', () => {
    const bad = [null, 'Unknown', ['a'], { name: '', until: 'g' }, { name: '  ', until: 'g' }, { name: 'X' },
        { until: 'g' }, { name: 3, until: 'g' }, { name: 'X', until: 5 }, { name: 'X', until: ' ' }];
    for (const shownName of bad) {
        const c = { id: 'c', displayName: 'Real', shownName };
        assert.equal(contactShownName(c, {}), 'Real', JSON.stringify(shownName));
        assert.equal(contactNameHidden(c, {}), false);
        assert.equal(contactShownNameGlobal(c), null);
    }
});

test('trims the setting and reports its global', () => {
    const c = { id: 'c', displayName: 'Real', shownName: { name: '  Unknown  ', until: ' g1 ' } };
    assert.equal(contactShownName(c, {}), 'Unknown');
    assert.equal(contactShownName(c, { g1: true }), 'Real');
    assert.equal(contactShownNameGlobal(c), 'g1');
});

test('displayName and the setting are never written', () => {
    const c = caller();
    const before = JSON.stringify(c);
    contactShownName(c, {}); contactShownName(c, { test_caller_named: true }); contactNameHidden(c, {});
    assert.equal(JSON.stringify(c), before);
});
