// Scenario triggers (deduction plan 5.2, 11.3; P10-D). T2 (triggers half) and T3.
// Run with: bin/test-js test/js/social-scenario-triggers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

// T3: import with no window at all, and see nothing appear
const keysBefore = Object.keys(globalThis).sort().join();
const condUrl = dataUrl(read('utils/global-condition.js')
    .split("'./parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`));
const writerUrl = dataUrl(read('systems/global-writer.js'));
const modSrc = read('systems/scenario-triggers.js')
    .split("'../utils/global-condition.js'").join(`'${condUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`);
const mod = await import(dataUrl(modSrc));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));
const { installScenarioTriggers, matchesWhere, firedKey, FIRED_PREFIX } = mod;

test('T3: importing the module in a bare context changes nothing', () => {
    assert.equal(Object.keys(globalThis).sort().join(), keysBefore);
    assert.equal(typeof globalThis.window, 'undefined');
    assert.equal(FIRED_PREFIX, 'trig_fired:');
    assert.equal(firedKey('t1'), 'trig_fired:t1');
    assert.equal(typeof globalThis.document, 'undefined');
});

// ---- helpers -------------------------------------------------------------

function spyDispatcher() {
    const d = new Dispatcher();
    d.calls = [];
    for (const m of ['on', 'off', 'once', 'emit']) {
        const orig = d[m].bind(d);
        d[m] = (...a) => { d.calls.push(m); return orig(...a); };
    }
    return d;
}

function setup({ triggers, gameId = 'g1', playerInventory, startItemsInInventory, items = [], globals = {} } = {}) {
    const scenario = { triggers };
    const dispatcher = spyDispatcher();
    const ran = [];
    const applyActions = (actions, opts) => { ran.push({ actions, opts }); };
    globalThis.window = {
        gameState: { globalVariables: { ...globals } },
        breakEscapeConfig: gameId ? { gameId } : {},
        gameScenario: { ...(playerInventory !== undefined ? { playerInventory } : {}),
            ...(startItemsInInventory !== undefined ? { startItemsInInventory } : {}) },
        inventory: { items },
        eventDispatcher: dispatcher
    };
    const handle = installScenarioTriggers({ scenario, dispatcher, applyActions });
    return { handle, dispatcher, ran, globals: globalThis.window.gameState.globalVariables };
}

const trig = (over = {}) => ({ id: 't1', on: 'item_picked_up:*', actions: [{ type: 'hint', text: 'x' }], ...over });
const pick = (itemType, itemId, extra = {}) => ({ itemType, itemId, roomId: 'r1', ...extra });

// ---- not installed (T2) --------------------------------------------------

test('T2: no triggers, an empty array or a non-array installs nothing', () => {
    for (const triggers of [undefined, [], null, {}, 'x']) {
        const dispatcher = spyDispatcher();
        const win = {};
        const wrote = [];
        globalThis.window = new Proxy(win, { set(t, k, v) { wrote.push(k); t[k] = v; return true; } });
        let applied = 0;
        const handle = installScenarioTriggers({ scenario: { triggers }, dispatcher, applyActions: () => { applied++; } });
        assert.equal(handle, null);
        assert.deepEqual(dispatcher.calls, [], 'no listener, no dispatcher call');
        assert.equal(dispatcher.listeners.size, 0);
        assert.deepEqual(wrote, [], 'no window write');
        assert.equal(win.scenarioTriggers, undefined);
        assert.equal(applied, 0);
    }
    assert.equal(installScenarioTriggers({ scenario: null, dispatcher: spyDispatcher() }), null);
    assert.equal(installScenarioTriggers({}), null);
});

test('T2: a saved game lacking every new global installs nothing and writes no global', () => {
    const s = setup({ triggers: undefined, globals: { some_old: 1 } });
    assert.equal(s.handle, null);
    assert.deepEqual(s.globals, { some_old: 1 });
    assert.equal(window.scenarioTriggers, undefined);
    assert.equal(s.dispatcher.listeners.size, 0);
});

// ---- matchesWhere --------------------------------------------------------

test('matchesWhere: strict equality on every key', () => {
    assert.equal(matchesWhere(undefined, { a: 1 }), true);
    assert.equal(matchesWhere({}, undefined), true);
    assert.equal(matchesWhere({ value: true }, { value: true, n: 1 }), true);
    assert.equal(matchesWhere({ value: true }, { value: 'true' }), false);
    assert.equal(matchesWhere({ value: 1 }, { value: '1' }), false);
    assert.equal(matchesWhere({ a: 1, b: 2 }, { a: 1 }), false);
    assert.equal(matchesWhere({ a: 1 }, null), false);
    assert.equal(matchesWhere('x', {}), false);
});

// ---- arming --------------------------------------------------------------

test('nothing fires before game_loaded; listeners are added on arming', () => {
    const s = setup({ triggers: [trig({ on: 'door_unlocked' })] });
    assert.equal(s.dispatcher.listeners.has('door_unlocked'), false);
    s.dispatcher.emit('door_unlocked', {});
    assert.equal(s.ran.length, 0);
    s.dispatcher.emit('game_loaded', {});
    assert.equal(s.handle.getState().armed, true);
    s.dispatcher.emit('door_unlocked', {});
    assert.equal(s.ran.length, 1);
});

test('a second game_loaded does not double the listeners', () => {
    const s = setup({ triggers: [trig({ on: 'door_unlocked', once: false })] });
    s.dispatcher.emit('game_loaded', {});
    s.dispatcher.emit('game_loaded', {});
    s.dispatcher.emit('door_unlocked', {});
    assert.equal(s.ran.length, 1);
});

// ---- firing --------------------------------------------------------------

test('a matching event runs the actions once; once:false runs again', () => {
    const s = setup({ triggers: [trig({ id: 'a', on: 'door_unlocked' }), trig({ id: 'b', on: 'door_unlocked', once: false })] });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('door_unlocked', {});
    s.dispatcher.emit('door_unlocked', {});
    assert.equal(s.ran.filter((r) => r.opts.source === 'trigger:a').length, 1);
    assert.equal(s.ran.filter((r) => r.opts.source === 'trigger:b').length, 2);
    assert.equal(s.globals['trig_fired:a'], true);
});

test('where mismatch or false condition: nothing runs, nothing marked fired', () => {
    const s = setup({
        globals: { g: 0 },
        triggers: [
            trig({ id: 'w', on: 'e', where: { value: true } }),
            trig({ id: 'c', on: 'e', condition: 'globalVars.g === 1' })
        ]
    });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('e', { value: false });
    assert.equal(s.ran.length, 0);
    assert.equal('trig_fired:w' in s.globals, false);
    assert.equal('trig_fired:c' in s.globals, false);
});

test('eh_lodge casebook early click: stays open before eh_briefing_done, completes after', () => {
    // The trigger as shipped in scenarios/eh_lodge/scenario.json.erb, read from the file so drift shows here.
    const erb = readFileSync(join(js, '../../../scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    const m = erb.match(/\{\s*"id": "t_lodge_board_read"[\s\S]*?\n    \}/);
    assert.ok(m, 't_lodge_board_read present');
    const shipped = JSON.parse(m[0]);
    assert.equal(shipped.condition, 'globalVars.eh_briefing_done');
    const s = setup({ triggers: [shipped] });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('object_interacted', { objectType: 'case-file' });
    assert.equal(s.ran.length, 0, 'early click does nothing');
    assert.equal('trig_fired:t_lodge_board_read' in s.globals, false, 'and is not consumed');
    s.globals.eh_briefing_done = true;
    s.dispatcher.emit('object_interacted', { objectType: 'case-file' });
    assert.equal(s.ran.length, 1);
    assert.deepEqual(s.ran[0].actions, [{ type: 'complete_task', taskId: 'lodge_read_profiles' }]);
    s.dispatcher.emit('object_interacted', { objectType: 'case-file' });
    assert.equal(s.ran.length, 1, 'once');
});

test('condition uses the strict evaluator: || works, malformed is false', () => {
    const s = setup({
        globals: { a: false, b: true },
        triggers: [
            trig({ id: 'or', on: 'e', condition: 'globalVars.a || globalVars.b' }),
            trig({ id: 'bad', on: 'e', condition: 'globalVars.a ==== (' }),
            trig({ id: 'neg', on: 'e', condition: '!globalVars.a' })
        ]
    });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('e', {});
    assert.deepEqual(s.ran.map((r) => r.opts.source).sort(), ['trigger:neg', 'trigger:or']);
    assert.equal('trig_fired:bad' in s.globals, false);
});

test('fired id is written as a deferred boolean; no global_variable_changed reaches a * trigger', () => {
    const s = setup({
        triggers: [
            trig({ id: 'a', on: 'e' }),
            trig({ id: 'watch', on: 'global_variable_changed:*', once: false })
        ]
    });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('e', {});
    assert.equal(s.globals['trig_fired:a'], true);
    assert.deepEqual(Object.keys(s.globals), ['trig_fired:a']);
    assert.equal(s.ran.filter((r) => r.opts.source === 'trigger:watch').length, 0);
});

test('a once:false trigger whose action emits its own event runs once per outside event', () => {
    const dispatcher = spyDispatcher();
    let count = 0;
    globalThis.window = { gameState: { globalVariables: {} }, breakEscapeConfig: {}, gameScenario: {}, inventory: { items: [] } };
    const applyActions = () => { count++; dispatcher.emit('loop', {}); };
    installScenarioTriggers({ scenario: { triggers: [trig({ id: 'r', on: 'loop', once: false })] }, dispatcher, applyActions });
    dispatcher.emit('game_loaded');
    dispatcher.emit('loop', {});
    assert.equal(count, 1);
    dispatcher.emit('loop', {});
    assert.equal(count, 2);
});

test('a trailing * matches by prefix, and an exact name does not match a longer one', () => {
    const s = setup({ triggers: [trig({ id: 'p', on: 'fingerprint_*', once: false }), trig({ id: 'x', on: 'card_cloned', once: false })] });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('fingerprint_collected:mia', {});
    s.dispatcher.emit('fingerprint_identified:mia', {});
    s.dispatcher.emit('card_cloned_extra', {});
    assert.equal(s.ran.length, 2);
});

test('a saved trig_fired true suppresses a once trigger after a reload', () => {
    const s = setup({ triggers: [trig({ id: 'a', on: 'e' })], globals: { 'trig_fired:a': true } });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('e', {});
    assert.equal(s.ran.length, 0);
});

test('a second install adds no listener (the first is uninstalled)', () => {
    const s = setup({ triggers: [trig({ on: 'e', once: false })] });
    const dispatcher = s.dispatcher;
    const first = window.scenarioTriggers;
    assert.equal(first, s.handle);
    let n = 0;
    const second = installScenarioTriggers({ scenario: { triggers: [trig({ on: 'e', once: false })] }, dispatcher, applyActions: () => { n++; } });
    assert.notEqual(second, first);
    assert.equal(window.scenarioTriggers, second);
    dispatcher.emit('game_loaded');
    dispatcher.emit('e', {});
    assert.equal(s.ran.length, 0, 'the first install is dead');
    assert.equal(n, 1);
    second.uninstall();
    assert.equal(window.scenarioTriggers, undefined);
    assert.equal([...dispatcher.listeners.values()].flat().length, 0);
});

test('actions run through the injected applyActions, falling back to window.applyActions', () => {
    const dispatcher = spyDispatcher();
    let n = 0;
    globalThis.window = { gameState: { globalVariables: {} }, breakEscapeConfig: {}, gameScenario: {}, inventory: { items: [] }, applyActions: () => { n++; } };
    installScenarioTriggers({ scenario: { triggers: [trig({ on: 'e' })] }, dispatcher });
    dispatcher.emit('game_loaded');
    dispatcher.emit('e', {});
    assert.equal(n, 1);
    assert.doesNotMatch(modSrc, /apply-actions\.js/);
});

// ---- the load-pickup ignore map ------------------------------------------

const pickupTrig = (over = {}) => trig({ id: 'p', on: 'item_picked_up:*', once: false, ...over });

test('notepad: its load-time add runs before game_loaded (unheard); a later notepad pickup is a real one', () => {
    const s = setup({ playerInventory: [], triggers: [pickupTrig(), pickupTrig({ id: 'n', on: 'item_picked_up:notepad' })] });
    s.dispatcher.emit('item_picked_up:notepad', pick('notepad', 'load')); // create(), before game_loaded
    assert.equal(s.ran.length, 0);
    s.dispatcher.emit('game_loaded');
    assert.equal('notepadIgnored' in s.handle.getState(), false, 'no one-shot notepad flag is held');
    s.dispatcher.emit('item_picked_up:notepad', pick('notepad', 'later'));
    assert.equal(s.ran.length, 2, 'the first notepad event after arming is not swallowed');
});

test('no game id: no notepad entry and no start-item map', () => {
    const s = setup({ gameId: null, startItemsInInventory: [{ type: 'id_badge', id: 'x' }], triggers: [pickupTrig()] });
    s.dispatcher.emit('game_loaded');
    assert.deepEqual(s.handle.getState().startIgnored, {});
    s.dispatcher.emit('item_picked_up:notepad', pick('notepad', 'n1'));
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    assert.equal(s.ran.length, 2);
});

test('start items with no playerInventory: the fallback add is dropped once, later pickups run', () => {
    const s = setup({ startItemsInInventory: [{ type: 'id_badge', id: 'x' }], triggers: [pickupTrig({ on: 'item_picked_up:id_badge' })] });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x', { roomId: null }));
    assert.equal(s.ran.length, 0);
    assert.equal('trig_fired:p' in s.globals, false);
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    assert.equal(s.ran.length, 1, 'a second pickup of x runs');
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'y'));
    assert.equal(s.ran.length, 2, 'another id runs');
});

test('playerInventory: [] beside start items: the start part is empty', () => {
    const s = setup({ playerInventory: [], startItemsInInventory: [{ type: 'id_badge', id: 'x' }], triggers: [pickupTrig()] });
    s.dispatcher.emit('game_loaded');
    const st = s.handle.getState();
    assert.deepEqual(st.startIgnored, {});
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    assert.equal(s.ran.length, 1);
});

test('playerInventory holding the item: restore ran before game_loaded (unheard); a real pickup fires', () => {
    const s = setup({ playerInventory: [{ type: 'id_badge', id: 'x' }], startItemsInInventory: [{ type: 'id_badge', id: 'x' }], triggers: [pickupTrig()] });
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x', { roomId: null })); // before game_loaded
    assert.equal(s.ran.length, 0);
    s.dispatcher.emit('game_loaded');
    assert.deepEqual(s.handle.getState().startIgnored, {});
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    assert.equal(s.ran.length, 1);
});

test('reload with an id-less saved item, then a second pickup of that type, fires', () => {
    const s = setup({ playerInventory: [{ type: 'phone', name: 'Phone' }], triggers: [pickupTrig()] });
    s.dispatcher.emit('item_picked_up:phone', pick('phone', undefined, { roomId: null }));
    s.dispatcher.emit('item_picked_up:notepad', pick('notepad', 'n', { roomId: null })); // before game_loaded
    s.dispatcher.emit('game_loaded');
    assert.equal(s.ran.length, 0);
    s.dispatcher.emit('item_picked_up:phone', pick('phone', undefined));
    assert.equal(s.ran.length, 1);
});

test('two triggers on one start-item pickup: neither fires (the payload is in the WeakSet)', () => {
    const s = setup({
        startItemsInInventory: [{ type: 'key', id: 'k1' }],
        triggers: [pickupTrig({ id: 'a', on: 'item_picked_up:key' }), pickupTrig({ id: 'b', on: 'item_picked_up:*' })]
    });
    s.dispatcher.emit('game_loaded');
    const payload = pick('key', 'k1');
    s.dispatcher.emit('item_picked_up:key', payload);
    assert.equal(s.ran.length, 0);
    assert.deepEqual(s.globals, {});
    s.dispatcher.emit('item_picked_up:key', pick('key', 'k1'));
    assert.equal(s.ran.length, 2, 'a later real pickup fires both');
});

test('an id-less start key is matched by its derived key id', () => {
    const s = setup({ startItemsInInventory: [{ type: 'key', opens_lock: 'door_a' }, { type: 'key', key_id: 'door_b' }], triggers: [pickupTrig()] });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('item_picked_up:key', pick('key', 'door_a', { keyId: 'door_a' }));
    s.dispatcher.emit('item_picked_up:key', pick('key', 'door_b'));
    assert.equal(s.ran.length, 0);
    s.dispatcher.emit('item_picked_up:key', pick('key', 'door_a'));
    assert.equal(s.ran.length, 1);
});

test('two start items of one type with no id: both dropped, a third real pickup fires', () => {
    const s = setup({ startItemsInInventory: [{ type: 'coin', name: 'A' }, { type: 'coin', name: 'B' }], triggers: [pickupTrig()] });
    s.dispatcher.emit('game_loaded');
    assert.deepEqual(s.handle.getState().startIgnored, { 'coin|undefined': 2 });
    s.dispatcher.emit('item_picked_up:coin', pick('coin', undefined));
    s.dispatcher.emit('item_picked_up:coin', pick('coin', undefined));
    assert.equal(s.ran.length, 0);
    s.dispatcher.emit('item_picked_up:coin', pick('coin', undefined));
    assert.equal(s.ran.length, 1);
});

test('a trigger whose where does not match still takes the entry off the map', () => {
    const s = setup({ startItemsInInventory: [{ type: 'id_badge', id: 'x' }], triggers: [pickupTrig({ where: { itemId: 'zzz' } })] });
    s.dispatcher.emit('game_loaded');
    s.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    assert.deepEqual(s.handle.getState().startIgnored, {});
    const s2 = setup({ startItemsInInventory: [{ type: 'id_badge', id: 'x' }], triggers: [pickupTrig({ where: { itemId: 'x' }, condition: 'globalVars.nope === true' })] });
    s2.dispatcher.emit('game_loaded');
    s2.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    assert.deepEqual(s2.handle.getState().startIgnored, {});
    const s3 = setup({ startItemsInInventory: [{ type: 'id_badge', id: 'x' }], triggers: [pickupTrig({ where: { itemId: 'x' } })] });
    s3.dispatcher.emit('game_loaded');
    s3.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    s3.dispatcher.emit('item_picked_up:id_badge', pick('id_badge', 'x'));
    assert.equal(s3.ran.length, 1, 'a later real pickup of that id fires');
});

test("the map follows the restore's skip rules", () => {
    const s = setup({
        startItemsInInventory: [
            { type: 'notepad' },
            { type: 'notes' },
            { type: 'notes2', name: 'N' },
            { type: 'phone', name: 'Phone' },        // duplicates a held item by type and name
            { type: 'id_badge', id: 'held' }          // duplicates a held item by id
        ],
        items: [{ name: 'phone', scenarioData: { type: 'phone', name: 'Phone' } }, { scenarioData: { type: 'id_badge', id: 'held' } }],
        triggers: [pickupTrig()]
    });
    s.dispatcher.emit('game_loaded');
    assert.deepEqual(s.handle.getState().startIgnored, {});
    s.dispatcher.emit('item_picked_up:notes', pick('notes', undefined));
    assert.equal(s.ran.length, 1, 'a real notes pickup with no id fires');
});

test('uninstall removes every listener', () => {
    const s = setup({ triggers: [trig({ on: 'e' }), trig({ id: 'z', on: 'f' })] });
    s.dispatcher.emit('game_loaded');
    s.handle.uninstall();
    s.dispatcher.emit('e', {});
    s.dispatcher.emit('f', {});
    assert.equal(s.ran.length, 0);
    assert.equal(window.scenarioTriggers, undefined);
});

test('matchesWhere: prefix and present matchers', () => {
    assert.equal(matchesWhere({ itemId: { prefix: 'lodge_lv_' } }, { itemId: 'lodge_lv_ada_1' }), true);
    assert.equal(matchesWhere({ itemId: { prefix: 'lodge_lv_' } }, { itemId: 'other' }), false);
    assert.equal(matchesWhere({ itemId: { prefix: 'lodge_lv_' } }, {}), false);
    assert.equal(matchesWhere({ into: { present: false } }, { itemId: 'x' }), true);
    assert.equal(matchesWhere({ into: { present: false } }, { into: 'box' }), false);
    assert.equal(matchesWhere({ into: { present: true } }, { into: 'box' }), true);
    assert.equal(matchesWhere({ into: { present: true } }, {}), false);
});
