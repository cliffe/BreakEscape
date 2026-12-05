// ca16 R5 C16 (engine review m4): run the real ScenarioTimerDispatcher over ca16's real desk-beat
// timers, and check the copier bins and the ending-check pointer behave as designed.
// Run with: node --test test/js/ca16-r5-c16-timers-copier.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const load = (p) => JSON.parse(readFileSync(join(root, p), 'utf8').replace(/<%[\s\S]*?%>/g, ''));
const full = load('scenarios/ca16_insider_risk/scenario.json.erb');

const listeners = new Map();
const bus = {
    on(e, h) { (listeners.get(e) || listeners.set(e, []).get(e)).push(h); },
    off() {},
    emit(e, p) { for (const h of listeners.get(e) || []) h(p); }
};
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: bus };
const hints = [];
const applyUrl = dataUrl('export function applyActions(a) { for (const x of a) globalThis.__hints.push(x.message); return []; }');
globalThis.__hints = hints;
const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const ids = ['ca16_w1_t_cap', 'ca16_w1_t_warn1', 'ca16_w1_t_warn2'];
const make = () => {
    listeners.clear(); hints.length = 0;
    const gv = { ...full.globalVariables };
    window.gameState.globalVariables = gv;
    const timers = full.timers || full.scenarioTimers || full.timedMessages;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: timers.filter((t) => ids.includes(t.id)) }));
    const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
    return { d, gv, set, tick: (ms) => quiet(() => d.update(Date.now() + ms)) };
};

test('200 s with the desk beat on but the open-plan office never entered fires nothing', () => {
    const { d, set, tick, gv } = make();
    set('ca16_w1_on', true);
    tick(200000);
    assert.deepEqual([...d.firedTimers], []);
    assert.equal(hints.length, 0);
    assert.equal(gv.ca16_w1_placed, false);
});

test('once the player has entered open_plan (ca16_w1_seen) the clock runs: both warnings and the cap fire', () => {
    const { d, set, tick, gv } = make();
    set('ca16_w1_on', true);
    set('ca16_w1_seen', true);
    const t0 = Date.now();
    quiet(() => { d.update(t0 + 125000); });
    assert.equal(hints.length, 1);
    assert.match(hints[0], /heading off soon/);
    quiet(() => { d.update(t0 + 145000); });
    assert.match(hints.at(-1), /Last chance/);
    quiet(() => { d.update(t0 + 155000); });
    assert.equal(gv.ca16_w1_placed, true, 'the cap marks the items placed');
});

test('placing everything before 140 s cancels the last-chance toast', () => {
    const { d, set, gv } = make();
    set('ca16_w1_seen', true);
    set('ca16_w1_placed', true);
    quiet(() => { d.update(Date.now() + 145000); });
    assert.ok(!hints.some((h) => /Last chance/.test(h)));
    assert.ok(d._cancelledTimers.has('ca16_w1_t_warn2'));
    assert.equal(gv.ca16_w1_done, false);
});

test('both confidential bins raise one outcome: the same global, no hint, one completion line', () => {
    const maps = full.rooms.training_room.npcs[0].eventMappings.filter((m) => m.eventPattern === 'item_dropped:ca16_client_list' && /ca16_(copier_bin|conf_waste)/.test(m.condition));
    assert.equal(maps.length, 2);
    for (const m of maps) {
        assert.equal(m.setGlobal.ca16_list_to, 'waste');
        assert.equal(m.actions, undefined, 'no hint beside the Task Complete toast');
    }
    const task = full.objectives.flatMap((a) => a.tasks || []).find((t) => t.taskId === 'deal_with_printout');
    assert.match(task.completionText, /Nobody walking past can read it now/);
});

// ending-check: "Keep looking around" toast only on a first, real choice.
const ecSrc = readFileSync(join(js, 'systems/ending-check.js'), 'utf8');
test('ending-check raises the keep-looking pointer only when not a re-ask and not for a vanished overlay', () => {
    assert.match(ecSrc, /if \(!reask && !overlayVanished\) try \{\s*win\(\)\?\.gameAlert\?\.\(CA_KEEP_HINT/);
    assert.match(ecSrc, /overlayVanished = true;\s*finishOpen\(false\);\s*overlayVanished = false;/);
});
