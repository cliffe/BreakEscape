// Server trust S7, client half: the retry queue for any `retryable` refusal (a task's
// completeRequires evidence not on record yet) and the reload reconcile of gated tasks.
//
//  - a `retryable` refusal of ANY task type is queued (one Set keyed by task id), after
//    one re-sync and one re-post, and never completes while the server keeps refusing;
//  - the queue drains after a successful completeTask, on the browser `online` event and
//    after a successful /unlock, is re-entry guarded, dedupes by task id and cannot spin;
//  - reconcileGatedTasks re-posts an active completeRequires task whose trigger global
//    (global_variable_changed:<name>, condition value === true) is already true;
//  - the queue is client-only (no sync payload carries it).
//
// Run with: node test/js/objectives-retry-queue-gated.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };

const { ObjectivesManager } = await import(dataUrl(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8')));

const REFUSE = { success: false, error: 'Not yet', reason: 'evidence', retryable: true };
const OK = { success: true };

function aims() {
    return [{
        aimId: 'a', title: 'A', status: 'active', order: 0,
        tasks: [
            { taskId: 'gated', title: 'Gated', type: 'manual', status: 'active',
              completeRequires: { roomUnlocked: 'store_room' } },
            { taskId: 'second', title: 'Second', type: 'manual', status: 'active',
              completeRequires: { task: 'gated' } },
            { taskId: 'plain', title: 'Plain', type: 'manual', status: 'active' }
        ]
    }];
}

const scenarioWithMappings = (mappings) => ({
    rooms: { r1: { npcs: [{ id: 'n1', eventMappings: mappings }] } }
});

// answer(taskId, callNo) -> response object | {__throw} | {__status5xx}
function harness(answer, { globals = {}, scenario = null, tasks = aims() } = {}) {
    const posts = [];
    const onlineListeners = [];
    globalThis.window = {
        gameState: { globalVariables: globals },
        gameScenario: scenario,
        breakEscapeConfig: { gameId: 1 },
        gameAlert: () => {},
        stateSync: { sync: async () => true },
        addEventListener: (type, fn) => { if (type === 'online') onlineListeners.push(fn); }
    };
    globalThis.document = { querySelector: () => null };
    globalThis.fetch = async (url) => {
        const taskId = String(url).split('/').pop();
        posts.push(taskId);
        const r = answer(taskId, posts.filter(p => p === taskId).length);
        if (r && r.__throw) throw new Error('network down');
        if (r && r.__status5xx) return { status: 503, ok: false, json: async () => ({}) };
        return { status: 200, ok: true, json: async () => r };
    };
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(tasks);
    return { m, posts, fireOnline: () => Promise.all(onlineListeners.map(fn => fn())) };
}

test('a retryable refusal of a non-enter_room task re-posts once, then is queued, still active', async () => {
    const { m, posts } = harness(() => REFUSE);
    await m.completeTask('gated');
    assert.deepEqual(posts, ['gated', 'gated'], 'one POST plus one inline re-post');
    assert.equal(m.taskIndex.gated.status, 'active', 'a refused task is not completed');
    assert.ok(m.retryQueue.has('gated'), 'the refusal is queued');
    assert.equal(m.retryQueue.size, 1);
});

test('the online event completes the queued task once the evidence is on the server', async () => {
    let evidence = false;
    const { m, posts, fireOnline } = harness(() => (evidence ? OK : REFUSE));
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'));
    evidence = true;
    await fireOnline();
    assert.equal(m.taskIndex.gated.status, 'completed');
    assert.equal(m.retryQueue.size, 0, 'a success drops the entry');
    assert.equal(posts.filter(p => p === 'gated').length, 3);
});

test('a drain while the server still refuses re-queues and does not loop', async () => {
    const { m, posts, fireOnline } = harness(() => REFUSE);
    await m.completeTask('gated');
    const before = posts.length;
    await fireOnline();
    assert.equal(posts.length - before, 2, 'one drain is one completeTask run (POST plus inline re-post)');
    assert.ok(m.retryQueue.has('gated'), 'still queued');
    await new Promise(r => setTimeout(r, 30));
    assert.equal(posts.length - before, 2, 'nothing keeps posting by itself');
});

test('concurrent drains and repeated enqueues never duplicate a POST', async () => {
    let evidence = false;
    const { m, posts } = harness(() => (evidence ? OK : REFUSE));
    await m.completeTask('gated');
    m.enqueueRetry('gated'); m.enqueueRetry('gated');
    assert.equal(m.retryQueue.size, 1);
    evidence = true;
    const before = posts.length;
    await Promise.all([m.drainRetryQueue(), m.drainRetryQueue(), m.drainRetryQueue()]);
    assert.equal(posts.length - before, 1, 'one drain ran; the guard stopped the others');
    assert.equal(m.taskIndex.gated.status, 'completed');
});

test('a successful completeTask drains the queue (a completion can be another task\'s evidence)', async () => {
    // "second" needs "gated" on record; "gated" is refused until the evidence lands.
    const done = new Set();
    const answer = (id) => {
        if (id === 'plain') return OK;
        if (id === 'gated') return done.has('gated-evidence') ? OK : REFUSE;
        if (id === 'second') return done.has('gated') ? OK : REFUSE;
        return REFUSE;
    };
    const { m } = harness((id) => { const r = answer(id); if (r.success) done.add(id); return r; });
    await m.completeTask('second');
    await m.completeTask('gated');
    await new Promise(r => setTimeout(r, 30)); // the inline fire-and-forget drain settles
    assert.deepEqual([...m.retryQueue].sort(), ['gated', 'second']);
    done.add('gated-evidence');
    await m.completeTask('plain'); // honest success elsewhere triggers the drain
    await new Promise(r => setTimeout(r, 30));
    assert.equal(m.taskIndex.gated.status, 'completed');
    assert.equal(m.taskIndex.second.status, 'completed',
        'the drain repeats while a pass makes progress, so a dependent queued first still completes');
    assert.equal(m.retryQueue.size, 0);
});

test('a transient failure queues a gated task but not a plain one', async () => {
    const { m } = harness(() => ({ __status5xx: true }));
    await m.completeTask('plain');
    assert.equal(m.retryQueue.size, 0, 'a plain task keeps its old behaviour');
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'), 'a gated task survives a network blip');
});

test('the queue is client-only: nothing the manager exposes for sync carries it', () => {
    const { m } = harness(() => OK);
    assert.ok(m.retryQueue instanceof Set);
    for (const k of ['getState', 'serialize', 'toJSON']) {
        if (typeof m[k] === 'function') assert.ok(!JSON.stringify(m[k]()).includes('retryQueue'));
    }
});

// --- reload reconcile ---

const TRIGGER = [{ eventPattern: 'global_variable_changed:kp_store_picked', condition: 'value === true',
                   onceOnly: true, completeTask: 'gated' }];

test('reconcile: an active gated task whose trigger global is true is re-posted on init', async () => {
    const { posts, m } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER) });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
    assert.equal(m.taskIndex.gated.status, 'completed');
});

test('reconcile: a false global, or a task already completed, posts nothing', async () => {
    const off = harness(() => OK, { globals: { kp_store_picked: false }, scenario: scenarioWithMappings(TRIGGER) });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(off.posts, []);

    const tasks = aims(); tasks[0].tasks[0].status = 'completed';
    const done = harness(() => OK, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER), tasks });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(done.posts, []);
});

test('reconcile: only value === true global_variable_changed mappings count; ungated tasks are ignored', async () => {
    const other = [
        { eventPattern: 'global_variable_changed:kp_store_picked', condition: 'value === false', completeTask: 'gated' },
        { eventPattern: 'door_unlocked', completeTask: 'gated' },
        { eventPattern: 'global_variable_changed:kp_plain', condition: 'value === true', completeTask: 'plain' }
    ];
    const { posts } = harness(() => OK, {
        globals: { kp_store_picked: true, kp_plain: true }, scenario: scenarioWithMappings(other) });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, [], 'wrong condition, wrong event and an ungated task are not reconciled');
});

test('reconcile: a still-refused gated task is queued, not lost', async () => {
    const { m } = harness(() => REFUSE, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER) });
    await new Promise(r => setTimeout(r, 30));
    assert.ok(m.retryQueue.has('gated'));
    assert.equal(m.taskIndex.gated.status, 'active');
});

test('reconcile: the bootstrap strips room NPCs, so registered NPCs are read and a late registration re-runs it', async () => {
    // Init sees no NPC (their rooms are not loaded yet): nothing posts.
    const { m, posts } = harness(() => OK, { globals: { kp_store_picked: true }, scenario: { rooms: { r1: {} } } });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, [], 'no mapping known at init, so no guess');
    // The NPC registers as its room loads (npc-manager calls reconcileGatedTasks).
    globalThis.window.npcManager = { npcs: new Map([['n1', { eventMappings: TRIGGER }]]) };
    m.reconcileGatedTasks();
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
    assert.equal(m.taskIndex.gated.status, 'completed');
});

test('reconcile: a task the retry queue already owns is not posted a second time', async () => {
    const { m, posts } = harness(() => REFUSE, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER) });
    await new Promise(r => setTimeout(r, 30));
    assert.ok(m.retryQueue.has('gated'));
    const before = posts.length;
    m.reconcileGatedTasks(); m.reconcileGatedTasks();
    await new Promise(r => setTimeout(r, 30));
    assert.equal(posts.length, before, 'queued tasks are left to the queue');
});
