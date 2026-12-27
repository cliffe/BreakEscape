// Direct unit test of systems/player-idle.js: each busy term, the opt-in terms and idle.
// Run with: bin/test-js test/js/player-idle.test.mjs
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const { playerBusy, ENDING_CHECK_ID } = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/player-idle.js')).href);

const saved = { window: globalThis.window, document: globalThis.document };
const setup = (win = {}, ids = []) => {
    globalThis.window = win;
    globalThis.document = { getElementById: (id) => (ids.includes(id) ? {} : null) };
};
test.afterEach(() => { globalThis.window = saved.window; globalThis.document = saved.document; });

test('idle: nothing open reports false, with and without the opt-in terms', () => {
    setup();
    assert.equal(playerBusy(), false);
    assert.equal(playerBusy({ confirms: true, fights: true }), false);
    assert.equal(playerBusy({ minigame: null }), false);
});

test('bare context (no window, no document) is idle', () => {
    delete globalThis.window; delete globalThis.document;
    assert.equal(playerBusy({ confirms: true, fights: true }), false);
});

test('minigame term', () => {
    setup();
    assert.equal(playerBusy({ minigame: {} }), true);
});

test('BondVisualiser term (open, closed, throwing)', () => {
    setup({ BondVisualiser: { isOpen: () => true } });
    assert.equal(playerBusy(), true);
    setup({ BondVisualiser: { isOpen: () => false } });
    assert.equal(playerBusy(), false);
    setup({ BondVisualiser: { isOpen: () => { throw new Error('x'); } } });
    assert.equal(playerBusy(), false);
});

test('ending-check overlay term', () => {
    assert.equal(ENDING_CHECK_ID, 'ending-check-overlay');
    setup({}, [ENDING_CHECK_ID]);
    assert.equal(playerBusy(), true);
    setup({}, ['something-else']);
    assert.equal(playerBusy(), false);
});

test('pending delayed NPC mapping term', () => {
    setup({ npcManager: { _delayedMappings: new Map([['a', new Set(['x'])]]) } });
    assert.equal(playerBusy(), true);
    setup({ npcManager: { _delayedMappings: new Map([['a', new Set()]]) } });
    assert.equal(playerBusy(), false);
    setup({ npcManager: { _delayedMappings: new Map() } });
    assert.equal(playerBusy(), false);
});

test('knocked-out term', () => {
    setup({ playerIsKnockedOut: () => true });
    assert.equal(playerBusy(), true);
    setup({ playerIsKnockedOut: () => false });
    assert.equal(playerBusy(), false);
});

test('confirms term counts only when asked', () => {
    setup({ gameConfirmOpen: () => true });
    assert.equal(playerBusy(), false);
    assert.equal(playerBusy({ confirms: true }), true);
    setup({ gameConfirmOpen: () => false });
    assert.equal(playerBusy({ confirms: true }), false);
    setup({ gameConfirmOpen: () => { throw new Error('x'); } });
    assert.equal(playerBusy({ confirms: true }), false);
});

test('fights term counts only when asked', () => {
    setup({ deductionRuntime: { fightBusy: () => true } });
    assert.equal(playerBusy(), false);
    assert.equal(playerBusy({ fights: true }), true);
    setup({ deductionRuntime: { fightBusy: () => false } });
    assert.equal(playerBusy({ fights: true }), false);
    setup({ deductionRuntime: { fightBusy: () => { throw new Error('x'); } } });
    assert.equal(playerBusy({ fights: true }), false);
});

test('combat term (opt-in): a fight in progress is busy only when asked for', () => {
    setup({ playerInFight: () => true });
    assert.equal(playerBusy(), false, 'off by default');
    assert.equal(playerBusy({ confirms: true, fights: true }), false, 'not part of the other terms');
    assert.equal(playerBusy({ combat: true }), true);
    setup({ playerInFight: () => false });
    assert.equal(playerBusy({ combat: true }), false);
    setup({ playerInFight: () => { throw new Error('x'); } });
    assert.equal(playerBusy({ combat: true }), false, 'a throwing probe reads as calm');
    setup({});
    assert.equal(playerBusy({ combat: true }), false, 'no combat system: idle');
});

test('an unheard remark (an earshot: wait) does not make the player busy; any other delayed mapping still does', () => {
    setup({ npcManager: { _delayedMappings: new Map([['a', new Map([['earshot:3', 1]])]]) } });
    assert.equal(playerBusy(), false, 'only an earshot wait: idle');
    assert.equal(playerBusy({ confirms: true, fights: true, combat: true }), false, 'for every caller');
    setup({ npcManager: { _delayedMappings: new Map([['a', new Map([['earshot:3', 1]])], ['b', new Map([['room_entered:hall', 2]])]]) } });
    assert.equal(playerBusy(), true, 'a real delayed mapping beside it still counts');
    assert.equal(playerBusy({ ignoreDelayed: true }), false);
    setup({ npcManager: { _delayedMappings: new Map([['a', new Map([['earshot:1', 1], ['bark:2', 2]])]]) } });
    assert.equal(playerBusy(), true, 'a delayed bark in the same NPC map counts');
});
