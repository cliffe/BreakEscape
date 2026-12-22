// A started race countdown (startOnGlobal) keeps the run time it had when the player left: the dispatcher saves it,
// a reopen restores it, and time spent away under the Resume dialog still does not count.
// Run with: node test/js/timer-restore-elapsed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let openScene = null;
const handlers = {};
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on(e, h) { handlers[e] = h; }, off() {}, emit() {} },
    gameClock: { startTime: 0, _exportedMs: 0 },
    isVmContextActive: () => false,
    MinigameFramework: { isOpen: (name) => openScene === name }
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const wipe = { id: 'wipe', delayMs: 90000, startOnGlobal: 'race_on', setGlobal: { wiped: true } };
const CLOCK_START = 1_000_000;

test('a reopen resumes the run time the timer had, then keeps counting', () => {
    window.breakEscapeSessionOverlayShowing = false;
    // Session one: the player taps at CLOCK_START + 5 s, 9 s of countdown run, the page is saved at 14 s.
    window.gameState.globalVariables = {};
    const d1 = quiet(() => ScenarioTimerDispatcher.forGame({ timers: [wipe] }, { startTime: CLOCK_START }, null, undefined));
    window.gameState.globalVariables.race_on = true;
    handlers['global_variable_changed:race_on']({ value: true });
    d1._timerStartTimes.set('wipe', CLOCK_START + 5000);
    const saved = d1.exportState(CLOCK_START + 14000);
    assert.equal(saved.started.wipe, 9000);

    // Session two: a new page, the clock restored to 14 s elapsed at its own start (Date.now is far later).
    const realNow = Date.now;
    const reopenAt = CLOCK_START + 14000 + 35000; // 35 s offline
    Date.now = () => reopenAt;
    try {
        window.breakEscapeSessionOverlayShowing = true; // Resume dialog up
        const d2 = quiet(() => ScenarioTimerDispatcher.forGame({ timers: [wipe] },
            { startTime: reopenAt - 14000 }, saved, 14000));
        const startedAt = d2.getTimerStartTime(wipe);
        assert.ok(startedAt <= reopenAt, 'never starts in the future');
        assert.ok(Math.abs((reopenAt - startedAt) - 9000) < 50, `ran about 9 s, got ${reopenAt - startedAt}`);

        // Under the dialog nothing counts, so on close the run time is still ~9 s, not 9 s + the dialog.
        quiet(() => d2.update(reopenAt + 1));
        quiet(() => d2.update(reopenAt + 20000)); // 20 s deciding
        window.breakEscapeSessionOverlayShowing = false;
        quiet(() => d2.update(reopenAt + 20010));
        const ran = (reopenAt + 20010) - d2.getTimerStartTime(wipe);
        assert.ok(Math.abs(ran - 9000) < 100, `the dialog time is not counted, ran ${ran}`);
        assert.equal(d2.isDone('wipe'), false);

        // 82 s later (9 + 82 > 90) the wipe is due: it did not get the full 90 s again.
        d2._executeSetGlobal = () => { d2.fired = true; };
        quiet(() => d2.update(reopenAt + 20010 + 82000));
        assert.equal(d2.isDone('wipe'), true, 'fires once 90 s of run time has been counted');
    } finally {
        Date.now = realNow;
        window.breakEscapeSessionOverlayShowing = false;
    }
});

test('a plain countdown held under a screen keeps that time after a reload', () => {
    const plain = { id: 'plain', delayMs: 480000, setGlobal: { over: true } };
    const realNow = Date.now;
    let now = CLOCK_START;
    Date.now = () => now;
    try {
        window.gameState.globalVariables = {};
        window.breakEscapeSessionOverlayShowing = true;   // two minutes on the title screen
        const clock = { startTime: CLOCK_START };
        const d1 = quiet(() => ScenarioTimerDispatcher.forGame({ timers: [plain, wipe] }, clock, null, undefined));
        now += 120000;
        quiet(() => d1.update(now));
        window.breakEscapeSessionOverlayShowing = false;
        quiet(() => d1.update(now));
        window.gameState.globalVariables.race_on = true;
        d1._timerStartTimes.set('wipe', now + 50000);
        now += 60000;   // a minute of play, the last 10 s with the race running
        const saved = d1.exportState(now);
        assert.equal(saved.elapsedMs, 60000);

        now += 5000;    // reload: the clock saved 180 s
        const restore = (block, clockSaved) => quiet(() => ScenarioTimerDispatcher.forGame({ timers: [plain, wipe] }, { startTime: now - 180000 }, block, clockSaved));
        const d2 = restore(saved, 180000);
        assert.equal(now - d2.getTimerStartTime(plain), 60000, 'a minute has run, not three');
        assert.equal(now - d2.getTimerStartTime(wipe), 10000, 'a started timer is placed as before');
        assert.equal(d2.exportState(now).elapsedMs, 60000);
        // No timer time in the save: the clock's
        assert.equal(now - restore({ started: {} }, 180000).getTimerStartTime(plain), 180000);
        // Timer time ahead of the clock never gives a start in the future or adds time
        assert.equal(now - restore({ ...saved, elapsedMs: 200000 }, 180000).getTimerStartTime(plain), 180000);
    } finally { Date.now = realNow; }
});
