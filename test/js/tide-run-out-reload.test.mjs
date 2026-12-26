// Tide events slice 2: a reload at any point of "everyone runs out and comes back", over the rendered
// scenarios/test_tide_run_out mappings, with each condition read by the engine's own safeEvaluateCondition.
// What a reload restores (npc-walk.js): walkOut records the NPC hidden at the trigger, walkIn records them
// visible at the trigger; globals are saved. So each reload point is a set of globals plus who is hidden.
// Run with: node test/js/tide-run-out-reload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { safeEvaluateCondition } = await import(pathToFileURL(join(js, 'systems/npc-manager.js')).href);

const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const { scenario, error } = skip ? {} : renderScenario('test_tide_run_out');
if (!skip) assert.ok(scenario, `test_tide_run_out renders: ${error}`);
const npcs = skip ? [] : npcsOf(scenario);

const RUNNERS = ['tro_ann', 'tro_ben', 'tro_gus', 'tro_cora', 'tro_dan', 'tro_eve'];
const REPAIRS = ['game_loaded', 'room_entered:tro_hall'];
const mappingsOf = (id) => npcs.find((n) => n.id === id).eventMappings || [];

function holds(m, globals) {
    window.gameState = { globalVariables: globals };
    return !m.condition || safeEvaluateCondition(m.condition, {});
}
const kind = (m) => (m.walkIn ? 'walkIn' : m.walkOut ? 'walkOut' : 'other');
// The walks a repair event starts for one person, from these globals
const repairs = (id, event, globals) => mappingsOf(id).filter((m) => m.eventPattern === event && holds(m, globals)).map(kind);

const globalsFor = (set = {}, per = {}) => {
    const g = { ...scenario.globalVariables, ...set };
    for (const id of RUNNERS) for (const [k, v] of Object.entries(per)) g[`${id}_${k}`] = v;
    return g;
};
const IN = { tide_deep_in: true };
const CLEAR = { tide_deep_in: true, tide_deep_clear: true };

// name, globals, the walk every ordinary runner's repair starts, overrides per person
const STATES = () => [
    ['before', globalsFor(), []],
    ['mid-leave, delay not yet up (in, not fled)', globalsFor(IN), ['walkOut']],
    ['mid-leave (in, fled)', globalsFor(IN, { fled: true }), ['walkOut']],
    ['gone (in, fled)', globalsFor(IN, { fled: true }), ['walkOut']],
    ['mid-return (in, clear, fled)', globalsFor(CLEAR, { fled: true }), ['walkIn']],
    ['back (in, clear, fled false)', globalsFor(CLEAR), []],
    ['Dan down, others gone', { ...globalsFor(IN, { fled: true }), tro_dan_down: true, tro_dan_fled: false }, ['walkOut'], { tro_dan: [] }],
    ['Dan down, clear', { ...globalsFor(CLEAR, { fled: true }), tro_dan_down: true }, ['walkIn'], { tro_dan: [] }],
    ['Eve away, others gone', { ...globalsFor(IN, { fled: true }), tro_eve_away: true, tro_eve_fled: false }, ['walkOut'], { tro_eve: [] }],
    ['Eve away, clear', { ...globalsFor(CLEAR, { fled: true }), tro_eve_away: true }, ['walkIn'], { tro_eve: [] }],
];

test('reload: each repair event starts the right walk for the right people', { skip }, () => {
    for (const [name, globals, usual, per = {}] of STATES()) {
        for (const event of REPAIRS) {
            for (const id of RUNNERS) assert.deepEqual(repairs(id, event, globals), per[id] || usual, `${name}: ${event} for ${id}`);
        }
    }
});

test('repair walks use the stairs, and a repair walk-in reports arrival even if the NPC is already standing', { skip }, () => {
    for (const id of RUNNERS) {
        for (const event of REPAIRS) {
            const list = mappingsOf(id).filter((m) => m.eventPattern === event);
            assert.deepEqual(list.map(kind).sort(), ['walkIn', 'walkOut'], `${id} ${event}`);
            for (const m of list) {
                assert.equal(m.onceOnly, false, `${id} ${event}: repairs work on every reload`);
                assert.equal(m.bark, undefined, `${id} ${event}: no shout on a repair`);
                if (m.walkIn) assert.deepEqual([m.walkIn.from, m.walkIn.arriveIfPresent], ['tro_stairs', true]);
                else assert.equal(m.walkOut.to, 'tro_stairs');
            }
        }
    }
});

test('Fay, hidden by the story, has no tide or repair mappings', { skip }, () => {
    const list = mappingsOf('tro_fay');
    assert.deepEqual(list.map((m) => m.eventPattern), ['global_variable_changed:tro_fay_home']);
    assert.ok(!list.some((m) => m.walkIn), 'nothing brings Fay back');
});

// A small run of the mappings: setGlobal re-fires, walkOut hides, walkIn shows and reports arrival.
function world(globals, hidden = []) {
    const w = { g: { ...globals }, hidden: new Set(hidden) };
    w.fire = (event) => {
        for (const npc of npcs) {
            for (const m of npc.eventMappings || []) {
                if (m.eventPattern !== event || !holds(m, w.g)) continue;
                // (the scenario's own story mapping for Fay reads the event value, so it is not run here)
                if (npc.id === 'tro_fay') continue;
                for (const [k, v] of Object.entries(m.setGlobal || {})) w.set(k, v);
                if (m.walkOut) w.hidden.add(npc.id);
                if (m.walkIn) {
                    const wasHidden = w.hidden.delete(npc.id);
                    if (wasHidden || m.walkIn.arriveIfPresent) w.fire(`npc_arrived:${npc.id}`);
                }
            }
        }
    };
    w.set = (k, v) => {
        if (w.g[k] === v) return;
        w.g[k] = v;
        w.fire(`global_variable_changed:${k}`);
    };
    w.reload = () => REPAIRS.forEach((e) => w.fire(e));
    return w;
}

// After a reload from any saved point: creature up -> every able runner is hidden; clear -> nobody is left hidden
// (Fay aside, who stays as the story left them).
function check(w, label) {
    const up = w.g.tide_deep_in && !w.g.tide_deep_clear;
    for (const id of RUNNERS) {
        const excused = w.g[`${id}_down`] || w.g[`${id}_away`];
        if (up && !excused) assert.ok(w.hidden.has(id), `${label}: ${id} is shown while the creature is up`);
        if (w.g.tide_deep_clear) {
            assert.ok(!w.hidden.has(id), `${label}: ${id} is left hidden after the clear`);
            if (!excused) assert.equal(w.g[`${id}_fled`], false, `${label}: ${id}_fled is cleared on arrival`);
        }
    }
    assert.ok(w.hidden.has('tro_fay'), `${label}: Fay stays gone`);
}

test('reload at every saved point: nobody shown while the creature is up, nobody left hidden after the clear', { skip }, () => {
    const all = [...RUNNERS, 'tro_fay'];
    const home = { tro_fay_home: true };
    const g = (set, per) => ({ ...globalsFor(set, per), ...home });
    const points = [
        ['before', g(), ['tro_fay']],
        ['delay not yet up', g(IN), ['tro_fay']],
        ['mid-leave', { ...g(IN), tro_ben_fled: true, tro_ann_fled: true }, ['tro_fay', 'tro_ben', 'tro_ann']],
        ['gone', g(IN, { fled: true }), all],
        ['clear, delay not yet up (all still hidden)', g(CLEAR, { fled: true }), all],
        ['mid-return (some already recorded visible)', g(CLEAR, { fled: true }), ['tro_fay', 'tro_cora', 'tro_eve']],
        ['mid-return (all recorded visible, none arrived)', g(CLEAR, { fled: true }), ['tro_fay']],
        ['back', g(CLEAR), ['tro_fay']],
    ];
    for (const [name, globals, hidden] of points) {
        const w = world(globals, hidden);
        w.reload();
        check(w, `${name}, reload`);
        // then play on to the clear and reload once more
        if (!w.g.tide_deep_in) w.set('tide_deep_in', true);
        check(w, `${name}, let in`);
        w.set('tide_deep_clear', true);
        check(w, `${name}, clear`);
        w.reload();
        check(w, `${name}, second reload`);
    }
});

test('a whole run with Dan down and Eve away: they stay, everyone else goes and comes back', { skip }, () => {
    const w = world({ ...globalsFor(), tro_fay_home: true, tro_dan_down: true, tro_eve_away: true }, ['tro_fay']);
    w.set('tide_deep_in', true);
    assert.deepEqual([...w.hidden].sort(), ['tro_ann', 'tro_ben', 'tro_cora', 'tro_fay', 'tro_gus']);
    w.reload();
    check(w, 'gone');
    w.set('tide_deep_clear', true);
    assert.deepEqual([...w.hidden], ['tro_fay']);
    check(w, 'back');
});

test('the routine NPC: needs are held for every walk and resumed on arrival', { skip }, () => {
    const list = mappingsOf('tro_cora');
    const walks = list.filter((m) => m.walkIn || m.walkOut);
    assert.equal(walks.length, 6);
    for (const m of walks) assert.equal(m.needs, 'suspend', m.eventPattern);
    assert.equal(list.find((m) => m.eventPattern === 'npc_arrived:tro_cora' && m.setGlobal).needs, 'resume');
});
