// The conclude race (release-readiness, 2026-11-13).
//
// A task completes on the same beat that sets a global named in the mission's
// concludeRequires.globals. The task-completion POST must not reach the server
// before the state sync carrying that global, or the server answers with a
// conclusion warning that shows as a "Not Yet..." toast over an ending that
// concludes a moment later.
//
// The fix mirrors the conclude path (music/scenario-music-events.js
// concludeMission flushes stateSync.sync() before POST .../conclude):
// ObjectivesManager flushes pending globals before the completion POST, and a
// residual warning triggers a flush + idempotent re-post that can conclude.
//
// Run with: node --test test/js/conclude-race.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };

const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));

function dispatcher() {
    const emitted = [];
    return { on() {}, emit(name, payload) { emitted.push({ name, payload }); }, emitted };
}

// A missionConclusion aim with one gate global (the race shape: the final task
// completes on the beat that sets gate_global).
function scenario() {
    return [{
        aimId: 'finish', title: 'Finish', status: 'active', order: 0,
        missionConclusion: true,
        conclusionScreen: { type: 'bond_visualiser' },
        concludeRequires: { globals: ['gate_global'] },
        tasks: [{ taskId: 'final_task', title: 'final', type: 'custom', status: 'active' }]
    }];
}

// A missionConclusion aim that gates on a completed task only -- no
// concludeRequires.globals, so it cannot hit the conclude race and must keep the
// original timing (no pre-flush).
function scenarioNoGlobalGate() {
    return [{
        aimId: 'finish', title: 'Finish', status: 'active', order: 0,
        missionConclusion: true,
        conclusionScreen: { type: 'bond_visualiser' },
        concludeRequires: { tasksCompleted: ['final_task'] },
        tasks: [{ taskId: 'final_task', title: 'final', type: 'custom', status: 'active' }]
    }];
}

// A fetch double that logs call order and answers from a queue of responses
// keyed by the POST path. Only the task-completion POST is modelled here.
function harness(responses, scn = scenario(), extraWindow = {}) {
    const order = [];
    const disp = dispatcher();
    globalThis.window = {
        gameState: { globalVariables: {} },
        breakEscapeConfig: { gameId: 1 },
        gameAlert: (msg, kind, title) => order.push(`alert:${title}`),
        stateSync: { sync: async () => { order.push('sync'); return true; } },
        ...extraWindow
    };
    globalThis.document = { querySelector: () => null };
    let i = 0;
    globalThis.fetch = async (url, opts) => {
        order.push(`post:${url}`);
        const body = responses[Math.min(i, responses.length - 1)];
        i += 1;
        return { status: body.__status || 200, ok: true, json: async () => body };
    };
    const m = new ObjectivesManager(disp);
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
    m.initialize(scn);
    return { m, order, disp };
}

test('pending globals are flushed to the server before the task-completion POST', async () => {
    // Server would conclude (the global has reached it by the time the POST lands).
    const { m, order } = harness([{ success: true, missionConcluded: true }]);
    window.gameState.globalVariables.gate_global = true;

    await m.completeTask('final_task');

    const firstPost = order.findIndex(e => e.startsWith('post:'));
    const firstSync = order.indexOf('sync');
    assert.ok(firstSync !== -1, 'the client flushed pending state before completing');
    assert.ok(firstSync < firstPost, 'the flush runs before the completion POST');
});

test('a residual conclusion warning is healed by a flush and an idempotent re-post', async () => {
    // First POST races ahead of the global and is warned; the re-post, after the
    // flush, concludes the mission.
    const { m, order, disp } = harness([
        { success: true, taskId: 'final_task', warning: 'Complete required objectives first to conclude the mission.' },
        { success: true, taskId: 'final_task', message: 'Already completed', missionConcluded: true }
    ]);
    window.gameState.globalVariables.gate_global = true;

    await m.completeTask('final_task');

    assert.ok(disp.emitted.some(e => e.name === 'mission_concluded'),
        'the mission concluded after the re-post');
    assert.ok(!order.some(e => e === 'alert:Not Yet…'),
        'no "Not Yet" toast is shown when the re-post concludes');
});

// --- M2: the pre-flush is scoped to scenarios that gate on a global ---

test('a scenario whose conclusion gates on a global pre-flushes before the POST', async () => {
    const { m, order } = harness([{ success: true, missionConcluded: true }]);
    window.gameState.globalVariables.gate_global = true;

    await m.completeTask('final_task');

    const firstPost = order.findIndex(e => e.startsWith('post:'));
    assert.ok(order.indexOf('sync') !== -1 && order.indexOf('sync') < firstPost,
        'the global-gated scenario flushes before the completion POST');
});

test('a scenario with no global conclude gate keeps the original timing (no pre-flush)', async () => {
    const { m, order } = harness([{ success: true, missionConcluded: true }], scenarioNoGlobalGate());

    await m.completeTask('final_task');

    const firstPost = order.findIndex(e => e.startsWith('post:'));
    assert.ok(firstPost !== -1, 'the completion POST was made');
    assert.ok(!order.slice(0, firstPost).includes('sync'),
        'no sync round-trip precedes the POST when nothing gates on a global');
});

// --- m2: a still-unmet gate toasts "Not Yet" exactly once after the fallback ---

test('a gate still unmet after the fallback re-post toasts "Not Yet" exactly once', async () => {
    // Both the first POST and the re-post come back warning (the global never met).
    const { m, order } = harness([
        { success: true, taskId: 'final_task', warning: 'Complete required objectives first to conclude the mission.' }
    ]);

    await m.completeTask('final_task');

    const notYet = order.filter(e => e === 'alert:Not Yet…');
    assert.equal(notYet.length, 1, 'the "Not Yet" toast fires exactly once after the fallback');
});

// --- m2: the skip path also pre-flushes when the scenario gates on a global ---

test('the skip path pre-flushes before the skip POST when the scenario gates on a global', async () => {
    const { m, order } = harness([{ success: true, status: 'skipped' }]);
    window.gameState.globalVariables.gate_global = true;

    await m.skipTask('final_task');

    const firstPost = order.findIndex(e => e.startsWith('post:'));
    assert.ok(firstPost !== -1, 'the skip POST was made');
    assert.ok(order.indexOf('sync') !== -1 && order.indexOf('sync') < firstPost,
        'the flush runs before the skip POST');
});

test('a skip the server warns about shows its "Not Yet" once; one with no warning shows nothing', async () => {
    const warned = harness([{ success: true, status: 'skipped', warning: 'Complete required objectives first to conclude the mission.' }]);
    await warned.m.skipTask('final_task');
    assert.equal(warned.order.filter(e => e === 'alert:Not Yet…').length, 1, 'the warning reaches the player');
    assert.equal(warned.order.filter(e => e.startsWith('post:')).length, 1, 'no re-post: a repeated skip is answered without a re-check');

    const plain = harness([{ success: true, status: 'skipped' }]);
    await plain.m.skipTask('final_task');
    assert.equal(plain.order.filter(e => e === 'alert:Not Yet…').length, 0, 'an ordinary skip shows no "Not Yet"');
});

// --- ending stand-down (REVIEW_R2 M2, m1): the aim path commits and clears its own commit ---

/** The commit state of window.endingCheck as a recorder; `state` at the moment of the first POST is `atPost`. */
function endingRecorder({ needs = false, pre = null } = {}) {
    const rec = { state: pre, calls: [], atPost: 'unset' };
    rec.endingCheck = {
        needsAnswer: () => needs,
        confirm: async () => { rec.calls.push('confirm'); return false; },
        hold: () => { rec.calls.push('hold'); },
        commit: (r) => { rec.calls.push(`commit:${r}`); rec.state = rec.state || r; return true; },
        commitIfNoQuestion: (r) => { rec.calls.push(`commit:${r}`); if (needs) return false; if (rec.state) return false; rec.state = r; return true; },
        uncommit: (r) => { rec.calls.push(`uncommit:${r}`); rec.state = null; return true; }
    };
    return rec;
}
function aimHarness(responses, rec, scn) {
    const h = harness(responses, scn, { endingCheck: rec.endingCheck });
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => { if (rec.atPost === 'unset') rec.atPost = rec.state; return realFetch(url, opts); };
    return h;
}
const REFUSE = { success: false, error: 'You cannot do that yet.' };

test('ending stand-down: a concluding task with nothing open commits "aim" before the POST resolves', async () => {
    const rec = endingRecorder();
    const { m } = aimHarness([{ success: true, missionConcluded: true }], rec);
    window.gameState.globalVariables.gate_global = true;
    await m.completeTask('final_task');
    assert.equal(rec.atPost, 'aim', 'the stand-down is in place when the request goes out');
    assert.equal(rec.state, 'aim', 'a success keeps it');
    assert.ok(!rec.calls.some((c) => c.startsWith('uncommit')));
});

test('ending stand-down: no commit while a question is due, and none for a task that does not conclude', async () => {
    const q = endingRecorder({ needs: true });
    const a = aimHarness([{ success: true, missionConcluded: true }], q);
    window.gameState.globalVariables.gate_global = true;
    await a.m.completeTask('final_task');
    assert.equal(q.state, null, 'a question owns the commit (End now), not the aim path');
    assert.ok(!q.calls.some((c) => c.startsWith('commit')));
    const plain = endingRecorder();
    const scn = [{ aimId: 'side', title: 'Side', status: 'active', order: 0, tasks: [{ taskId: 'side_task', title: 's', type: 'custom', status: 'active' }] }];
    const b = aimHarness([{ success: true }], plain, scn);
    await b.m.completeTask('side_task');
    assert.equal(plain.state, null, 'an ordinary task is not the ending');
    assert.deepEqual(plain.calls, []);
});

test('ending stand-down: retry.warning (conclusion refused after the re-post) clears the commit', async () => {
    const rec = endingRecorder();
    const { m } = aimHarness([{ success: true, taskId: 'final_task', warning: 'Complete required objectives first to conclude the mission.' }], rec);
    await m.completeTask('final_task');
    assert.equal(rec.atPost, 'aim');
    assert.ok(rec.calls.includes('uncommit:aim-refused'));
    assert.equal(rec.state, null);
});

test('ending stand-down: a plain refusal and a reload-needed answer clear the aim path\'s own commit', async () => {
    for (const answer of [REFUSE, { success: false, __status: 403 }]) {
        const rec = endingRecorder();
        const { m } = aimHarness([answer], rec);
        await m.completeTask('final_task');
        assert.equal(rec.atPost, 'aim');
        assert.deepEqual(rec.calls, ['commit:aim', 'uncommit:aim-blocked'], JSON.stringify(answer));
        assert.equal(rec.state, null);
    }
});

test('ending stand-down: a plain refusal clears a commit that another path made, and a queued retry keeps the aim commit', async () => {
    const other = endingRecorder({ pre: 'choice' });
    const a = aimHarness([REFUSE], other);
    await a.m.completeTask('final_task');
    assert.equal(other.state, null, 'a plain refusal clears the ending commit whichever path made it (matches the retry.warning clear)');
    assert.ok(other.calls.includes('uncommit:aim-blocked'));

    const queued = endingRecorder();
    const b = aimHarness([{ success: false, __status: 503 }], queued);
    await b.m.completeTask('final_task');
    assert.equal(queued.state, 'aim', 'an outage queues the task: the ending is still going to happen');
    assert.ok(!queued.calls.some((c) => c.startsWith('uncommit')));
    for (const t of Object.values(b.m._retryTimers || {})) clearTimeout(t);
});

test('ending stand-down: the server concluding the mission commits "concluded" (run through handleMissionConcluded)', async () => {
    const rec = endingRecorder({ needs: true });   // a question was due and answered elsewhere: only the conclusion commits
    const { m } = aimHarness([{ success: true, missionConcluded: true }], rec);
    window.gameState.globalVariables.gate_global = true;
    m.handleMissionConcluded(m.aimIndex.finish);
    assert.ok(rec.calls.includes('commit:concluded'));
    assert.equal(rec.state, 'concluded');
});
