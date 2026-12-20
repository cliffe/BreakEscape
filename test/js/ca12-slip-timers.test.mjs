// ca12 slip scene: the real ScenarioTimerDispatcher over ca12's slip timers, the Julian slip mappings as a small host,
// and the reload windows (a to e) as data. A slip run (key not caught) sees Salma at the spare desk, Julian's call, then
// the scene release; a clean run never touches any of it.
// Run with: node --test test/js/ca12-slip-timers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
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
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);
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
test('reload b: Salma there, not called: Julian walks to the spare desk and calls again, and Salma is put back at the desk', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true })).sort(), ['julian', 'julian', 'salma']);
});
test('reload c: called but not talked: Julian walks back to the spare desk and Salma is re-seated (the call is not repeated)', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_called: true })).sort(), ['julian', 'salma']);
});
test('reload d: talked, not gone: Julian writes slip_gone again and Salma walks out', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_called: true, kit_ca12_slip_talked: true })).sort(), ['julian', 'salma']);
});
test('reload e: gone but no scene_go: Julian re-sends scene_go', () => {
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_slip_talked: true, kit_ca12_slip_gone: true })), ['julian', 'salma']);
    assert.ok(reload({ kit_ca12_out: true, kit_ca12_slip_gone: true }).includes('julian'));
    // Julian has nothing to re-send; Salma's lost-scene walk-out row fires and is a no-op when she is already hidden.
    assert.deepEqual(who(reload({ kit_ca12_out: true, kit_ca12_slip_gone: true, kit_ca12_scene_go: true })), ['salma']);
});
test('a caught run reloads nothing from the slip scene', () => {
    assert.equal(reload({ kit_key_caught: true, kit_ca12_out: true, kit_ca12_slip_there: true, kit_ca12_slip_talked: true }), '');
});

// ---------------------------------------------------------------------------------------------------------------
// Whole-scene simulation: the real timer dispatcher plus Julian, Salma and Thandiwe's mappings on a virtual clock,
// a player who never touches anything unless a case says so, and a reload (game_loaded with the saved globals,
// once-only keys and timer state) at each window. Every case must end at kit_ca12_done with the scene released and
// Salma gone from the spare desk. Delayed mapping effects still pending at the reload are lost, as on a real reload.
// ---------------------------------------------------------------------------------------------------------------
const SIM_TIMERS = full.timers.filter((t) => t.id.startsWith('kit_ca12_'));
const SIM_NPCS = [['julian', jul], ['salma', salma], ['thandiwe', npcs.kit_thandiwe_moyo.eventMappings]];
let vnow = 1e12;
const withClock = (fn) => { const real = Date.now; Date.now = () => vnow; try { return fn(); } finally { Date.now = real; } };
const WALK_IN_MS = 6000;
const WALK_OUT_MS = 4000;

function world(init, carry = {}) {
    listeners.clear();
    const gv = { ...full.globalVariables, kit_key_caught: false, ...init };
    window.gameState.globalVariables = gv;
    const w = { gv, used: carry.used || new Set(), salma: carry.salma || { visible: false }, queue: [], acts: [] };
    w.dispatcher = quiet(() => new ScenarioTimerDispatcher({ timers: SIM_TIMERS }, carry.saved ? { saved: carry.saved } : {}));
    const later = (ms, fn) => w.queue.push({ at: vnow + ms, fn });
    const set = (k, v) => { const old = gv[k]; gv[k] = v; bus.emit(`global_variable_changed:${k}`, { varName: k, oldValue: old, value: v }); };
    const run = (who, i, m) => {
        const note = (kind) => w.acts.push({ who, i, kind, at: vnow });
        later(m.delayMs || 0, () => {
            if (m.bark) note('bark');
            if (m.patrolOverride) note('patrol');
            for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
            if (who !== 'salma') return;
            if (m.walkIn && !w.salma.visible) {
                note('walkIn');
                later(WALK_IN_MS, () => { w.salma.visible = true; bus.emit('npc_arrived:ca12d_v1', { owner: 'walk' }); });
            }
            if (m.walkOut && w.salma.visible) { // a walkOut on a hidden NPC does nothing
                note('walkOut');
                later(WALK_OUT_MS, () => { w.salma.visible = false; });
            }
        });
    };
    const patterns = new Set(SIM_NPCS.flatMap(([, ms]) => ms.map((m) => m.eventPattern)));
    for (const pattern of patterns) {
        bus.on(pattern, (payload = {}) => SIM_NPCS.forEach(([who, ms]) => ms.forEach((m, i) => {
            if (m.eventPattern !== pattern) return;
            const key = `${who}:${i}`;
            if (m.onceOnly && w.used.has(key)) return;
            if (!evalCond(m.condition, gv, payload.value, payload)) return;
            if (m.onceOnly) w.used.add(key);
            run(who, i, m);
        })));
    }
    w.set = set;
    w.advance = (ms) => withClock(() => {
        for (let t = 0; t < ms; t += 100) {
            vnow += 100;
            const due = () => w.queue.filter((q) => q.at <= vnow).sort((a, b) => a.at - b.at);
            for (let d = due(); d.length; d = due()) {
                w.queue = w.queue.filter((q) => !d.includes(q));
                d.forEach((q) => quiet(q.fn));
            }
            quiet(() => w.dispatcher.update(vnow));
        }
    });
    w.until = (pred, limit = 400000) => { for (let t = 0; !pred() && t < limit; t += 100) w.advance(100); assert.ok(pred(), 'condition reached'); };
    w.reload = () => withClock(() => {
        const next = world({ ...gv }, { saved: w.dispatcher.exportState(vnow), used: new Set(w.used), salma: { ...w.salma } });
        quiet(() => bus.emit('game_loaded', {}));
        return next;
    });
    return w;
}
const startSlip = () => withClock(() => { const w = world({}); w.set('kit_ca12_out', true); return w; });
const finish = (w, label) => {
    w.until(() => w.gv.kit_ca12_done === true, 700000);
    assert.equal(w.gv.kit_ca12_scene_go, true, `${label}: scene released`);
    assert.equal(w.salma.visible, false, `${label}: Salma has left the spare desk`);
    return w;
};
const count = (w, who, kind) => w.acts.filter((a) => a.who === who && a.kind === kind).length;

test('sim: an untouched slip run reaches done with Salma gone', () => {
    const w = startSlip();
    w.until(() => w.salma.visible);
    assert.equal(w.gv.kit_ca12_slip_there, true);
    finish(w, 'untouched');
    assert.equal(count(w, 'julian', 'bark'), 1);
});

test('sim reload a: before she arrives, nothing re-arms and the arrival backstop still releases the scene', () => {
    const w = startSlip();
    w.advance(3000);
    assert.equal(w.salma.visible, false);
    const r = w.reload();
    r.advance(3000);
    assert.equal(r.acts.length, 0, 'nothing re-armed');
    finish(r, 'a');
    assert.equal(r.gv.kit_ca12_slip_there, false);
});

test('sim reload b: after she sits, before the bark: Salma is put back and Julian calls once', () => {
    const w = startSlip();
    w.until(() => w.salma.visible);
    w.advance(500);
    assert.equal(w.gv.kit_ca12_called, false);
    const r = w.reload();
    finish(r, 'b');
    assert.equal(count(r, 'julian', 'bark'), 1);
    // Two walks: back to the spare desk after the reload, then up and clear of the sofa once the visitor is gone.
    assert.equal(count(r, 'julian', 'patrol'), 2, 'Julian is sent back to the spare desk after the reload, then clear of the sofa');
    r.until(() => r.acts.some((a) => a.who === 'julian' && a.kind === 'bark'));
    const r2 = r.reload();
    finish(r2, 'b again');
    assert.equal(count(r2, 'julian', 'bark'), 0, 'the reload copy is onceOnly, so a later reload never barks twice');
});

test('sim reload b2: after the bark: no second bark, still reaches done', () => {
    const w = startSlip();
    w.until(() => w.gv.kit_ca12_called === true);
    const r = w.reload();
    finish(r, 'b2');
    assert.equal(count(r, 'julian', 'bark'), 0);
    assert.equal(count(r, 'julian', 'patrol'), 2, 'Julian still walks to the spare desk after the reload, then clear of the sofa');
    const r2 = r.reload();
    finish(r2, 'b2 again');
    assert.equal(count(r2, 'julian', 'bark'), 0, 'called is set, so a second reload never barks');
});

test('sim reload b3: two reloads inside the pre-bark window lose the bark (accepted) but still reach done', () => {
    const w = startSlip();
    w.until(() => w.salma.visible);
    w.advance(500);
    const r = w.reload();
    r.advance(1000);
    const r2 = r.reload();
    finish(r2, 'b3');
    assert.equal(count(r2, 'julian', 'bark'), 0);
});

test('sim reload c: talked, Salma not yet gone: slip_gone is rewritten and she walks out', () => {
    const w = startSlip();
    w.until(() => w.gv.kit_ca12_called === true);
    w.set('kit_ca12_slip_talked', true);
    w.advance(2000);
    assert.notEqual(w.gv.kit_ca12_slip_gone, true);
    const r = w.reload();
    finish(r, 'c');
    assert.equal(count(r, 'salma', 'walkOut'), 1);
});

test('sim reload d: gone written, scene_go not yet: scene_go is rewritten on load', () => {
    const w = startSlip();
    w.until(() => w.gv.kit_ca12_called === true);
    w.set('kit_ca12_slip_talked', true);
    w.until(() => w.gv.kit_ca12_slip_gone === true);
    assert.notEqual(w.gv.kit_ca12_scene_go, true);
    const r = w.reload();
    finish(r, 'd');
});

test('sim reload e: after scene_go: nothing re-arms and the usual tail ends it', () => {
    const w = startSlip();
    w.until(() => w.gv.kit_ca12_called === true);
    w.set('kit_ca12_slip_talked', true);
    w.until(() => w.gv.kit_ca12_scene_go === true);
    w.advance(5000);
    const r = w.reload();
    finish(r, 'e');
    assert.equal(r.acts.filter((a) => a.who === 'julian' && a.kind === 'bark').length, 0);
});

test('sim lost scene: a reload inside the 500 ms after a timer-written slip_gone still walks Salma out', () => {
    const w = startSlip();
    w.until(() => w.gv.kit_ca12_called === true);
    w.until(() => w.gv.kit_ca12_slip_gone === true); // t_slip, never talked
    assert.equal(w.gv.kit_ca12_slip_talked, false);
    assert.equal(w.salma.visible, true, 'her walk-out was still pending');
    const r = w.reload();
    finish(r, 'lost scene');
    assert.equal(count(r, 'salma', 'walkOut'), 1);
});

test('sim clean run: a reload after out is saved but before scene_go still hands the usual scene back', () => {
    const w = withClock(() => world({ kit_key_caught: true, kit_ca12_out: true }));
    assert.equal(w.gv.kit_ca12_scene_go, false);
    const r = withClock(() => { quiet(() => bus.emit('game_loaded', {})); return w; });
    r.advance(2000);
    assert.equal(r.gv.kit_ca12_scene_go, true);
    r.until(() => r.gv.kit_ca12_done === true, 700000);
    assert.equal(r.acts.filter((a) => a.who === 'salma').length, 0, 'no slip scene on a clean run');
});

test('sim: a late arrival after the scene was written off does not rerun Julian\'s walk or bark', () => {
    const w = startSlip();
    w.until(() => w.gv.kit_ca12_slip_gone === true); // t_slip_arrive path would do the same; here Salma arrived, then was written off
    const before = w.acts.length;
    w.set('kit_ca12_slip_there', false);
    w.set('kit_ca12_slip_gone', true);
    bus.emit('npc_arrived:ca12d_v1', { owner: 'walk' });
    w.advance(8000);
    assert.equal(w.acts.slice(before).filter((a) => a.who === 'julian' && a.kind === 'bark').length, 0);
    assert.equal(w.gv.kit_ca12_slip_there, false);
});

test('the Watch the studio hint is for a caught run only; the slip run has Julian\'s call instead', () => {
    const jo = full.rooms.training_room.npcs.find((n) => n.id === 'ca12_jo');
    const m = jo.eventMappings.find((x) => JSON.stringify(x).includes('Watch the studio'));
    assert.ok(m && /kit_key_caught === true/.test(m.condition), m && m.condition);
});

test('Salma\'s mapping list: the slip rows are the tail, and the lost-scene reload row is the last', () => {
    const last = salma[salma.length - 1];
    assert.equal(last.eventPattern, 'game_loaded');
    assert.match(last.condition, /kit_ca12_slip_gone === true && globalVars\.kit_ca12_slip_talked !== true && globalVars\.kit_key_caught !== true$/);
    assert.ok(last.walkOut && !last.onceOnly);
});

test('Thandiwe stays away about 35 to 40 s: sofa dwell long enough, return fallback 10 s above it, done well after', () => {
    const sofa = Object.values(full.rooms).flatMap((r) => r.objects || []).find((o) => o.id === 'kit_sofa');
    assert.equal(sofa.affordance.useSeconds, 28);
    const ret = full.timers.find((t) => t.id === 'kit_ca12_t_return');
    const done = full.timers.find((t) => t.id === 'kit_ca12_t_done');
    assert.equal(ret.delayMs, 50000);
    assert.ok(done.delayMs >= ret.delayMs + 60000, 'done comes well after she sits');
});
