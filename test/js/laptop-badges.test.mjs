// EH1 laptop plan s3: laptop-badges.js. raise / clear / count, arrivals, a first look that seeds
// silently, new captures and technique cards raising badges, the laptop's tray rule, and the
// store that survives a reload.
// Run with: node test/js/laptop-badges.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const mod = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/laptop-badges.js')));

function fakeWindow(store = new Map()) {
    const on = new Map();
    const emitted = [];
    let trays = 0;
    return {
        store, emitted, get trays() { return trays; },
        breakEscapeConfig: { gameId: 42 },
        localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) },
        refreshInventoryTray: () => { trays++; },
        gameState: { globalVariables: {} },
        inventory: { items: [] },
        eventDispatcher: {
            on(ev, fn) { if (!on.has(ev)) on.set(ev, []); on.get(ev).push(fn); },
            emit(ev, data) { emitted.push(ev); for (const fn of on.get(ev) || []) fn(data); }
        }
    };
}

test('raise, count, clear; arrivals stay after a clear; bad sources are ignored', () => {
    mod.resetForTests();
    const w = fakeWindow();
    assert.equal(mod.raise('captures', 2, w), 2);
    assert.equal(mod.raise('captures', 1, w), 3);
    assert.equal(mod.count('captures', w), 3);
    assert.equal(mod.hasArrived('captures', w), true);
    assert.ok(w.emitted.includes('laptop_badges_changed'));
    assert.ok(w.trays > 0, 'the tray is refreshed');
    mod.clear('captures', w);
    assert.equal(mod.count('captures', w), 0);
    assert.equal(mod.hasArrived('captures', w), true);
    assert.equal(mod.raise('', 1, w), 0);
    assert.equal(mod.raise(null, 1, w), 0);
    assert.equal(mod.raise('x', -3, w), 0);
    assert.equal(mod.hasArrived('techniques', w), false);
});

test('captures and technique cards: the first look seeds silently, later arrivals raise', () => {
    mod.resetForTests();
    const w = fakeWindow();
    w.gameState.globalVariables.se_captures = { a: {} };
    w.inventory.items.push({ scenarioData: { id: 't1', type: 'technique_card' } });
    assert.equal(mod.ensureListening(w), true);
    assert.equal(mod.count('captures', w), 0, 'what was there is not new');
    assert.equal(mod.count('techniques', w), 0);
    w.gameState.globalVariables.se_captures = { a: {}, b: {}, c: {} };
    w.eventDispatcher.emit('global_variable_changed:se_captures', {});
    assert.equal(mod.count('captures', w), 2);
    w.inventory.items.push({ scenarioData: { id: 't2', type: 'technique_card' } }, { scenarioData: { id: 'k', type: 'key' } });
    w.eventDispatcher.emit('inventory_changed', {});
    assert.equal(mod.count('techniques', w), 1);
    w.eventDispatcher.emit('inventory_changed', {});
    assert.equal(mod.count('techniques', w), 1, 'the same card does not raise twice');
    // A card dropped and taken again is not new
    w.inventory.items.splice(1, 1);
    w.eventDispatcher.emit('inventory_changed', {});
    w.inventory.items.push({ scenarioData: { id: 't2', type: 'technique_card' } });
    w.eventDispatcher.emit('inventory_changed', {});
    assert.equal(mod.count('techniques', w), 1);
});

test('the tray rule: only a laptopDesktop item, the sum of its visible apps\' sources', () => {
    mod.resetForTests();
    const w = fakeWindow();
    mod.raise('captures', 2, w);
    mod.raise('techniques', 1, w);
    mod.raise('other', 5, w);
    assert.equal(mod.laptopTrayRule({ scenarioData: { type: 'laptop' } }, [], w), null, 'not opted in');
    assert.deepEqual(mod.laptopTrayRule({ scenarioData: { laptopDesktop: true } }, [], w), { badge: 8 }, 'no contents: every badge');
    const contents = [{ laptopApp: { kind: 'capture-log', badge: 'captures' } }, { laptopApp: { kind: 'cracker', badge: 'techniques', showWhen: { global: 'g' } } }];
    w.laptopApps = { visible: (it) => !it.laptopApp.showWhen };
    assert.deepEqual(mod.laptopTrayRule({ scenarioData: { laptopDesktop: true, contents } }, [], w), { badge: 2 });
    mod.clear('captures', w);
    assert.equal(mod.laptopTrayRule({ scenarioData: { laptopDesktop: true, contents } }, [], w), null);
});

test('the store survives a reload, per game; shown apps are kept', () => {
    mod.resetForTests();
    const store = new Map();
    const w = fakeWindow(store);
    mod.raise('captures', 3, w);
    mod.saveShownApps('lap', ['a', 'b'], w);
    assert.equal(mod.shownApps('never', w), null);
    mod.resetForTests();
    const again = fakeWindow(store);
    assert.equal(mod.count('captures', again), 3);
    assert.deepEqual(mod.shownApps('lap', again), ['a', 'b']);
    mod.resetForTests();
    const other = fakeWindow(store);
    other.breakEscapeConfig.gameId = 43;
    assert.equal(mod.count('captures', other), 0, 'another game starts clean');
    mod.resetForTests();
    store.set('be_laptop_badges:42', '{not json');
    assert.equal(mod.count('captures', fakeWindow(store)), 0, 'a broken store starts clean');
});

test('after a reload the tray shows what Catches still marks New, with or without the stored badge', () => {
    const laptop = { scenarioData: { id: 'lt', laptopDesktop: true, holds: { captures: true }, contents: [{ laptopApp: { kind: 'capture-log', badge: 'captures' } }] } };
    let unseen = 1;
    const load = (store) => {
        mod.resetForTests();
        const w = fakeWindow(store);
        w.gameState.globalVariables.se_captures = { a: {} };
        w.inventory.items.push(laptop);
        w.captureLog = { unseen: () => unseen };
        return w;
    };
    // the same browser: the stored count and the unseen capture are one badge, not two
    const store = new Map();
    let w = load(store);
    mod.raise('captures', 1, w);
    w = load(store);
    assert.deepEqual(mod.laptopTrayRule(laptop, w.inventory.items, w), { badge: 1 });
    // a browser with no record of it: the unseen capture still badges
    w = load(new Map());
    assert.deepEqual(mod.laptopTrayRule(laptop, w.inventory.items, w), { badge: 1 });
    assert.equal(mod.count('captures', w), 1);
    assert.equal(mod.hasArrived('captures', w), true);
    // opened: the log has marked it seen and the app's badge is cleared
    w = load(store);
    unseen = 0;
    mod.clear('captures', w);
    assert.equal(mod.laptopTrayRule(laptop, w.inventory.items, w), null);
    w = load(store);
    assert.equal(mod.laptopTrayRule(laptop, w.inventory.items, w), null, 'and stays gone after a reload');
});

test('a fitted keylogger survives a reload and goes when it is taken back', () => {
    mod.resetForTests();
    const store = new Map();
    const w = fakeWindow(store);
    assert.equal(mod.loggerFitted(w), false);
    mod.noteLogger('rowan_keyboard', true, w);
    mod.resetForTests();
    assert.equal(mod.loggerFitted(fakeWindow(store)), true);
    mod.noteLogger('rowan_keyboard', false, fakeWindow(store));
    mod.resetForTests();
    assert.equal(mod.loggerFitted(fakeWindow(store)), false);
});
