// m09 E0 engine probe (no engine change). Pins the four engine behaviours m09's wipe race leans on, in the
// shapes the host scenario test_phone_call_notes carries (timer probe_wipe, objects probe_reveal, probe_lead,
// probe_variants, ink knot probe_batch):
//   E0-1 a startOnGlobal timer with cancelOnGlobal, showCountdown, label, setGlobal and actions: dormant (no HUD)
//        before the start global, runs after it, a cancel stops it, nought sets the miss global and runs its
//        hint, and a reload mid-count resumes from the saved run time (exportState).
//   E0-2 an ink `#set_global:name:true` tag writes the boolean true, which revealOnGlobal needs (=== true).
//   E0-3 five ordered triggerOnInteract actions with per-action conditions: three hints, a give_item, a set_global.
//   E0-4 observationVariants: the first matching variant wins.
// Run with: node test/js/m09-e0-engine-probe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const stub = (src) => `'${dataUrl(src)}'`;

// A small event bus the modules can subscribe to
const handlers = {};
globalThis.window = {
    gameState: { globalVariables: {} },
    lockRef: (item) => item?.opens_lock,
    eventDispatcher: {
        on: (e, h) => { (handlers[e] = handlers[e] || []).push(h); },
        off() {},
        emit: (e, p) => { for (const h of handlers[e] || []) h(p); }
    }
};
const setGlobal = (name, value) => {
    const old = window.gameState.globalVariables[name];
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { name, value, oldValue: old });
};
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

// The host scenario's own entries (read from the file, so the test follows it)
const erb = readFileSync(join(here, '../../scenarios/test_phone_call_notes/scenario.json.erb'), 'utf8');
const scenario = JSON.parse(erb);
const objects = scenario.rooms.test_room.objects;
const objectById = (id) => objects.find(o => o.id === id);

// ---- modules ------------------------------------------------------------------------------------------------
await import(join(js, 'utils/global-condition.js'));   // publishes window.evaluateActionCondition
const { resolveObjectField } = await import(dataUrl(readFileSync(join(js, 'utils/conditional-text.js'), 'utf8').replace("'./parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`)));

const applied = [];
const dispatcherSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`)
    .split("'../systems/apply-actions.js'").join(stub('export function applyActions(a, o) { (globalThis.__applied = globalThis.__applied || []).push({ a, o }); return []; }'));
const { ScenarioTimerDispatcher } = await import(dataUrl(dispatcherSrc));
const { ScenarioTimerUI } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8')
    .split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`)
    .split("'../utils/display-dashes.js'").join(stub('export const displayDashes = (s) => s;'))));

const hud = () => {
    globalThis.document = { getElementById: () => null, createElement: () => ({ style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} }), body: { appendChild() {} } };
    const ui = new ScenarioTimerUI(null, scenario);
    clearInterval(ui.tickInterval);
    return ui;
};

// ---- E0-1 ---------------------------------------------------------------------------------------------------
const timer = scenario.timers.find(t => t.id === 'probe_wipe');

test('E0-1: the host timer carries the shape m09 needs', () => {
    assert.equal(timer.startOnGlobal, 'probe_start');
    assert.equal(timer.cancelOnGlobal, 'probe_cancel');
    assert.equal(timer.showCountdown, true);
    assert.ok(timer.label);
    assert.deepEqual(timer.setGlobal, { probe_miss: true });
    assert.equal(timer.actions[0].type, 'hint');
});

test('E0-1: dormant before the start global (no HUD), HUD and count after it, fires at nought', () => {
    window.gameState.globalVariables = { probe_start: false, probe_cancel: false, probe_miss: false };
    globalThis.__applied = [];
    const d = quiet(() => new ScenarioTimerDispatcher(scenario));
    window.scenarioTimerDispatcher = d;
    const ui = hud();
    const t0 = d.startTime;
    quiet(() => d.update(t0 + timer.delayMs * 2));                       // long past the delay, never started
    assert.equal(window.gameState.globalVariables.probe_miss, false, 'a dormant timer never fires');
    assert.equal(ui._getPendingTimers().length, 0, 'no HUD before the start global');

    quiet(() => setGlobal('probe_start', true));
    assert.equal(typeof d.getTimerStartTime(timer), 'number', 'start global starts the count');
    assert.equal(ui._getPendingTimers().map(t => t.id).join(), 'probe_wipe', 'HUD shows after the start global');
    assert.equal(ui._getPendingTimers()[0].label, timer.label);

    const startedAt = d.getTimerStartTime(timer);
    quiet(() => d.update(startedAt + timer.delayMs - 1000));
    assert.equal(window.gameState.globalVariables.probe_miss, false, 'not yet');
    quiet(() => d.update(startedAt + timer.delayMs + 1));
    assert.equal(window.gameState.globalVariables.probe_miss, true, 'nought sets the miss global');
    assert.equal(globalThis.__applied.length, 1, 'the timer actions ran once');
    assert.equal(globalThis.__applied[0].a[0].type, 'hint');
    assert.equal(globalThis.__applied[0].o.source, 'timer:probe_wipe');
    assert.equal(ui._getPendingTimers().length, 0, 'HUD gone once fired');
    quiet(() => d.update(startedAt + timer.delayMs * 5));
    assert.equal(globalThis.__applied.length, 1, 'one shot');
    d.destroy();
});

test('E0-1: cancelOnGlobal stops a running count and the HUD', () => {
    window.gameState.globalVariables = { probe_start: false, probe_cancel: false, probe_miss: false };
    globalThis.__applied = [];
    const d = quiet(() => new ScenarioTimerDispatcher(scenario));
    window.scenarioTimerDispatcher = d;
    const ui = hud();
    quiet(() => setGlobal('probe_start', true));
    const startedAt = d.getTimerStartTime(timer);
    assert.equal(ui._getPendingTimers().length, 1);
    quiet(() => setGlobal('probe_cancel', true));
    assert.ok(d.isDone('probe_wipe'));
    assert.equal(ui._getPendingTimers().length, 0, 'HUD gone on cancel');
    quiet(() => d.update(startedAt + timer.delayMs * 5));
    assert.equal(window.gameState.globalVariables.probe_miss, false, 'a cancelled timer never sets the miss');
    assert.equal(globalThis.__applied.length, 0);
    d.destroy();
});

test('E0-1: a reload mid-count resumes from the saved run time; a saved fired or cancelled timer stays done', () => {
    window.gameState.globalVariables = { probe_start: false, probe_cancel: false, probe_miss: false };
    globalThis.__applied = [];
    const d = quiet(() => new ScenarioTimerDispatcher(scenario));
    quiet(() => setGlobal('probe_start', true));
    const ranFor = 10000;
    const saved = d.exportState(d.getTimerStartTime(timer) + ranFor);
    assert.equal(saved.started.probe_wipe, ranFor, 'exportState records the run time');
    d.destroy();

    // The reload: the start global is already true; the new dispatcher is built from the saved block
    const reloadNow = Date.now();
    const r = quiet(() => new ScenarioTimerDispatcher(scenario, { saved }));
    const resumedAt = r.getTimerStartTime(timer);
    assert.ok(Math.abs((reloadNow - resumedAt) - ranFor) < 500, `resumed ~${ranFor} ms into the count, not from nought`);
    quiet(() => r.update(resumedAt + timer.delayMs - ranFor - 1000));
    assert.equal(window.gameState.globalVariables.probe_miss, false);
    quiet(() => r.update(resumedAt + timer.delayMs + 1));
    assert.equal(window.gameState.globalVariables.probe_miss, true, 'fires after the remainder, not a full delay');
    const done = r.exportState();
    assert.deepEqual(done.fired, ['probe_wipe']);
    r.destroy();

    const again = quiet(() => new ScenarioTimerDispatcher(scenario, { saved: done }));
    assert.ok(again.isDone('probe_wipe'), 'a fired timer is not restarted by a reload');
    again.destroy();
});

// ---- E0-2 ---------------------------------------------------------------------------------------------------
test('E0-2: an ink #set_global:name:true tag writes the boolean true, so revealOnGlobal (=== true) reveals', async () => {
    const reveal = objectById('probe_reveal');
    assert.equal(reveal.revealOnGlobal, 'probe_ink');
    const roomsSrc = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    assert.match(roomsSrc, /function isGlobalTrue\(name\) \{\s*return window\.gameState\?\.globalVariables\?\.\[name\] === true;/, 'strict true test');

    const chat = readFileSync(join(js, 'minigames/helpers/chat-helpers.js'), 'utf8')
        .split("'../../utils/room-display-name.js'").join(stub('export const getRoomDisplayName = (s) => s;'))
        .split("'../../utils/portrait-variants.js'").join(stub('export const parsePortraitTag = () => null;'))
        .split("'../../systems/combat-input.js'").join(stub('export const hostileTurnMessage = () => "";'));
    const { processGameActionTags } = await import(dataUrl(chat));
    window.NPCGameBridge = {};
    window.gameState.globalVariables = { probe_ink: false };
    const seen = [];
    window.eventDispatcher.on('global_variable_changed:probe_ink', (p) => seen.push(p));
    await quiet(() => processGameActionTags(['set_global:probe_ink:true'], null));
    assert.strictEqual(window.gameState.globalVariables.probe_ink, true, 'a boolean, not the string "true"');
    assert.strictEqual(seen[0]?.value, true, 'the reveal event carries the boolean too');
});

// ---- E0-3 ---------------------------------------------------------------------------------------------------
const applyActionsSrc = readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(stub('export const displayDashes = (s) => s;'))
    .split("'../utils/escape-html.js'").join(stub('export const escapeHtml = (s) => String(s == null ? "" : s);'))
    .split("'../utils/author-html.js'").join(stub('export const authorHtml = (s) => String(s == null ? "" : s);'))
    .split("'../utils/conditional-text.js'").join(stub('export const resolveObjectField = (o, k) => o && o[k];'))
    .split("'./global-writer.js'").join(stub('export function writeGlobal(k, v) { window.gameState.globalVariables[k] = v; (globalThis.__writes = globalThis.__writes || []).push([k, v]); }'))
    .split("'./social-intel.js'").join(stub('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }'));
const { applyActions } = await import(dataUrl(applyActionsSrc));

const click = async (globals) => {
    window.gameState.globalVariables = { ...globals };
    const toasts = []; const given = [];
    globalThis.__writes = [];
    window.gameAlert = (msg) => toasts.push(msg);
    window.addToInventory = (sprite) => { given.push(sprite.scenarioData?.id); return Promise.resolve({ ok: true, reason: 'added' }); };
    const lead = objectById('probe_lead');
    await quiet(() => applyActions(lead.triggerOnInteract, { source: 'object_interact', objectId: lead.id, objectData: lead }));
    return { toasts, given, writes: globalThis.__writes };
};

test('E0-3: the lead has five ordered actions (three hints, give_item, set_global), each with a condition', () => {
    const list = objectById('probe_lead').triggerOnInteract;
    assert.deepEqual(list.map(a => a.type), ['hint', 'hint', 'hint', 'give_item', 'set_global']);
    assert.ok(list.every(a => typeof a.condition === 'string'));
});

test('E0-3: first click shows the cut hint, gives the item and sets the global', async () => {
    const r = await click({ probe_cut: false, probe_miss: false });
    assert.deepEqual(r.toasts, ['You cut the lead.']);
    assert.deepEqual(r.given, ['probe_cutting']);
    assert.deepEqual(r.writes, [['probe_cut', true]]);
});

test('E0-3: a click after a cut shows only the "already" hint, no item, no write', async () => {
    const r = await click({ probe_cut: true, probe_miss: false });
    assert.deepEqual(r.toasts, ['Already cut: the lead is spent.']);
    assert.deepEqual(r.given, []);
    assert.deepEqual(r.writes, []);
});

test('E0-3: a click after the miss shows only the "dead" hint and sets nothing, with or without a cut', async () => {
    for (const cut of [false, true]) {
        const r = await click({ probe_cut: cut, probe_miss: true });
        assert.deepEqual(r.toasts, ['Already wiped: the lead is dead.'], `cut=${cut}`);
        assert.deepEqual(r.given, []);
        assert.deepEqual(r.writes, []);
    }
});

// ---- E0-4 ---------------------------------------------------------------------------------------------------
test('E0-4: observationVariants: first match wins; the miss variant listed first beats a later one', () => {
    const o = objectById('probe_variants');
    assert.equal(o.observationVariants[0].condition, 'globalVars.probe_miss');
    const text = (g) => resolveObjectField(o, 'observations', null, g);
    assert.equal(text({}), 'Probe default text.');
    assert.equal(text({ probe_cut: true }), 'Probe cut text.');
    assert.equal(text({ probe_miss: true }), 'Probe miss text.');
    assert.equal(text({ probe_cut: true, probe_miss: true }), 'Probe miss text.', 'both true: the first listed wins');
});
