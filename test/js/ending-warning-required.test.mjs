// The ending warning counts open REQUIRED objectives (the server's concludeRequires.tasksCompleted
// of the missionConclusion aim). Required open: the warning lists them by title, has no "End the
// mission now", and only Keep going (or the X) closes it. Only optional open: today's two choices.
// Nothing open: no warning. A held ending also refuses to end while a required objective is open.
// Run with: node test/js/ending-warning-required.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });

// ending-check.js in a temp dir with its one import (copy list: keep in step with its import lines)
const dir = mkdtempSync(join(tmpdir(), 'ending-warning-required-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);

const task = (taskId, title, status = 'active', optional = false) => ({ taskId, title, status, optional });
function mgr(tasks, { required = ['req_a', 'req_b'], aimStatus = 'active' } = {}) {
    const aims = [
        { aimId: 'work', status: 'active', tasks },
        { aimId: 'end', status: aimStatus, missionConclusion: true, tasks: [], concludeRequires: { tasksCompleted: required } },
    ];
    const taskIndex = {};
    tasks.forEach((t) => { taskIndex[t.taskId] = t; });
    return { aims, taskIndex };
}
const fresh = (m) => { E._resetEndingCheck(); window.gameState = { globalVariables: {} }; window.breakEscapeConfig = {}; window.objectivesManager = m; };
const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const clickButton = (id) => document.getElementById(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const tick = () => new Promise((r) => setTimeout(r, 0));
const bothRequired = () => mgr([task('req_a', 'Find the router'), task('req_b', 'Crack the safe'), task('opt_a', 'Read the diary', 'active', true)]);

test('blockingRequired lists open required tasks by player-facing title', () => {
    fresh(bothRequired());
    const r = E.blockingRequired();
    assert.equal(r.blocked, true);
    assert.deepEqual(r.open.map((o) => o.title), ['Find the router', 'Crack the safe']);
});

test('blockingRequired ignores optional tasks and completed required tasks', () => {
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'B', 'completed'), task('opt_a', 'O', 'active', true)]));
    assert.equal(E.blockingRequired().blocked, false);
});

test('blockingRequired: exceptTaskId excludes the concluding task itself', () => {
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'Crack the safe')]));
    assert.equal(E.blockingRequired().blocked, true);
    assert.equal(E.blockingRequired({ exceptTaskId: 'req_b' }).blocked, false);
});

test('blockingRequired: a required task not yet revealed still blocks, with no title to list', () => {
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'B', 'locked')]));
    const r = E.blockingRequired();
    assert.equal(r.blocked, true);
    assert.equal(r.open.length, 0);
    assert.equal(r.hidden, 1);
});

test('blockingRequired: no conclusion aim, or a Cyber Aware episode, never blocks', () => {
    fresh({ aims: [{ status: 'active', tasks: [task('req_a', 'A')] }], taskIndex: {} });
    assert.equal(E.blockingRequired().blocked, false);
    fresh(mgr([task('req_a', 'A')]));
    window.breakEscapeConfig = { missionTitleStyle: 'ca' };
    assert.equal(E.blockingRequired().blocked, false);
});

test('blockingRequired: a completed conclusion aim still blocks while a listed task is open (the server checks every task)', async () => {
    // The aim's own tasks finished first (wrap_up before the required checks): status 'completed'
    fresh(mgr([task('req_a', 'Log the desk check'), task('req_b', 'B', 'completed')], { aimStatus: 'completed' }));
    const r = E.blockingRequired();
    assert.equal(r.blocked, true);
    assert.deepEqual(r.open.map((o) => o.title), ['Log the desk check']);
    assert.equal(E.endingNeedsAnswer(), true);
    const p = E.confirmEnding({ reason: 'test' });
    await tick();
    assert.equal(document.getElementById('ending-check-end'), null, 'End is not offered');
    clickButton('ending-check-keep');
    assert.equal(await p, false);
    // and once every listed task is done it stops blocking
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'B', 'completed')], { aimStatus: 'completed' }));
    assert.equal(E.blockingRequired().blocked, false);
});

test('endingNeedsAnswer: true when a required task is open, even with no optional open', async () => {
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'Crack the safe')]));
    assert.equal(E.endingNeedsAnswer(), true);
});

test('confirmEnding, required open: lists the titles, no End button, Keep going resolves false', async () => {
    fresh(bothRequired());
    const p = E.confirmEnding({ reason: 'test' });
    await tick();
    assert.ok(overlay(), 'the warning is up');
    const text = overlay().textContent;
    assert.match(text, /not done yet/i);
    assert.match(text, /Find the router/);
    assert.match(text, /Crack the safe/);
    assert.doesNotMatch(text, /Read the diary/, 'optional tasks are not in the required list');
    assert.equal(document.getElementById('ending-check-end'), null, 'no End the mission now');
    assert.doesNotMatch(text, /End the mission now/);
    assert.ok(document.getElementById('ending-check-keep'), 'Keep going is there');
    clickButton('ending-check-keep');
    assert.equal(await p, false);
    assert.equal(overlay(), null);
    assert.notEqual(window.gameState.globalVariables.__ending_committed, true, 'nothing committed');
});

test('confirmEnding, only optional open: today\'s wording and both choices; End resolves true', async () => {
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'B', 'completed'), task('opt_a', 'Read the diary', 'active', true)]));
    const p = E.confirmEnding({ reason: 'test' });
    await tick();
    assert.ok(document.getElementById('ending-check-end'), 'End is offered');
    assert.ok(document.getElementById('ending-check-keep'));
    assert.match(overlay().textContent, /Read the diary/);
    clickButton('ending-check-end');
    assert.equal(await p, true);
});

test('confirmEnding, nothing open: no warning at all', async () => {
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'B', 'completed')]));
    assert.equal(await E.confirmEnding({ reason: 'test' }), true);
    assert.equal(overlay(), null);
});

test('a held ending refuses to end while a required objective is open, and keeps the hold', async () => {
    fresh(bothRequired());
    let ran = 0;
    E.holdEnding(() => { ran++; }, { reason: 'test' });
    const ok = await E.endHeldEnding();
    assert.equal(ok, false);
    assert.equal(ran, 0, 'the debrief never started');
    window.objectivesManager = mgr([task('req_a', 'A', 'completed'), task('req_b', 'B', 'completed')]);
    await E.endHeldEnding();
    assert.equal(ran, 1, 'with nothing open the held ending runs');
});

test('a held aim ending whose own task is listed in tasksCompleted can still run (exceptTaskId)', async () => {
    // req_b is the concluding task: it cannot complete until the hold runs, so it must not block the hold
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'Crack the safe')]));
    let ran = 0;
    E.holdEnding(() => { ran++; }, { reason: 'aim', persist: { reason: 'aim', taskId: 'req_b' } });
    assert.equal(await E.endHeldEnding(), true);
    assert.equal(ran, 1, 'the held ending ran');
    // without the task id (no aim task) the same state still refuses
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'Crack the safe')]));
    ran = 0;
    E.holdEnding(() => { ran++; }, { reason: 'test' });
    assert.equal(await E.endHeldEnding(), false);
    assert.equal(ran, 0);
});

test('the objective watcher ends a held aim ending when only its own task is open', async () => {
    const m = mgr([task('req_a', 'A', 'completed'), task('req_b', 'Crack the safe')]);
    let listener = null;
    m.addListener = (fn) => { listener = fn; };
    fresh(m);
    let ran = 0;
    E.holdEnding(() => { ran++; }, { reason: 'aim', persist: { reason: 'aim', taskId: 'req_b' } }, { manager: m });
    assert.ok(listener, 'the watcher is registered');
    listener();
    assert.equal(ran, 1, 'the watcher ran the hold, not a toast loop');
});

test('a restored held aim ending keeps its task id', async () => {
    fresh(mgr([task('req_a', 'A', 'completed'), task('req_b', 'Crack the safe')]));
    window.gameState.globalVariables.__ending_held = { reason: 'aim', taskId: 'req_b' };
    let ran = 0;
    E.registerHoldRebuilder('aim', () => () => { ran++; });
    assert.equal(E.restoreHeldEnding(), true);
    assert.equal(await E.endHeldEnding(), true);
    assert.equal(ran, 1);
});
