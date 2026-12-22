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
    const r = jump(30000, g, { npcManager, mailScheduler });
    assert.deepEqual(log, ['set:t10', 'text:text15', 'call:helen', 'set:quiet', 'skip:text25'],
        'the 15 s text goes before the 20 s timer sets its skip global');
    assert.deepEqual(r.texts, ['text15', 'text25']);
    assert.deepEqual(r.conversations, ['helen:trace']);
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
