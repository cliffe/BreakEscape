// window.__test.advanceScenarioClock (systems/test-bridge/scenario-clock.js), driven against the real
// ScenarioTimerDispatcher and the real GameClock: a large jump fires each due timer once and in due order,
// timers a fired timer starts count only the rest of the jump, dormant, cancelled and held timers behave as
// in play, bad values are refused, and a save then a reload neither refires a timer nor undoes the jump.
// Run with: node test/js/test-bridge-advance-scenario-clock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let handlers = {};
let openScene = null;
const log = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on(e, h) { (handlers[e] ||= []).push(h); },
        off(e, h) { handlers[e] = (handlers[e] || []).filter(x => x !== h); },
        emit(e, p) { if (e.startsWith('global_variable_changed:')) log.push(`set:${p.varName}`); (handlers[e] || []).slice().forEach(h => h(p)); }
    },
    isVmContextActive: () => false,
    MinigameFramework: { isOpen: (name) => openScene === name, currentMinigame: null }
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
const { GameClock } = await import(join(js, 'systems/game-clock.js'));
const { advanceScenarioClock, MAX_STEPS } = await import(join(js, 'systems/test-bridge/scenario-clock.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const NOW = 5_000_000;
const realNow = Date.now;

/** A fresh game at NOW: real clock and dispatcher, a timer UI copy, globals cleared. */
function game(timers, { saved = null, clockSaved = null } = {}) {
    handlers = {};
    log.length = 0;
    openScene = null;
    window.MinigameFramework.currentMinigame = null;
    window.breakEscapeSessionOverlayShowing = false;
    Date.now = () => NOW;
    const gameClock = new GameClock({ saved: clockSaved, now: NOW });
    window.gameClock = gameClock;
    const dispatcher = quiet(() => ScenarioTimerDispatcher.forGame({ timers }, gameClock, saved, clockSaved?.elapsedMs));
    window.scenarioTimerDispatcher = dispatcher;
    // ui/scenario-timer.js's own copy: a startOnGlobal timer starts at Date.now() when its global goes on
    const timerUI = { timers, startTime: NOW, _timerStartTimes: new Map(timers.filter(t => t.startOnGlobal).map(t => [t.id, null])) };
    for (const t of timers.filter(t => t.startOnGlobal)) {
        window.eventDispatcher.on(`global_variable_changed:${t.startOnGlobal}`, () => {
            if (timerUI._timerStartTimes.get(t.id) === null) timerUI._timerStartTimes.set(t.id, Date.now());
        });
    }
    return { gameClock, dispatcher, timerUI };
}
const jump = (ms, deps, extra = {}) => quiet(() => advanceScenarioClock(ms, { ...deps, ...extra }));
const remaining = (d, t) => t.delayMs - (Date.now() - d.getTimerStartTime(t));

test.afterEach(() => { Date.now = realNow; });

test('refuses negative, non-finite and non-number values and changes nothing', () => {
    const t = { id: 'a', delayMs: 10000, setGlobal: { a: true } };
    window.gameState.globalVariables = {};
    const g = game([t]);
    for (const [bad, reason] of [[-1, 'negative'], [NaN, 'not-finite'], [Infinity, 'not-finite'], [-Infinity, 'not-finite'],
        ['5000', 'not-a-number'], [null, 'not-a-number'], [undefined, 'not-a-number'], [{}, 'not-a-number']]) {
        const r = jump(bad, g);
        assert.equal(r.ok, false, `refuses ${String(bad)}`);
        assert.equal(r.reason, reason);
    }
    assert.equal(g.dispatcher.startTime, NOW);
    assert.equal(g.gameClock.startTime, NOW);
    assert.equal(g.dispatcher.isDone('a'), false);
    assert.deepEqual(jump(1000, {}), { ok: false, reason: 'no-dispatcher' });
});

test('a large jump fires every due timer once, in due order, whatever the array order', () => {
    const timers = [
        { id: 'late', delayMs: 30000, setGlobal: { late: true } },
        { id: 'early', delayMs: 10000, setGlobal: { early: true } },
        { id: 'mid', delayMs: 20000, setGlobal: { mid: true } },
        { id: 'never', delayMs: 600000, setGlobal: { never: true } }
    ];
    window.gameState.globalVariables = {};
    const g = game(timers);
    const r = jump(60000, g);
    assert.equal(r.ok, true);
    assert.deepEqual(r.fired, ['early', 'mid', 'late']);
    assert.deepEqual(log, ['set:early', 'set:mid', 'set:late']);
    assert.equal(r.truncated, false);
    // Moved, not fired twice: another update and a zero jump fire nothing
    quiet(() => g.dispatcher.update(Date.now()));
    assert.deepEqual(jump(0, g).fired, []);
    assert.equal(log.length, 3);
    // Every clock moved by the jump
    assert.equal(g.gameClock.elapsedMs(), 60000);
    assert.equal(g.timerUI.startTime, NOW - 60000);
    assert.equal(remaining(g.dispatcher, timers[3]), 540000);
});

test('a timer started by a fired timer counts only the rest of the jump', () => {
    const timers = [
        { id: 'trigger', delayMs: 10000, setGlobal: { go: true } },
        { id: 'chained', delayMs: 15000, startOnGlobal: 'go', setGlobal: { chained: true } },
        { id: 'plain', delayMs: 20000, setGlobal: { plain: true } }
    ];
    window.gameState.globalVariables = {};
    let g = game(timers);
    let r = jump(30000, g);
    assert.deepEqual(r.fired, ['trigger', 'plain', 'chained'], 'chained is due at 25 s, after plain at 20 s');

    window.gameState.globalVariables = {};
    g = game(timers);
    r = jump(20000, g);
    assert.deepEqual(r.fired, ['trigger', 'plain']);
    assert.equal(remaining(g.dispatcher, timers[1]), 5000, 'started at 10 s, so 5 s of its 15 s are left');
    assert.equal(g.timerUI._timerStartTimes.get('chained'), NOW - 10000, 'the HUD copy started at the same moment');
});

test('dormant, cancelled and forced-held timers behave as in play', () => {
    const timers = [
        { id: 'dormant', delayMs: 1000, startOnGlobal: 'never_set', setGlobal: { d: true } },
        { id: 'cancelled', delayMs: 5000, cancelOnGlobal: 'stop', setGlobal: { c: true } },
        { id: 'stopper', delayMs: 2000, setGlobal: { stop: true } },
        { id: 'held', delayMs: 3000, startOnGlobal: 'held_on', holdWhileForced: true, setGlobal: { h: true } }
    ];
    window.gameState.globalVariables = { held_on: true };
    const g = game(timers);
    // A forced call is playing its lines (no way out, no choice on screen)
    window.MinigameFramework.currentMinigame = { params: { disableClose: true }, container: { querySelectorAll: () => [] } };
    const r = jump(60000, g);
    assert.deepEqual(r.fired, ['stopper']);
    assert.deepEqual(r.cancelled, ['cancelled']);
    assert.equal(g.dispatcher.isDone('dormant'), false);
    assert.equal(g.dispatcher.getTimerStartTime(timers[0]), null, 'still dormant');
    assert.equal(g.dispatcher.isDone('held'), false, 'a holdWhileForced timer does not run under a forced call');
    assert.equal(remaining(g.dispatcher, timers[3]), 3000);
    // The call ends: now the held timer counts
    window.MinigameFramework.currentMinigame = null;
    assert.deepEqual(jump(3000, g).fired, ['held']);
});

test('a waitUntilIdle timer due while the player is busy is reported waiting and fires once they are free', () => {
    const timers = [{ id: 'radio', delayMs: 10000, waitUntilIdle: true, setGlobal: { radio: true } }];
    window.gameState.globalVariables = {};
    const g = game(timers);
    openScene = 'person-chat';
    const r = jump(20000, g);
    assert.deepEqual(r.fired, []);
    assert.deepEqual(r.waiting, ['radio']);
    openScene = null;
    quiet(() => g.dispatcher.update(Date.now()));
    assert.equal(g.dispatcher.isDone('radio'), true);
});

test('refuses under the load overlay and while the game is paused', () => {
    window.gameState.globalVariables = {};
    const g = game([{ id: 'a', delayMs: 1000 }]);
    window.breakEscapeSessionOverlayShowing = true;
    assert.equal(jump(5000, g).reason, 'load-overlay');
    window.breakEscapeSessionOverlayShowing = false;
    assert.equal(jump(5000, g, { isPaused: () => true }).reason, 'game-paused');
    assert.equal(g.dispatcher.isDone('a'), false);
});

test('a save then a reload neither refires a timer nor undoes the jump', () => {
    const timers = [
        { id: 'first', delayMs: 60000, setGlobal: { first: true } },
        { id: 'second', delayMs: 300000, setGlobal: { second: true } },
        { id: 'run', delayMs: 120000, startOnGlobal: 'first', setGlobal: { run: true } }
    ];
    window.gameState.globalVariables = {};
    const g = game(timers);
    const r = jump(100000, g);
    assert.deepEqual(r.fired, ['first']);
    // state-sync.js sends gameClock.exportState() with the dispatcher's block as .timers
    const clockSaved = g.gameClock.exportState();
    clockSaved.timers = g.dispatcher.exportState();
    assert.equal(clockSaved.elapsedMs, 100000);
    assert.deepEqual(clockSaved.timers.fired, ['first']);
    assert.equal(clockSaved.timers.started.run, 40000);

    // Reload: globals as the server kept them, a new clock and dispatcher from the save
    const globals = { ...window.gameState.globalVariables };
    window.gameState.globalVariables = globals;
    const g2 = game(timers, { saved: clockSaved.timers, clockSaved });
    quiet(() => g2.dispatcher.update(Date.now()));
    assert.equal(log.length, 0, 'nothing fires again on load');
    assert.equal(g2.dispatcher.isDone('first'), true);
    assert.equal(g2.gameClock.elapsedMs(), 100000, 'the jump is kept');
    assert.equal(remaining(g2.dispatcher, timers[1]), 200000);
    assert.equal(remaining(g2.dispatcher, timers[2]), 80000);
    // and the next jump carries on from there
    assert.deepEqual(jump(200000, g2).fired, ['run', 'second']);
});

test('NPC timed texts and mail jobs move with the timers and keep their place in the order', () => {
    const timers = [
        { id: 't10', delayMs: 10000, setGlobal: { t10: true } },
        { id: 't20', delayMs: 20000, setGlobal: { quiet: true } }
    ];
    window.gameState.globalVariables = {};
    const g = game(timers);
    // A stand-in NPC manager with the fields the jump reads; delivery as _checkTimedMessages does it
    const npcManager = {
        gameStartTime: NOW,
        timedMessages: [
            { id: 'text15', triggerTime: 15000, delivered: false, skipIfGlobal: 'quiet' },
            { id: 'text25', triggerTime: 25000, delivered: false, skipIfGlobal: 'quiet' }
        ],
        timedConversations: [{ npcId: 'helen', targetKnot: 'trace', triggerTime: 18000, delivered: false }],
        _checkTimedMessages() {
            const elapsed = Date.now() - this.gameStartTime;
            for (const m of this.timedMessages.filter(m => !m.delivered && elapsed >= m.triggerTime).sort((a, b) => a.triggerTime - b.triggerTime)) {
                log.push(window.gameState.globalVariables[m.skipIfGlobal] ? `skip:${m.id}` : `text:${m.id}`);
                m.delivered = true;
            }
            for (const c of this.timedConversations) if (!c.delivered && elapsed >= c.triggerTime) { c.delivered = true; log.push(`call:${c.npcId}`); }
        }
    };
    const mailScheduler = { _due: new Map([['job1', NOW + 12000]]), state: { jobs: [{ jobId: 'job1' }] } };
    const first = jump(30000, g, { npcManager, mailScheduler });
    assert.equal(first.stopped, 'conversation');
    assert.equal(first.advancedMs, 18000);
    assert.equal(first.leftMs, 12000);
    assert.deepEqual(first.conversations, ['helen:trace']);
    const r = jump(first.leftMs, g, { npcManager, mailScheduler });
    assert.equal(r.stopped, null);
    assert.deepEqual(log, ['set:t10', 'text:text15', 'call:helen', 'set:quiet', 'skip:text25'],
        'the 15 s text goes before the 20 s timer sets its skip global');
    assert.deepEqual([...first.texts, ...r.texts], ['text15', 'text25']);
    assert.equal(npcManager.gameStartTime, NOW - 30000);
    assert.equal(mailScheduler._due.get('job1'), NOW - 18000, 'the mail job is 18 s overdue, so the next mail tick sends it');
});

test('a jump with very many due points is applied in full and says it was cut short', () => {
    const timers = Array.from({ length: MAX_STEPS + 20 }, (_, i) => ({ id: `t${i}`, delayMs: (i + 1) * 1000 }));
    window.gameState.globalVariables = {};
    const g = game(timers);
    const r = jump((MAX_STEPS + 20) * 1000, g);
    assert.equal(r.truncated, true);
    assert.equal(r.fired.length, MAX_STEPS + 20, 'every timer still fires once');
    assert.equal(g.gameClock.elapsedMs(), (MAX_STEPS + 20) * 1000);
});

/** A stand-in NPC manager: delivery as _checkTimedMessages does it, holds left to the test. */
function manager({ messages = [], conversations = [], deliver = () => {} } = {}) {
    return {
        gameStartTime: NOW, timedMessages: messages, timedConversations: conversations,
        _scriptedCallQueue: [], _delayedMappings: new Map(),
        _checkTimedMessages() {
            const elapsed = Date.now() - this.gameStartTime;
            for (const m of this.timedMessages) if (!m.delivered && elapsed >= m.triggerTime) deliver(m, elapsed);
            for (const c of this.timedConversations) if (!c.delivered && elapsed >= c.triggerTime) c.delivered = true;
        }
    };
}

test('a timed conversation stops the jump before a later idle-gated timer; the rest fires it once', () => {
    const timers = [
        { id: 'same', delayMs: 20000, setGlobal: { same: true } },
        { id: 'idle', delayMs: 30000, idleForMs: 5000, setGlobal: { idle: true } }
    ];
    window.gameState.globalVariables = {};
    const g = game(timers);
    const npcManager = manager({ conversations: [{ npcId: 'helen', targetKnot: 'trace', triggerTime: 20000, delivered: false }] });
    const r = jump(60000, g, { npcManager });
    assert.equal(r.stopped, 'conversation');
    assert.equal(r.advancedMs, 20000);
    assert.equal(r.leftMs, 40000);
    assert.deepEqual(r.fired, ['same'], 'a timer due at the same moment still fires; the idle one has not');
    assert.equal(g.gameClock.elapsedMs(), 20000);
    const rest = jump(r.leftMs, g, { npcManager });
    assert.equal(rest.stopped, null);
    assert.equal(rest.leftMs, 0);
    assert.deepEqual(rest.fired, ['idle']);
    assert.equal(log.filter(l => l === 'set:idle').length, 1);
});

test('a timed conversation dropped by its skipIfGlobal stops the jump once, and the rest carries on', () => {
    window.gameState.globalVariables = { helen_gone: true };
    const g = game([{ id: 'late', delayMs: 30000, setGlobal: { late: true } }]);
    const npcManager = manager({ conversations: [
        { npcId: 'helen', targetKnot: 'trace', triggerTime: 20000, skipIfGlobal: 'helen_gone', delivered: false }] });
    const first = jump(40000, g, { npcManager });
    assert.equal(first.stopped, 'conversation');
    assert.equal(first.leftMs, 20000);
    assert.equal(first.pendingConversations, 0, 'nothing is waiting to open');
    const rest = jump(first.leftMs, g, { npcManager });
    assert.equal(rest.stopped, null);
    assert.equal(rest.leftMs, 0);
    assert.deepEqual(rest.fired, ['late']);
});

test('a conversation already waiting moves nothing and is counted', () => {
    window.gameState.globalVariables = {};
    const g = game([{ id: 'a', delayMs: 1000 }]);
    const queued = manager();
    queued._scriptedCallQueue.push({ npcId: 'helen', combatHeld: true });
    const ringer = (state, opened) => ({ queueLength: () => 0, current: () => ({ state, opened }) });
    for (const extra of [{ npcManager: queued }, { phoneRinger: ringer('ringing') }, { phoneRinger: ringer('connected', false) },
        { phoneRinger: { queueLength: () => 1, current: () => null } },
        { npcManager: Object.assign(manager(), { _scriptedCall: { npcId: 'helen', minigame: null } }) }]) {
        const r = jump(5000, g, extra);
        assert.equal(r.stopped, 'conversation');
        assert.equal(r.advancedMs, 0);
        assert.equal(r.leftMs, 5000);
        assert.equal(r.pendingConversations, 1);
        assert.deepEqual(r.fired, []);
    }
    assert.equal(g.gameClock.elapsedMs(), 0);
    // An open call does not stop it
    const r = jump(5000, g, { phoneRinger: ringer('connected', true) });
    assert.equal(r.stopped, null);
    assert.deepEqual(r.fired, ['a']);
});

test('a call that starts ringing during the jump stops it, also on the truncated path', () => {
    for (const count of [1, MAX_STEPS + 5]) {
        const timers = Array.from({ length: count }, (_, i) => ({ id: `t${i}`, delayMs: (i + 1) * 1000 }));
        window.gameState.globalVariables = {};
        const g = game(timers);
        const due = count === 1 ? 1000 : count * 1000;
        const phoneRinger = { queueLength: () => 0, current: () => (Date.now() - g.dispatcher.startTime >= due ? { state: 'ringing' } : null) };
        const r = jump(due + 9000, g, { phoneRinger });
        assert.equal(r.stopped, 'conversation');
        assert.equal(r.fired.length, count);
        if (count === 1) assert.equal(r.leftMs, 9000);
    }
});

test('a held text is offered at its cap, so it goes before a later timer', () => {
    for (const [extra, cap] of [[{ waitUntilIdle: true, maxWaitMs: 7000 }, 7000], [{ waitUntilIdle: true }, 120000], [{}, 120000]]) {
        window.gameState.globalVariables = {};
        const g = game([{ id: 'after', delayMs: 10000 + cap + 5000, setGlobal: { after: true } }]);
        // Held (busy, or a connected call) until the cap, as _heldForIdle and _heldForCall release it
        const npcManager = manager({
            messages: [{ id: 'held', triggerTime: 10000, delivered: false, ...extra }],
            deliver(m, elapsed) { if (elapsed - m.triggerTime >= cap) { m.delivered = true; log.push(`text:${m.id}@${elapsed}`); } }
        });
        jump(300000, g, { npcManager });
        assert.deepEqual(log, [`text:held@${10000 + cap}`, 'set:after']);
    }
});

test('delayed mappings still waiting are counted, and 0 when there is no record', () => {
    window.gameState.globalVariables = {};
    const g = game([]);
    const npcManager = manager();
    npcManager._delayedMappings.set('helen', new Map([['event:0', 1], ['bark:1', 2], ['earshot:1', 3]]));
    assert.equal(jump(1000, g, { npcManager }).pendingDelayedMappings, 2);
    assert.equal(jump(1000, g).pendingDelayedMappings, 0);
});

test('an idleForMs timer past two caps still waits out a quiet spell after the last chat', () => {
    const timers = [{ id: 'nudge', delayMs: 10000, idleForMs: 60000, idleMaxWaitMs: 20000, setGlobal: { nudge: true } }];
    window.gameState.globalVariables = {};
    const g = game(timers);
    openScene = 'person-chat';
    const busy = jump(70000, g);
    assert.deepEqual(busy.fired, []);
    assert.deepEqual(busy.waiting, ['nudge']);
    openScene = null;
    // Past delay + 2 caps: 30 s (CAP_GRACE_MS) from the chat closing, not the 60 s idleForMs
    assert.deepEqual(jump(29000, g).fired, []);
    assert.deepEqual(jump(1000, g).fired, ['nudge']);
});

test('waitForScreens: the jump stops at the end of the settle beat and moves it with the clocks', () => {
    window.gameState.globalVariables = {};
    const g = game([{ id: 'a', delayMs: 1000, waitUntilIdle: true, waitForScreens: true, settleMs: 600, setGlobal: { a: true } }]);
    window.MinigameFramework.currentMinigame = {};
    Date.now = () => NOW + 2000;
    quiet(() => g.dispatcher.update(Date.now()));
    window.MinigameFramework.currentMinigame = null;
    const r = jump(400, g);
    assert.deepEqual(r.fired, [], 'inside the beat');
    const r2 = jump(200, g);
    assert.deepEqual(r2.fired, ['a']);
});

const bar = { id: 'upload', startOnGlobal: 'go', delayMs: 30000, progressBar: { npc: 'boss', pauseOnHitMs: 4000 }, setGlobal: { uploaded: true } };
const startBarGame = async (timers) => {
    const { ProgressBarTimers } = await import(join(js, 'ui/progress-bar-timers.js'));
    const g = game(timers);
    g.dispatcher = quiet(() => ScenarioTimerDispatcher.forGame({ timers }, g.gameClock, null, undefined, ProgressBarTimers));
    window.scenarioTimerDispatcher = g.dispatcher;
    return g;
};

test('a jump fills progress bars, pays off a hit pause first and fires the bar once', async () => {
    window.gameState.globalVariables = {};
    // The starter is due 10 s in: the bar counts only the rest of the jump
    const g = await startBarGame([bar, { id: 'starter', delayMs: 10000, setGlobal: { go: true } }]);
    jump(25000, g);
    assert.equal(g.dispatcher.progressBarRemainingMs(bar), 15000);
    quiet(() => window.eventDispatcher.emit('npc_hit_by_player', { npcId: 'boss' }));
    const short = jump(18000, g);
    assert.deepEqual(short.fired, []);
    assert.deepEqual(short.waiting, []);
    assert.equal(g.dispatcher.progressBarRemainingMs(bar), 1000);
    assert.deepEqual(jump(60000, g).fired, ['upload']);
    assert.equal(log.filter(l => l === 'set:uploaded').length, 1);
});

test('a jump leaves a held bar where it is, and a timer due mid-jump can cancel a bar', async () => {
    window.gameState.globalVariables = { go: true };
    let g = await startBarGame([bar]);
    openScene = 'person-chat';
    const held = jump(90000, g);
    assert.deepEqual(held.fired, []);
    assert.equal(g.dispatcher.progressBarRemainingMs(bar), 30000);
    openScene = null;
    window.gameState.globalVariables = { go: true };
    const timers = [{ ...bar, cancelOnGlobal: 'stopped' }, { id: 'stopper', delayMs: 30000, setGlobal: { stopped: true } }];
    g = await startBarGame(timers);
    const r = jump(60000, g);
    assert.deepEqual(r.fired, ['stopper'], 'both due at 30 s: the cancel wins');
    assert.deepEqual(r.cancelled, ['upload']);
});

test('a holdInVmContext timer does not move while the player is in the VM view', () => {
    const timers = [
        { id: 'held', delayMs: 10000, startOnGlobal: 'go', holdInVmContext: true, setGlobal: { held: true } },
        { id: 'free', delayMs: 30000, startOnGlobal: 'go', setGlobal: { free: true } }
    ];
    window.gameState.globalVariables = { go: true };
    const g = game(timers);
    window.isVmContextActive = () => true;
    const r = jump(60000, g);
    window.isVmContextActive = () => false;
    assert.deepEqual(r.fired, ['free']);
    quiet(() => g.dispatcher.update(Date.now()));
    assert.equal(remaining(g.dispatcher, timers[0]), 10000);
});
