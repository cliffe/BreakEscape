// ca12 slip scene: the real ScenarioTimerDispatcher over ca12's slip timers, the Julian slip mappings as a small host,
// and the reload windows (a to e) as data. A slip run (key not caught) sees Salma at the spare desk, Julian's call, then
// the scene release; a clean run never touches any of it.
// Run with: node --test test/js/ca12-slip-timers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const full = JSON.parse(readFileSync(join(root, 'scenarios/ca12_visitor_tailgater/scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));
const npcs = Object.fromEntries(full.rooms.training_room.npcs.map((n) => [n.id, n]));
const jul = npcs.kit_julian_sallow.eventMappings;
const salma = npcs.ca12d_v1.eventMappings;

const listeners = new Map();
const bus = {
    on(e, h) { (listeners.get(e) || listeners.set(e, []).get(e)).push(h); },
    off() {},
    emit(e, p) { for (const h of listeners.get(e) || []) h(p); }
};
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: bus };
const applyUrl = dataUrl('export function applyActions() { return []; }');
const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const SLIP_TIMERS = ['kit_ca12_t_slip_arrive', 'kit_ca12_t_slip', 'kit_ca12_t_release'];
const make = (caught, only = SLIP_TIMERS) => {
    listeners.clear();
    const gv = { ...full.globalVariables, kit_key_caught: caught };
    window.gameState.globalVariables = gv;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: full.timers.filter((t) => only.includes(t.id)) }, {}));
    const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
    const t0 = Date.now();
    return { gv, set, at: (ms) => quiet(() => d.update(t0 + ms)) };
};
const evalCond = (c, gv, value, data) => !c || new Function('globalVars', 'value', 'data', `return (${c});`)(gv, value, data);

test('arrival backstop: a Salma who never arrives is written off at out + 40 s', () => {
    const m = make(false, ['kit_ca12_t_slip_arrive']);
    m.set('kit_ca12_out', true); m.at(0);
    m.at(35000);
    assert.equal(m.gv.kit_ca12_slip_gone, false);
    m.at(45000);
    assert.equal(m.gv.kit_ca12_slip_gone, true);
});

test('arrival backstop does nothing once she is there', () => {
    const m = make(false, ['kit_ca12_t_slip_arrive']);
    m.set('kit_ca12_out', true); m.at(0);
    m.set('kit_ca12_slip_there', true);
    m.at(60000);
    assert.equal(m.gv.kit_ca12_slip_gone, false);
});

test('stay backstop: not before 60 s, written off after the delay and idle spell, never once talked', () => {
    const m = make(false, ['kit_ca12_t_slip']);
    m.set('kit_ca12_slip_there', true); m.at(0);
    m.at(50000);
    assert.equal(m.gv.kit_ca12_slip_gone, false);
    m.at(200000);
    assert.equal(m.gv.kit_ca12_slip_gone, true);
    const t = make(false, ['kit_ca12_t_slip']);
    t.set('kit_ca12_slip_there', true); t.at(0);
    t.set('kit_ca12_slip_talked', true);
    t.at(200000);
    assert.equal(t.gv.kit_ca12_slip_gone, false, 'a talked scene is not written off by the timer');
    const def = full.timers.find((x) => x.id === 'kit_ca12_t_slip');
    assert.equal(def.idleMaxWaitMs, 30000);
});

test('release backstop: out + 150 s sets the scene going whatever else happened', () => {
    const m = make(false, ['kit_ca12_t_release']);
    m.set('kit_ca12_out', true); m.at(0);
    m.at(140000);
    assert.equal(m.gv.kit_ca12_scene_go, false);
    m.at(160000);
    assert.equal(m.gv.kit_ca12_scene_go, true);
    assert.equal(m.gv.kit_ca12_slip_gone, true);
});

test('a clean run (key caught): no slip timer writes anything', () => {
    const m = make(true);
    m.set('kit_ca12_out', true); m.set('kit_ca12_slip_there', true); m.at(0);
    m.at(400000);
    assert.equal(m.gv.kit_ca12_slip_gone, false);
    assert.equal(m.gv.kit_ca12_scene_go, false);
});

test('the old out-driven timers now start on scene_go, not out', () => {
    for (const id of ['kit_ca12_t_return', 'kit_ca12_t_done']) assert.equal(full.timers.find((t) => t.id === id).startOnGlobal, 'kit_ca12_scene_go', id);
});

// A small host for Julian's mappings: fires them on a change of a global, keeps onceOnly, applies setGlobal at once.
const host = (gv) => {
    const used = new Set();
    const log = [];
    const fire = (pattern, payload) => jul.forEach((map, i) => {
        if (map.eventPattern !== pattern) return;
        if (map.onceOnly && used.has(i)) return;
        if (!evalCond(map.condition, gv, payload.value, payload)) return;
        if (map.onceOnly) used.add(i);
        log.push(i);
        for (const [k, v] of Object.entries(map.setGlobal || {})) change(k, v);
    });
    const change = (k, v) => { gv[k] = v; fire(`global_variable_changed:${k}`, { value: v }); };
    return { fire, change, log, used };
};

test('slip chain: arrival, talk and release run in order and scene_go is set once', () => {
    const gv = { ...full.globalVariables, kit_key_caught: false, kit_ca12_out: true };
    const h = host(gv);
    h.fire('npc_arrived:ca12d_v1', { owner: 'walk' });
    assert.equal(gv.kit_ca12_slip_there, true);
    assert.ok(h.log.includes(7) && h.log.includes(8), 'walk and call mappings fire');
    assert.equal(gv.kit_ca12_called, true);
    h.change('kit_ca12_slip_talked', true);
    assert.equal(gv.kit_ca12_slip_gone, true);
    assert.equal(gv.kit_ca12_scene_go, true);
    assert.deepEqual(h.log.filter((i) => i === 11), [11]);
    h.change('kit_ca12_slip_gone', true); // a repeat write does not release twice
    assert.deepEqual(h.log.filter((i) => i === 11), [11]);
});

test('clean chain: out sets scene_go at once and no slip mapping fires', () => {
    const gv = { ...full.globalVariables, kit_key_caught: true };
    const h = host(gv);
    h.change('kit_ca12_out', true);
    assert.equal(gv.kit_ca12_scene_go, true);
    h.fire('npc_arrived:ca12d_v1', { owner: 'walk' });
    assert.equal(gv.kit_ca12_slip_there, false);
    assert.ok(h.log.includes(12));
    assert.deepEqual(h.log.filter((i) => [6, 7, 8, 10, 11, 13, 14].includes(i)), [], 'no slip mapping fired');
});

// Reload windows: the mappings that fire on game_loaded for a saved state.
const reload = (state) => {
    const gv = { ...full.globalVariables, kit_key_caught: false, ...state };
    const fired = [];
    for (const [who, ms] of [['julian', jul], ['salma', salma]]) {
        ms.forEach((m, i) => {
            if (m.eventPattern !== 'game_loaded') return;
            if (!/kit_ca12_slip_|kit_ca12_called/.test(m.condition || '')) return;
            if (evalCond(m.condition, gv)) fired.push(`${who}:${i}`);
        });
    }
    return fired.map((s) => s.replace(/:\d+$/, (x) => x)).join(',');
};
const who = (s) => s.split(',').filter(Boolean).map((x) => x.split(':')[0]);

test('reload a: out, Salma not yet there: nothing slip-related re-arms', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true })), []);
});
test('reload b: Salma there, not called: Julian calls again and Salma is put back at the desk', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true })).sort(), ['julian', 'salma']);
});
test('reload c: called but not talked: only the Salma desk re-arm fires (the call is not repeated)', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_called: true })), ['salma']);
});
test('reload d: talked, not gone: Julian writes slip_gone again and Salma walks out', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_called: true, kit_ca12_slip_talked: true })).sort(), ['julian', 'salma']);
});
test('reload e: gone but no scene_go: Julian re-sends scene_go', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_slip_talked: true, kit_ca12_slip_gone: true })), ['julian', 'salma']);
    assert.ok(reload({ kit_ca12_out: true, kit_ca12_slip_gone: true }).includes('julian'));
    assert.equal(reload({ kit_ca12_out: true, kit_ca12_slip_gone: true, kit_ca12_scene_go: true }), '');
});
test('a caught run reloads nothing from the slip scene', () => {
    assert.equal(reload({ kit_key_caught: true, kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_slip_talked: true }), '');
});
