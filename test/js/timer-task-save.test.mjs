// A timer whose complete_task the server has not confirmed is saved as still running, not fired:
// otherwise a dropped connection and a reload lose the task, and an ending built on it, for good.
// Run with: node test/js/timer-task-save.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = {
    gameState: { globalVariables: {} },
    lockRef: (item) => item?.opens_lock,
    eventDispatcher: { on() {}, off() {}, emit() {} }
};

const actionsUrl = dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`));
const { applyActions } = await import(actionsUrl);
const dispatcherSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${actionsUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dispatcherSrc));
// The real strict evaluator for action conditions (it publishes window.evaluateActionCondition)
await import(join(js, 'utils/global-condition.js'));


console.log = () => {}; console.warn = () => {};

const T0 = 1_000_000;
const DONE = { type: 'complete_task', taskId: 'last' };
const timer = (extra = {}) => ({ id: 'ending', startOnGlobal: 'opened', delayMs: 1000, actions: [DONE], ...extra });

// objectivesManager as the dispatcher sees it: completeTask marks the task and the test settles it
function objectives() {
    const om = { taskIndex: { last: { taskId: 'last', status: 'active' } }, retryQueue: new Set(), posts: 0 };
    om.completeTask = (id) => {
        if (om.taskIndex[id].status !== 'active') return;
        om.posts++;
        om.taskIndex[id].status = 'completing';
    };
    window.objectivesManager = om;
    return om;
}
function start(t, saved = null) {
    window.gameState.globalVariables = { opened: true };
    const d = new ScenarioTimerDispatcher({ timers: [t] }, saved ? { saved } : {});
    if (!saved) d._timerStartTimes.set(t.id, T0);
    return d;
}
const fire = (d, t) => d._fireTimer(t);

test('saved as running while the POST is out and while it waits for a retry, as fired once confirmed', () => {
    const om = objectives(); const t = timer(); const d = start(t);
    fire(d, t);
    assert.equal(om.posts, 1);
    assert.ok(d.isDone('ending'), 'on this page it has fired and never fires twice');
    let s = d.exportState(T0 + 1500);
    assert.deepEqual(s.fired, []); assert.equal(s.started.ending, 1500);

    om.taskIndex.last.status = 'active'; om.retryQueue.add('last'); // the POST failed and is queued
    s = d.exportState(T0 + 2500);
    assert.deepEqual(s.fired, []); assert.equal(s.started.ending, 2500);

    om.retryQueue.clear(); om.taskIndex.last.status = 'completed';
    s = d.exportState(T0 + 3500);
    assert.deepEqual(s.fired, ['ending']); assert.ok(!('ending' in s.started));
});

test('a reload from the unconfirmed save completes the task again; from a confirmed save it does not', () => {
    let om = objectives(); const t = timer(); let d = start(t);
    fire(d, t);
    om.taskIndex.last.status = 'active'; om.retryQueue.add('last');
    const lost = d.exportState(T0 + 2000);
    om = objectives(); d = start(t, lost); // a new page: the queue is gone
    assert.equal(d.isDone('ending'), false);
    d.update(Date.now() + 5000);
    assert.equal(om.posts, 1);

    om.taskIndex.last.status = 'completed';
    const kept = d.exportState();
    om = objectives(); om.taskIndex.last.status = 'completed'; d = start(t, kept);
    assert.ok(d.isDone('ending'));
    d.update(Date.now() + 5000);
    assert.equal(om.posts, 0);
});

test('a refused task is tried again by the next load; a skipped or missing one is not', () => {
    let om = objectives(); let t = timer(); let d = start(t);
    fire(d, t);
    om.taskIndex.last.status = 'active'; // refused (a lost session, say), not queued
    assert.deepEqual(d.exportState(T0 + 2000).fired, []);
    om.taskIndex.last.status = 'skipped';
    assert.deepEqual(d.exportState(T0 + 2000).fired, ['ending']);
    om = objectives(); d = start(t); fire(d, t);
    delete om.taskIndex.last;
    assert.deepEqual(d.exportState(T0 + 2000).fired, ['ending']);
});

test('a timer that also sets globals still fires on reload while its task is open', () => {
    let om = objectives(); const t = timer({ setGlobal: { said: true } }); let d = start(t);
    fire(d, t);
    om.taskIndex.last.status = 'active';
    const lost = d.exportState(T0 + 2000);
    om = objectives(); window.gameState.globalVariables = { opened: true, said: true };
    d = new ScenarioTimerDispatcher({ timers: [t] }, { saved: lost });
    assert.equal(d.isDone('ending'), false);
    d.update(Date.now() + 5000);
    assert.equal(om.posts, 1);
});

test('a cancelled timer, a failed condition and other timers save as before', () => {
    let t = timer(); let om = objectives(); let d = start(t); fire(d, t); d._cancelTimer(t, 'test');
    assert.deepEqual(d.exportState(T0 + 2000).fired, ['ending']);

    om = objectives(); om.taskIndex.last.status = 'completing'; // completing by another route
    t = timer({ condition: '!globalVars.opened' }); d = start(t); fire(d, t);
    assert.equal(om.posts, 0);
    assert.deepEqual(d.exportState(T0 + 2000).fired, ['ending']);

    om = objectives(); // the action's own condition fails: the task was never started
    t = timer({ actions: [{ ...DONE, condition: '!globalVars.opened' }] }); d = start(t); fire(d, t);
    assert.equal(om.posts, 0);
    assert.deepEqual(d.exportState(T0 + 2000).fired, ['ending']);

    t = timer({ actions: [{ type: 'emit_event', event_name: 'x' }] }); d = start(t); fire(d, t);
    assert.deepEqual(d.exportState(T0 + 2000).fired, ['ending']);

    window.objectivesManager = undefined;
    t = timer(); d = start(t); fire(d, t);
    assert.deepEqual(d.exportState(T0 + 2000).fired, ['ending']);
});
