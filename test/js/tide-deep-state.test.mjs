// scenarios/test_tide_deep through its states (warned, in, down but not cleared, cleared, finale open), with a reload
// in each. The scenario is rendered by the validator's ERB path; its timers run on the real ScenarioTimerDispatcher,
// talk-closed.js says when talk is shut, and the eventMappings are replayed here (setGlobal, reveal_hostiles,
// setVisible, hint, timed message). Run with: node test/js/tide-deep-state.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario, holds } from './helpers/mapping-sim.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

const rendered = renderScenario('test_tide_deep');
assert.ok(rendered.scenario, rendered.error);
const scenario = rendered.scenario;

let listeners = {};
let fighting = false;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on: (ev, f) => { (listeners[ev] ||= []).push(f); },
        off() {},
        emit: (ev, d) => (listeners[ev] || []).forEach((f) => f(d))
    },
    playerInFight: () => fighting
};
['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
const { talkClosedByScene } = await import(dataUrl(read('systems/talk-closed.js')));
await import(join(js, 'utils/global-condition.js'));
const parseUrl = dataUrl(read('utils/parse-literal.js'));
const { ScenarioTimerDispatcher } = await import(dataUrl(read('ui/scenario-timer-dispatcher.js')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${parseUrl}'`)));

const npcIn = (room, id) => scenario.rooms[room].npcs.find((n) => n.id === id);
const handler = npcIn('pq_hall', 'ded_pq_handler');
const creature = npcIn('dd_foyer', 'dd_deep');

/** A game: what a save keeps (globals, recorded visibility, used onceOnly rows, timers) and one page load on top. */
function game() {
    const globals = structuredClone(scenario.globalVariables);
    const vis = new Map();
    const used = new Set();
    const log = { warnings: 0, hints: 0, reveals: 0, glimpses: 0, clears: 0 };
    let timers = null;
    let foyer = false; // the creature's room is loaded, so its own mappings listen

    function set(key, value) {
        const oldValue = globals[key];
        if (oldValue === value) return;
        globals[key] = value;
        if (key === 'tide_deep_clear') log.clears++;
        window.eventDispatcher.emit(`global_variable_changed:${key}`, { name: key, value, oldValue });
        fire(`global_variable_changed:${key}`, { name: key, value, oldValue });
    }
    function fire(pattern, data = {}) {
        for (const npc of foyer ? [handler, creature] : [handler]) {
            npc.eventMappings.forEach((m, i) => {
                const id = `${npc.id}#${i}`;
                if (m.eventPattern !== pattern || used.has(id) || !holds(m.condition, { data, globals })) return;
                if (m.onceOnly) used.add(id);
                if (m.sendTimedMessage) log.warnings++;
                for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
                if (m.setVisible !== undefined) vis.set(npc.id, m.setVisible);
                for (const a of m.actions || []) {
                    if (a.type === 'reveal_hostiles') { a.npcs.forEach((n) => vis.set(n, true)); log.reveals++; }
                    else if (a.type === 'hint') log.hints++;
                    else assert.fail(`unhandled action ${a.type}`);
                }
            });
        }
    }
    function load() {
        const saved = timers ? timers.exportState() : undefined;
        listeners = {};
        fighting = false;
        foyer = false;
        window.gameState.globalVariables = globals;
        timers = new ScenarioTimerDispatcher(structuredClone({ timers: scenario.timers }), { saved });
        timers._executeSetGlobal = (u) => Object.entries(u).forEach(([k, v]) => set(k, v));
        timers._runActions = (t) => { log.glimpses += t.actions.filter((a) => a.type === 'glimpse').length; return []; };
    }
    const g = {
        globals, log, set, load,
        reload() { load(); fire('game_loaded'); },
        enterFoyer() { foyer = true; fire('room_entered:dd_foyer'); },
        /** Run the timers as if `ms` had passed (the default is past both delays). */
        wait(ms = 60000) { timers.update(Date.now() + ms); },
        shown: () => vis.get('dd_deep') ?? creature.behavior.initiallyHidden !== true,
        closed: () => talkClosedByScene(scenario, globals),
        check(shown, closed, what) {
            assert.equal(g.shown(), shown, `${what}: creature shown`);
            assert.equal(g.closed(), closed, `${what}: talk closed`);
        }
    };
    load();
    return g;
}
/** Up to the warning, the creature not yet in. */
function warned() {
    const g = game();
    g.set('tide_deep_due', true);
    g.wait(1000); // past the 500 ms warning, well short of the 20 s entry
    assert.equal(g.globals.tide_deep_warned, true);
    return g;
}
function arrived() {
    const g = warned();
    g.wait();
    assert.equal(g.globals.tide_deep_in, true);
    return g;
}

test('warned: one warning and one glimpse, talk open, nothing shown; after a reload it still comes, once out of a fight', () => {
    const g = warned();
    g.check(false, false, 'warned');
    assert.deepEqual([g.log.warnings, g.log.glimpses], [1, 1]);
    g.reload();
    g.enterFoyer();
    g.check(false, false, 'reloaded');
    fighting = true;
    g.wait();
    assert.equal(g.globals.tide_deep_in, false, 'held while the player fights');
    fighting = false;
    g.wait();
    g.check(true, true, 'in');
    assert.deepEqual([g.log.warnings, g.log.glimpses, g.log.clears], [1, 1, 0]);
});

test('in: shown and talk closed, and the same after a reload, from the hall or the foyer', () => {
    const g = arrived();
    g.check(true, true, 'in');
    assert.equal(g.globals.tide_deep_up, true);
    g.reload();
    g.check(true, true, 'reloaded in the hall');
    g.enterFoyer();
    g.check(true, true, 'in the foyer');
    assert.deepEqual([g.globals.tide_deep_up, g.log.clears, g.log.warnings, g.log.glimpses], [true, 0, 1, 1]);
});

test('knocked out: cleared once with one hint, talk opens, the body stays; the same after a reload', () => {
    const g = arrived();
    g.enterFoyer();
    g.set('tide_deep_down', true);
    g.check(true, false, 'down');
    assert.deepEqual([g.globals.tide_deep_clear, g.globals.tide_deep_up, g.log.clears, g.log.hints], [true, false, 1, 1]);
    g.reload();
    g.enterFoyer();
    g.wait();
    g.check(true, false, 'cleared, reloaded');
    assert.deepEqual([g.log.clears, g.log.hints, g.log.warnings, g.log.glimpses], [1, 1, 1, 1]);
});

test('down but not cleared (saved between the two): a reload clears it once and talk opens', () => {
    const g = arrived();
    g.enterFoyer();
    g.globals.tide_deep_down = true; // stored with no change event
    g.check(true, true, 'down, not cleared');
    g.reload();
    g.check(true, false, 'reloaded');
    g.enterFoyer();
    g.check(true, false, 'in the foyer');
    assert.deepEqual([g.globals.tide_deep_clear, g.globals.tide_deep_up, g.log.clears], [true, false, 1]);
});

test('finale opened while it is up: cleared once, hidden, talk open; still so after a reload', () => {
    const g = arrived();
    g.enterFoyer();
    g.set('tide_finale_open', true);
    g.check(false, false, 'finale');
    assert.deepEqual([g.globals.tide_deep_up, g.log.clears], [false, 1]);
    g.reload();
    g.enterFoyer();
    g.wait();
    g.check(false, false, 'reloaded');
    assert.deepEqual([g.log.clears, g.log.reveals > 0], [1, true]);
});

test('finale opened from the hall after a reload, foyer not loaded: it is hidden on the way in', () => {
    const g = arrived();
    g.reload();
    g.set('tide_finale_open', true);
    g.enterFoyer();
    g.check(false, false, 'foyer');
    assert.equal(g.log.clears, 1);
});

test('finale opened before it arrives (due or warned): it never comes, with or without a reload', () => {
    for (const [name, start] of [['due', () => { const g = game(); g.set('tide_deep_due', true); return g; }], ['warned', warned]]) {
        for (const reload of [false, true]) {
            const g = start();
            g.set('tide_finale_open', true);
            if (reload) g.reload();
            g.wait();
            g.wait();
            g.enterFoyer();
            g.check(false, false, `${name}, reload ${reload}`);
            assert.deepEqual([g.globals.tide_deep_in, g.log.reveals, g.log.glimpses], [false, 0, name === 'due' ? 0 : 1], name);
        }
    }
});
