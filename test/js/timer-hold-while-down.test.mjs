// Scenario timers hold their beat while the player is knocked out (or Respawn is under way), and fire
// once when the player is up, the Mission Brief has closed and no chat, notes screen, modal or VM view
// is open. A timer with `fireWhileKnockedOut: true` fires on time as before. A timer restored already
// overdue by a reload waits for the same release (memory only, nothing new is saved).
// Run with: node test/js/timer-hold-while-down.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// A tiny real emitter, so a timer's setGlobal can cancel another timer through cancelOnGlobal
const makeEmitter = () => {
    const subs = new Map();
    return {
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        emit(ev, payload) { for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};

let ko = false;
let openScene = null;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: makeEmitter(),
    isVmContextActive: () => false,
    playerIsKnockedOut: () => ko,
    MinigameFramework: { isOpen: (name) => openScene === name }
};
// applyActions stub: records each run and lets a test hook what an action does (open a chat)
globalThis.__actionsRun = [];
globalThis.__onActions = null;
const applyUrl = dataUrl('export function applyActions(actions, ctx) { globalThis.__actionsRun.push(ctx.source); globalThis.__onActions?.(actions, ctx); return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

const reset = () => {
    ko = false; openScene = null;
    window.breakEscapeRespawning = undefined;
    window.missionBriefPending = undefined;
    window.gameState.globalVariables = {};
    window.eventDispatcher = makeEmitter();
    globalThis.__actionsRun = [];
    globalThis.__onActions = null;
};
// Fired timers, in order, read from the global each one sets (the real setGlobal path runs)
const firedLog = () => {
    const log = [];
    const emit = window.eventDispatcher.emit.bind(window.eventDispatcher);
    window.eventDispatcher.emit = (ev, p) => { if (p?.source === 'scenario-timer') log.push(p.varName); emit(ev, p); };
    return log;
};
const build = (timers, opts) => quiet(() => new ScenarioTimerDispatcher({ timers }, opts));
const tick = (d, t) => quiet(() => d.update(t));

const clock = (extra = {}) => ({ id: 'clock', startOnGlobal: 'clock_on', delayMs: 600000, setGlobal: { clock_done: true }, actions: [{ type: 'hint' }], ...extra });

test('a due timer holds while the player is knocked out, and the clock keeps counting', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.clock_on = true;
    const d = build([clock()]);
    const startedAt = d._timerStartTimes.get('clock');
    ko = true;
    for (let i = 0; i < 20; i++) tick(d, startedAt + 600000 + i * 1000);
    assert.deepEqual(log, [], 'nothing fired under the card');
    assert.deepEqual(globalThis.__actionsRun, [], 'no action ran under the card');
    assert.equal(d.isDone('clock'), false);
    assert.equal(window.gameState.globalVariables.clock_done, undefined);
    assert.equal(d._timerStartTimes.get('clock'), startedAt, 'the start time is not moved: the clock reads 00:00, not paused');
    ko = false;
    tick(d, startedAt + 700000);
    assert.deepEqual(log, ['clock_done'], 'fires once the player is up');
    assert.deepEqual(globalThis.__actionsRun, ['timer:clock']);
    tick(d, startedAt + 701000);
    assert.equal(log.length, 1, 'once only');
});

test('the hold covers Respawn under way (HP already reset, page not reloaded yet)', () => {
    reset();
    const log = firedLog();
    const d = build([{ id: 'plain', delayMs: 1000, setGlobal: { plain_done: true } }]);
    window.breakEscapeRespawning = true;
    tick(d, d.startTime + 5000);
    assert.deepEqual(log, []);
    window.breakEscapeRespawning = false;
    tick(d, d.startTime + 5016);
    assert.deepEqual(log, ['plain_done']);
});

test('a playerIsKnockedOut that throws reads as up', () => {
    reset();
    const log = firedLog();
    const was = window.playerIsKnockedOut;
    window.playerIsKnockedOut = () => { throw new Error('no health yet'); };
    try {
        const d = build([{ id: 'plain', delayMs: 1000, setGlobal: { plain_done: true } }]);
        tick(d, d.startTime + 1000);
        assert.deepEqual(log, ['plain_done']);
    } finally { window.playerIsKnockedOut = was; }
});

test('fireWhileKnockedOut: true fires on time under the card', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.clock_on = true;
    const d = build([clock({ fireWhileKnockedOut: true })]);
    ko = true;
    tick(d, d._timerStartTimes.get('clock') + 600000);
    assert.deepEqual(log, ['clock_done']);
    assert.ok(d.isDone('clock'));
});

test('fireWhileKnockedOut: true restored overdue fires at once, brief or not', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.clock_on = true;
    window.missionBriefPending = true;
    const d = build([
        clock({ fireWhileKnockedOut: true }),
        { id: 'plain', delayMs: 1000, fireWhileKnockedOut: true, setGlobal: { plain_done: true } }
    ], { saved: { elapsedMs: 700000, fired: [], cancelled: [], started: { clock: 650000 } } });
    tick(d, Date.now());
    assert.deepEqual(log, ['clock_done', 'plain_done']);
});

test('a held timer is saved as started with its run time past the delay, never as fired', () => {
    reset();
    window.gameState.globalVariables.clock_on = true;
    const d = build([clock()]);
    const startedAt = d._timerStartTimes.get('clock');
    ko = true;
    tick(d, startedAt + 600500);
    const saved = d.exportState(startedAt + 601000);
    assert.ok(saved.started.clock >= 600000, `run time ${saved.started.clock}`);
    assert.ok(!saved.fired.includes('clock'));
    assert.ok(!saved.cancelled.includes('clock'));
});

test('after a reload an overdue timer waits for the Mission Brief and any open chat, then fires once', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.clock_on = true;
    window.missionBriefPending = true;
    const d = build([clock()], { saved: { elapsedMs: 700000, fired: [], cancelled: [], started: { clock: 650000 } } });
    const now = Date.now();
    for (let i = 0; i < 10; i++) tick(d, now + i * 100);
    assert.deepEqual(log, [], 'held while the brief is pending');
    window.missionBriefPending = false;
    openScene = 'notes';  // the brief itself, open in the notes screen
    tick(d, now + 2000);
    assert.deepEqual(log, [], 'held while the brief is open');
    openScene = 'person-chat';  // a chat that opens straight after the brief
    for (let i = 0; i < 50; i++) tick(d, now + 3000 + i * 1000);
    assert.deepEqual(log, [], 'held while a chat is open');
    openScene = null;
    tick(d, now + 60000);
    assert.deepEqual(log, ['clock_done'], 'fires on the first free frame');
    // Never twice: a page built from what this one saves holds it as fired
    const saved = d.exportState(now + 61000);
    assert.ok(saved.fired.includes('clock'));
    const log2 = firedLog();
    const d2 = build([clock()], { saved });
    tick(d2, now + 62000);
    assert.deepEqual(log2, []);
    assert.ok(d2.isDone('clock'));
});

test('several overdue timers restored at once all fire, once each, after a chat open at load closes', () => {
    reset();
    const log = firedLog();
    for (const k of ['a_on', 'b_on', 'c_on']) window.gameState.globalVariables[k] = true;
    const timers = ['a', 'b', 'c'].map(id => ({ id, startOnGlobal: `${id}_on`, delayMs: 1000, setGlobal: { [`${id}_done`]: true } }));
    openScene = 'person-chat';
    const d = build(timers, { saved: { elapsedMs: 9000, fired: [], cancelled: [], started: { a: 5000, b: 2000, c: 1000 } } });
    const now = Date.now();
    for (let i = 0; i < 100; i++) tick(d, now + i * 1000);
    assert.deepEqual(log, []);
    openScene = null;
    tick(d, now + 200000);
    assert.deepEqual(log, ['a_done', 'b_done', 'c_done']);
    tick(d, now + 201000);
    assert.equal(log.length, 3);
});

test('a plain timer restored overdue waits for the brief too', () => {
    reset();
    const log = firedLog();
    window.missionBriefPending = true;
    const d = build([{ id: 'plain', delayMs: 1000, setGlobal: { plain_done: true } }], { saved: { elapsedMs: 5000, fired: [], cancelled: [], started: {} } });
    tick(d, Date.now());
    assert.deepEqual(log, []);
    window.missionBriefPending = false;
    tick(d, Date.now());
    assert.deepEqual(log, ['plain_done']);
});

test('regression: a restored overdue timer fires on the first frame when the player is up and free', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.clock_on = true;
    const d = build([clock()], { saved: { elapsedMs: 700000, fired: [], cancelled: [], started: { clock: 650000 } } });
    tick(d, Date.now());
    assert.deepEqual(log, ['clock_done']);
});

test('a new game (no save) is not gated by the brief: a timer not yet due behaves as before', () => {
    reset();
    const log = firedLog();
    window.missionBriefPending = true;
    const d = build([{ id: 'zero', delayMs: 0, setGlobal: { zero_done: true } }]);
    tick(d, d.startTime);
    assert.deepEqual(log, ['zero_done'], 'no save, so nothing was restored overdue');
});

test('two timers held together fire on the release frame in array order', () => {
    reset();
    const log = firedLog();
    const d = build([
        { id: 'one', delayMs: 1000, setGlobal: { one_done: true } },
        { id: 'two', delayMs: 2000, setGlobal: { two_done: true } }
    ]);
    ko = true;
    tick(d, d.startTime + 3000);
    assert.deepEqual(log, []);
    ko = false;
    tick(d, d.startTime + 3016);
    assert.deepEqual(log, ['one_done', 'two_done']);
});

test('if the first held timer sets the second one\'s cancelOnGlobal, the second is cancelled', () => {
    reset();
    const log = firedLog();
    const d = build([
        { id: 'one', delayMs: 1000, setGlobal: { one_done: true } },
        { id: 'two', delayMs: 1000, cancelOnGlobal: 'one_done', setGlobal: { two_done: true } }
    ]);
    ko = true;
    tick(d, d.startTime + 3000);
    ko = false;
    tick(d, d.startTime + 3016);
    assert.deepEqual(log, ['one_done']);
    assert.ok(d._cancelledTimers.has('two'));
    assert.ok(!d.firedTimers.has('two'));
});

test('if the first held timer\'s own action opens a chat, the second waits for it to close', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.x_on = true;
    window.gameState.globalVariables.y_on = true;
    globalThis.__onActions = (actions, ctx) => { if (ctx.source === 'timer:x') openScene = 'person-chat'; };
    const timers = [
        { id: 'x', startOnGlobal: 'x_on', delayMs: 1000, setGlobal: { x_done: true }, actions: [{ type: 'start_conversation' }] },
        { id: 'y', startOnGlobal: 'y_on', delayMs: 1000, setGlobal: { y_done: true } }
    ];
    const d = build(timers, { saved: { elapsedMs: 9000, fired: [], cancelled: [], started: { x: 5000, y: 5000 } } });
    const now = Date.now();
    tick(d, now);
    assert.deepEqual(log, ['x_done'], 'x fired and its chat opened');
    assert.ok(d.isDone('x'), 'x is fired at once: the chat it opened cannot hold it again');
    tick(d, now + 5000);
    assert.deepEqual(log, ['x_done'], 'y does not fire under the chat');
    openScene = null;
    tick(d, now + 6000);
    assert.deepEqual(log, ['x_done', 'y_done']);
});

test('cancelOnGlobal set while held: cancelled, never fires', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.clock_on = true;
    const d = build([clock({ cancelOnGlobal: 'defused' })]);
    const startedAt = d._timerStartTimes.get('clock');
    ko = true;
    tick(d, startedAt + 600000);
    window.gameState.globalVariables.defused = true;
    window.eventDispatcher.emit('global_variable_changed:defused', { value: true });
    ko = false;
    tick(d, startedAt + 610000);
    assert.deepEqual(log, []);
    assert.deepEqual(globalThis.__actionsRun, []);
    assert.ok(d._cancelledTimers.has('clock'));
});

test('condition is read at release, not at the due time', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.armed = true;
    const d = build([{ id: 'cond', delayMs: 1000, condition: 'globalVars.armed', setGlobal: { cond_done: true } }]);
    ko = true;
    tick(d, d.startTime + 1000);
    window.gameState.globalVariables.armed = false;
    ko = false;
    tick(d, d.startTime + 2000);
    assert.deepEqual(log, [], 'condition false at release: skipped');
    assert.ok(d.isDone('cond'), 'skipped counts as done, as today');
});

test('a waitUntilIdle timer held by the knockout still waits for an open chat once up', () => {
    reset();
    const log = firedLog();
    const d = build([{ id: 'w', delayMs: 1000, waitUntilIdle: true, setGlobal: { w_done: true } }]);
    ko = true;
    tick(d, d.startTime + 2000);
    ko = false; openScene = 'phone-chat';
    tick(d, d.startTime + 3000);
    assert.deepEqual(log, []);
    openScene = null;
    tick(d, d.startTime + 4000);
    assert.deepEqual(log, ['w_done']);
});

test('a holdWhileForced timer is held by the knockout like any other', () => {
    reset();
    const log = firedLog();
    window.gameState.globalVariables.clock_on = true;
    const d = build([clock({ holdWhileForced: true })]);
    const startedAt = d._timerStartTimes.get('clock');
    ko = true;
    tick(d, startedAt + 600000);
    tick(d, startedAt + 601000);
    assert.deepEqual(log, []);
    assert.equal(d._timerStartTimes.get('clock'), startedAt, 'no forced minigame, so its start is not moved');
    ko = false;
    tick(d, startedAt + 602000);
    assert.deepEqual(log, ['clock_done']);
});

test('a timer held by the knockout in this page waits for the brief and a chat once up', () => {
    reset();
    const log = firedLog();
    const d = build([{ id: 'plain', delayMs: 1000, setGlobal: { plain_done: true } }]);
    ko = true;
    tick(d, d.startTime + 2000);
    ko = false; window.missionBriefPending = true;
    tick(d, d.startTime + 3000);
    assert.deepEqual(log, []);
    window.missionBriefPending = false; openScene = 'person-chat';
    tick(d, d.startTime + 4000);
    assert.deepEqual(log, []);
    openScene = null;
    tick(d, d.startTime + 5000);
    assert.deepEqual(log, ['plain_done']);
});
