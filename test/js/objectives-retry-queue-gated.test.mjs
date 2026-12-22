// Server trust S7, client half: the retry queue for any `retryable` refusal (a task's
// completeRequires evidence not on record yet) and the reload reconcile of gated tasks.
//
//  - a `retryable` refusal of ANY task type is queued (one Set keyed by task id), after
//    one re-sync and one re-post, and never completes while the server keeps refusing;
//  - the queue drains after a successful completeTask, on the browser `online` event and
//    after a successful /unlock, is re-entry guarded, dedupes by task id and cannot spin;
//  - reconcileGatedTasks re-posts an active completeRequires task whose trigger global
//    (global_variable_changed:<name>, condition value === true) is already true;
//  - an evidence refusal queues with no toast; the drain is not lost to a trigger that arrives
//    mid-drain, and skips a task skipped since it was queued;
//  - the reconcile requires a fired count (npcManager.triggeredEvents) only for a mapping whose fire is saved
//    (onceOnly/maxTriggers, no scene), heals any other on the global alone, skips an endingCheck mapping only while a held record names it,
//    never re-posts a task the server refused for good, and the npc-manager registration hook
//    drives it;
//  - the queue is client-only (state-sync.js never reads it).
//
// Run with: node test/js/objectives-retry-queue-gated.test.mjs
import './helpers/phaser-alive-fs.mjs';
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

const REFUSE = { success: false, error: 'Not yet', reason: 'evidence', retryable: true };
const OK = { success: true };

function aims() {
    return [{
        aimId: 'a', title: 'A', status: 'active', order: 0,
        tasks: [
            { taskId: 'gated', title: 'Gated', type: 'custom', status: 'active',
              completeRequires: { roomUnlocked: 'store_room' } },
            { taskId: 'second', title: 'Second', type: 'custom', status: 'active',
              completeRequires: { task: 'gated' } },
            { taskId: 'plain', title: 'Plain', type: 'custom', status: 'active' }
        ]
    }];
}

const scenarioWithMappings = (mappings) => ({
    rooms: { r1: { npcs: [{ id: 'n1', eventMappings: mappings }] } }
});

// answer(taskId, callNo) -> response object | {__throw} | {__status5xx}
function harness(answer, { globals = {}, scenario = null, tasks = aims(), fired = [], alerts = [] } = {}) {
    const posts = [];
    const onlineListeners = [];
    globalThis.window = {
        gameState: { globalVariables: globals },
        gameScenario: scenario,
        breakEscapeConfig: { gameId: 1 },
        gameAlert: (...a) => { alerts.push(a); },
        npcManager: { npcs: new Map(), triggeredEvents: new Map(fired.map(k => [k, { count: 1, lastTime: 1 }])) },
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
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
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

test('a transient failure queues every task type, gated or plain', async () => {
    const { m } = harness(() => ({ __status5xx: true }));
    await m.completeTask('plain');
    assert.ok(m.retryQueue.has('plain'), 'a plain task survives a network blip too');
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'), 'a gated task survives a network blip');
    assert.ok(m._transientQueued.has('plain') && m._transientQueued.has('gated'));
});

test('the queue is client-only: state-sync never reads it, and a built payload does not carry it', async () => {
    const src = readFileSync(join(js, 'state-sync.js'), 'utf8');
    for (const name of ['retryQueue', '_drainRequested', '_reconcileRefused', '_retryAlerted',
        '_transientQueued', '_retryAttempts', '_retryDueAt', '_retryTimer', '_retryTimerDueAt',
        '_sceneRecheckTimer', '_retryDelaysMs', '_retryMaxTimedAttempts', '_retryTailMs',
        '_retryPostTimeoutMs', '_retryNotBefore', '_lastThrottled', '_reloadAlerted', '_refreshCsrf',
        '_retryStopped', '_retryRandom', '_retryTailJitter', '_retryAfterJitter', '_throttledIds',
        '_servedOpenObjects', '_roomReconcilePosted', '_quietIds',
        '_pendingConclusionTaskId', '_conclusionHandled',
        '_missedWhileLocked',
        '_missedPickups']) {
        assert.ok(!src.includes(name), `state-sync.js must not mention ${name}`);
    }
    const { m } = harness(() => REFUSE);
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'));
    for (const k of ['getState', 'serialize', 'toJSON']) {
        if (typeof m[k] === 'function') assert.ok(!JSON.stringify(m[k]()).includes('gated'));
    }
});

// --- alerts ---

test('an evidence refusal queues with no toast, on the first attempt and on every drain', async () => {
    const alerts = [];
    const { m, fireOnline } = harness(() => REFUSE, { alerts });
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'));
    assert.equal(alerts.length, 0, 'no Sync Pending toast for "not yet"');
    await fireOnline(); await fireOnline();
    assert.equal(alerts.length, 0, 'drains stay silent too');
    assert.ok(m.retryQueue.has('gated'));
});

test('a non-evidence retryable refusal toasts once per task, not on every drain', async () => {
    const alerts = [];
    const route = { success: false, error: 'Room not reached', reason: 'route', retryable: true };
    const { m, fireOnline } = harness(() => route, { alerts });
    await m.completeTask('gated');
    assert.equal(alerts.filter(a => a[2] === 'Sync Pending').length, 1);
    await fireOnline(); await fireOnline();
    assert.equal(alerts.filter(a => a[2] === 'Sync Pending').length, 1, 'one toast per id per page load');
});

test('a non-retryable refusal of a gated task still alerts "Objective Blocked"', async () => {
    const alerts = [];
    const { m } = harness(() => ({ success: false, error: 'Task is server-completed only' }), { alerts });
    await m.completeTask('gated');
    assert.equal(m.retryQueue.size, 0);
    assert.deepEqual(alerts.map(a => a[2]), ['Objective Blocked']);
});

// --- drain robustness ---

test('a trigger that arrives mid-drain is not lost: the running drain loops once more', async () => {
    let evidence = false;
    let release;
    const gate = new Promise(r => { release = r; });
    let held = false;
    const { m, posts } = harness(() => (evidence ? OK : REFUSE));
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'));
    // Hold the next fetch of the drain open so a second trigger lands while it runs.
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (...a) => {
        if (!held) { held = true; await gate; }
        return realFetch(...a);
    };
    const first = m.drainRetryQueue();
    await new Promise(r => setTimeout(r, 5));
    evidence = true;                       // the /unlock that is the evidence succeeds...
    await m.drainRetryQueue();             // ...and its trigger hits the guard
    assert.equal(m._drainRequested, true, 'the skipped trigger leaves a note');
    release();
    await first;
    assert.equal(m.taskIndex.gated.status, 'completed', 'completed with no further trigger');
    assert.equal(m.retryQueue.size, 0);
    assert.ok(posts.length >= 3);
});

test('a task skipped after it was queued is dropped, not re-posted', async () => {
    const { m, posts } = harness(() => REFUSE);
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'));
    m.taskIndex.gated.status = 'skipped';
    const before = posts.length;
    await m.drainRetryQueue();
    assert.equal(posts.length, before, 'no POST for a skipped task');
    assert.equal(m.retryQueue.size, 0, 'removed from the queue');
});

test('the /unlock drain: ApiClient.unlock re-posts the queue after a successful answer, plain and lock-step', async () => {
    const { ApiClient } = await import(dataUrl(
        readFileSync(join(js, 'api-client.js'), 'utf8').replace(/^import .*$/gm, '')));
    let evidence = false;
    const { m, posts } = harness(() => (evidence ? OK : REFUSE));
    await m.completeTask('gated');
    assert.ok(m.retryQueue.has('gated'));
    globalThis.window.objectivesManager = m;
    // A refused unlock drains nothing.
    ApiClient.post = async () => ({ success: false });
    await ApiClient.unlock('door', 'vault', '1234', 'pin');
    const refusedPosts = posts.length;
    await new Promise(r => setTimeout(r, 20));
    assert.equal(posts.length, refusedPosts, 'a refused unlock does not drain');
    // An accepted unlock drains.
    evidence = true;
    ApiClient.post = async () => ({ success: true });
    await ApiClient.unlock('door', 'vault', '1234', 'pin');
    await new Promise(r => setTimeout(r, 30));
    assert.equal(m.taskIndex.gated.status, 'completed');
    // Lock-step: the FINAL answer drains.
    const t2 = harness(() => (evidence ? OK : REFUSE));
    evidence = false;
    await t2.m.completeTask('gated');
    globalThis.window.objectivesManager = t2.m;
    globalThis.window.lockStep = { run: async () => ({ success: true }) };
    ApiClient.post = async () => ({ success: false, secondStep: true });
    evidence = true;
    await ApiClient.unlock('door', 'vault', '1234', 'pin');
    await new Promise(r => setTimeout(r, 30));
    assert.equal(t2.m.taskIndex.gated.status, 'completed', 'lock-step final answer drained the queue');
});

// --- reload reconcile ---

const TRIGGER = [{ eventPattern: 'global_variable_changed:kp_store_picked', condition: 'value === true',
                   onceOnly: true, completeTask: 'gated' }];

const FIRED = ['n1:global_variable_changed:kp_store_picked:0'];

test('reconcile: an active gated task whose mapping fired and whose trigger global is true is re-posted on init', async () => {
    const { posts, m } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER), fired: FIRED });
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
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER), fired: FIRED });
    await new Promise(r => setTimeout(r, 30));
    assert.ok(m.retryQueue.has('gated'));
    assert.equal(m.taskIndex.gated.status, 'active');
});

test('reconcile: the bootstrap strips room NPCs, so registered NPCs are read and a late registration re-runs it', async () => {
    // Init sees no NPC (their rooms are not loaded yet): nothing posts.
    const { m, posts } = harness(() => OK, { globals: { kp_store_picked: true }, scenario: { rooms: { r1: {} } }, fired: FIRED });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, [], 'no mapping known at init, so no guess');
    // The NPC registers as its room loads (npc-manager calls reconcileGatedTasks).
    globalThis.window.npcManager.npcs.set('n1', { eventMappings: TRIGGER });
    m.reconcileGatedTasks('n1');
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
    assert.equal(m.taskIndex.gated.status, 'completed');
});

test('reconcile: a mapping that has NOT fired (delayMs wait, maxTriggers spent elsewhere, KO) is left alone', async () => {
    const { posts } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, [], 'the global is true but the mapping never fired: it fires itself');
});

const PLAIN_TRIGGER = [{ eventPattern: 'global_variable_changed:kp_store_picked', condition: 'value === true',
                         completeTask: 'gated' }];

test('reconcile: a mapping whose fire is NOT persisted (no onceOnly/maxTriggers) heals on the global alone', async () => {
    // After a reload triggeredEvents is empty and nothing re-emits the restored global.
    const { posts, m } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(PLAIN_TRIGGER), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
    assert.equal(m.taskIndex.gated.status, 'completed');
});

test('reconcile: a onceOnly mapping that opens a conversation or minigame heals on the global alone; a false global posts nothing', async () => {
    for (const extra of [{ conversationMode: 'person-chat' }, { openMinigame: 'x' }]) {
        const maps = [{ ...TRIGGER[0], ...extra }];
        const on = harness(() => OK, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(maps), fired: [] });
        await new Promise(r => setTimeout(r, 30));
        assert.deepEqual(on.posts, ['gated'], JSON.stringify(extra));
        const off = harness(() => OK, { globals: { kp_store_picked: false }, scenario: scenarioWithMappings(maps), fired: [] });
        await new Promise(r => setTimeout(r, 30));
        assert.deepEqual(off.posts, [], JSON.stringify(extra));
    }
});

test('reconcile: a non-persisted fallback post that the server refuses for evidence is queued, not completed', async () => {
    const { m } = harness(() => REFUSE, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(PLAIN_TRIGGER), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.equal(m.taskIndex.gated.status, 'active');
    assert.ok(m.retryQueue.has('gated'));
});

test('reconcile: a persisted onceOnly mapping still needs its triggeredEvents count (the fired-only rule)', async () => {
    const maps = [{ ...TRIGGER[0], maxTriggers: 1, onceOnly: false }];
    const { posts } = harness(() => OK, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(maps), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, []);
});

test('reconcile: a Hash-form mapping is read like the client fires it', async () => {
    const hash = { 'global_variable_changed:kp_store_picked': { condition: 'value === true', completeTask: 'gated' } };
    const { posts } = harness(() => OK, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(hash), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
});

const EC = [{ ...TRIGGER[0], endingCheck: true }];
const heldRec = (over = {}) => ({ reason: 'mapping', npcId: 'n1', eventPattern: 'global_variable_changed:kp_store_picked', handlerIndex: 0, ...over });

test('reconcile: an endingCheck mapping that a held record names is skipped, fired or not', async () => {
    for (const fired of [FIRED, []]) {
        const { posts } = harness(() => OK, {
            globals: { kp_store_picked: true, __ending_held: heldRec() }, scenario: scenarioWithMappings(EC), fired });
        await new Promise(r => setTimeout(r, 30));
        assert.deepEqual(posts, []);
    }
});

test('reconcile: an endingCheck mapping heals after "End now" and a reload (no record, count saved)', async () => {
    const { posts, m } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(EC), fired: FIRED });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
    assert.equal(m.taskIndex.gated.status, 'completed');
    // Ran with no question asked: same state, same heal. A count of 0 (never ran) still leaves a persisted one alone.
    const never = harness(() => OK, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(EC), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(never.posts, []);
});

test('reconcile: a held record for a different mapping does not skip this endingCheck mapping', async () => {
    for (const other of [{ npcId: 'n2' }, { handlerIndex: 3 }]) {
        const { posts } = harness(() => OK, {
            globals: { kp_store_picked: true, __ending_held: heldRec(other) }, scenario: scenarioWithMappings(EC), fired: FIRED });
        await new Promise(r => setTimeout(r, 30));
        assert.deepEqual(posts, ['gated'], JSON.stringify(other));
    }
});

test('reconcile: an unsaved endingCheck mapping is skipped while any ending is held, healed once none is', async () => {
    const maps = [{ eventPattern: 'global_variable_changed:kp_store_picked', condition: 'value === true',
                    endingCheck: true, completeTask: 'gated' }];
    const held = harness(() => OK, {
        globals: { kp_store_picked: true, __ending_held: heldRec({ npcId: 'n9' }) }, scenario: scenarioWithMappings(maps), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(held.posts, []);
    const none = harness(() => OK, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(maps), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(none.posts, ['gated']);
});

const DELAYED = [{ ...TRIGGER[0], delayMs: 5000 }];

test('reconcile: at load a persisted delayed mapping heals on a true global at count 0', async () => {
    const { posts, m } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(DELAYED), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
    assert.equal(m.taskIndex.gated.status, 'completed');
    const off = harness(() => OK, { globals: { kp_store_picked: false }, scenario: scenarioWithMappings(DELAYED), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(off.posts, [], 'a false global never heals');
});

test('reconcile: the per-NPC registration path leaves a persisted delayed mapping at count 0 alone', async () => {
    const { m, posts } = harness(() => OK, { globals: { kp_store_picked: true }, scenario: { rooms: { r1: {} } }, fired: [] });
    await new Promise(r => setTimeout(r, 30));
    globalThis.window.npcManager.npcs.set('n1', { eventMappings: DELAYED });
    m.reconcileGatedTasks('n1');
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, [], 'its timer may still be running');
});

test('reconcile: a delayed persisted endingCheck mapping at count 0 does not heal while a sibling is held (scenario A)', async () => {
    const maps = [{ ...EC[0], delayMs: 5000 }];
    // The record names another mapping (index 3): this one stood down and never ran, count 0.
    const { posts } = harness(() => OK, {
        globals: { kp_store_picked: true, __ending_held: heldRec({ handlerIndex: 3 }) }, scenario: scenarioWithMappings(maps), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, []);
    // Ran (count > 0) under the same other-mapping hold: still heals by the count rule.
    const ran = harness(() => OK, {
        globals: { kp_store_picked: true, __ending_held: heldRec({ handlerIndex: 3 }) }, scenario: scenarioWithMappings(maps), fired: FIRED });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(ran.posts, ['gated']);
});

test('reconcile: a delayed persisted endingCheck mapping never takes the load-time delayed shortcut (scenario B)', async () => {
    const maps = [{ ...EC[0], delayMs: 5000 }];
    const { posts } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(maps), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, [], 'no hold, count 0: the normal count rule leaves it alone');
    const ran = harness(() => OK, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(maps), fired: FIRED });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(ran.posts, ['gated'], 'count > 0 heals as normal');
});

test('reconcile: an unsaved delayed endingCheck mapping never takes the load-time delayed shortcut', async () => {
    const maps = [{ eventPattern: 'global_variable_changed:kp_store_picked', condition: 'value === true',
                    endingCheck: true, delayMs: 5000, completeTask: 'gated' }];
    const { posts } = harness(() => OK, {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(maps), fired: [] });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, [], 'unsaved, delayed, endingCheck: left alone on load');
});

test('reconcile: a non-retryable refusal is not re-posted or re-toasted on later registrations', async () => {
    const alerts = [];
    const { m, posts } = harness(() => ({ success: false, error: 'Not available yet' }), {
        globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER), fired: FIRED, alerts });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated']);
    assert.equal(alerts.length, 1, 'one Objective Blocked toast');
    assert.equal(m.taskIndex.gated.status, 'active');
    for (let i = 0; i < 3; i++) { m.reconcileGatedTasks(); m.reconcileGatedTasks('n1'); }
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, ['gated'], 'no repeat POST');
    assert.equal(alerts.length, 1, 'no repeat toast');
});

test('reconcile: a skipped task is not reconciled', async () => {
    const tasks = aims(); tasks[0].tasks[0].status = 'skipped';
    const { posts } = harness(() => OK, { globals: { kp_store_picked: true },
        scenario: scenarioWithMappings(TRIGGER), fired: FIRED, tasks });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, []);
});

// --- npc-manager registration hook (the real registerNPC) ---

test('npc-manager: registerNPC re-runs the reconcile for the new NPC only when a gated task is active', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { pathToFileURL } = await import('node:url');
    const dir = mkdtempSync(join(tmpdir(), 's7-npcm-'));
    const rd = (p) => readFileSync(join(js, p), 'utf8');
    writeFileSync(join(dir, 'parse-literal.mjs'), rd('utils/parse-literal.js'));
    writeFileSync(join(dir, 'npc-los.mjs'), rd('systems/npc-los.js'));
    writeFileSync(join(dir, 'talk-busy.mjs'), rd('systems/talk-busy.js'));
    writeFileSync(join(dir, 'timed-text-hold.mjs'), rd('systems/timed-text-hold.js'));
    writeFileSync(join(dir, 'phone-chat-speaker.mjs'), rd('minigames/phone-chat/phone-chat-speaker.js'));
    writeFileSync(join(dir, 'npc-manager.mjs'), rd('systems/npc-manager.js').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
    const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

    const onlyGated = aims(); onlyGated[0].tasks = onlyGated[0].tasks.filter(t => t.taskId !== 'second');
    const { m, posts } = harness(() => OK, { globals: { kp_store_picked: true }, scenario: { rooms: { r1: {} } }, fired: FIRED, tasks: onlyGated });
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(posts, []);
    const bus = { on() {}, off() {}, emit() {}, registerNPC() {}, unregisterNPC() {} };
    const mgr = new NPCManager(bus, {});
    globalThis.window.objectivesManager = m;
    globalThis.window.npcManager = mgr;
    mgr.triggeredEvents.set(FIRED[0], { count: 1, lastTime: 1 });
    let calls = 0;
    const orig = m.reconcileGatedTasks.bind(m);
    m.reconcileGatedTasks = (id) => { calls++; return orig(id); };

    mgr.registerNPC('other', { npcType: 'person' });   // no mappings: the hook does nothing
    assert.equal(calls, 0, 'no mappings, no reconcile');
    mgr.registerNPC('n1', { npcType: 'person', eventMappings: TRIGGER });
    await new Promise(r => setTimeout(r, 30));
    assert.equal(calls, 1);
    assert.deepEqual(posts, ['gated'], 'the late registration completed the task');
    assert.equal(m.taskIndex.gated.status, 'completed');

    mgr.registerNPC('n2', { npcType: 'person', eventMappings: TRIGGER });
    assert.equal(calls, 1, 'no active gated task left: a registration is a no-op');
});

test('reconcile: a task the retry queue already owns is not posted a second time', async () => {
    const { m, posts } = harness(() => REFUSE, { globals: { kp_store_picked: true }, scenario: scenarioWithMappings(TRIGGER), fired: FIRED });
    await new Promise(r => setTimeout(r, 30));
    assert.ok(m.retryQueue.has('gated'));
    const before = posts.length;
    m.reconcileGatedTasks(); m.reconcileGatedTasks();
    await new Promise(r => setTimeout(r, 30));
    assert.equal(posts.length, before, 'queued tasks are left to the queue');
});
