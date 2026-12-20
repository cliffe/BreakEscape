// Scenario timer field `idleForMs`: a due timer also waits until the player has been idle that long since a chat last closed.
// Run with: node test/js/timer-idle-for.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

let vmActive = false;
let openScene = null;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: { on() {}, off() {}, emit() {} },
    isVmContextActive: () => vmActive,
    MinigameFramework: { isOpen: (name) => openScene === name }
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const make = (timers) => {
    window.gameState.globalVariables = {};
    const d = quiet(() => new ScenarioTimerDispatcher({ timers }));
    d.fired = [];
    d._executeSetGlobal = (g) => d.fired.push(Object.keys(g)[0]);
    return d;
};
const idle = () => { vmActive = false; openScene = null; };


const T = (d, ms) => quiet(() => d.update(d.startTime + ms));
const timer = (o = {}) => ({ id: 'a', delayMs: 1000, idleForMs: 5000, setGlobal: { a: true }, ...o });

test('with no busy spell a due timer fires once the idle run has lasted idleForMs', () => {
    idle();
    const d = make([timer()]);
    T(d, 1000);
    assert.deepEqual(d.fired, [], 'due, but the idle run only began at the first frame');
    T(d, 5999);
    assert.deepEqual(d.fired, []);
    T(d, 6000);
    assert.deepEqual(d.fired, ['a']);
});

test('a chat open when the timer is due holds it, and the wait counts from the close', () => {
    idle();
    const d = make([timer()]);
    T(d, 0);
    openScene = 'person-chat';
    T(d, 20000);
    T(d, 90000);
    assert.deepEqual(d.fired, [], 'held far past the delay and the idle length');
    openScene = null;
    T(d, 90016);
    T(d, 94999);
    assert.deepEqual(d.fired, [], 'not within idleForMs of the close');
    T(d, 95016);
    assert.deepEqual(d.fired, ['a']);
});

test('a chat that closes before the timer is due still restarts the wait', () => {
    idle();
    const d = make([timer({ delayMs: 10000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 8000);
    openScene = null; T(d, 9000);
    T(d, 10500);
    assert.deepEqual(d.fired, [], 'due at 10 s but the chat closed at 9 s');
    T(d, 13999);
    assert.deepEqual(d.fired, []);
    T(d, 14000);
    assert.deepEqual(d.fired, ['a']);
});

test('reopening the chat inside the wait starts it again from the second close', () => {
    idle();
    const d = make([timer()]);
    T(d, 0); T(d, 2000);
    openScene = 'person-chat'; T(d, 2500);
    openScene = null; T(d, 3000);
    openScene = 'person-chat'; T(d, 6000);
    openScene = null; T(d, 7000);
    T(d, 11999);
    assert.deepEqual(d.fired, [], 'the first close was long enough ago but the second was not');
    T(d, 12000);
    assert.deepEqual(d.fired, ['a']);
});

test('the VM context and the notes screen count as busy', () => {
    idle();
    const d = make([timer()]);
    T(d, 0); vmActive = true; T(d, 3000);
    vmActive = false; T(d, 4000);
    T(d, 8999);
    assert.deepEqual(d.fired, []);
    T(d, 9000);
    assert.deepEqual(d.fired, ['a']);
    idle();
});

test('a timer without idleForMs is untouched, and the condition is read when it finally fires', () => {
    idle();
    const d = make([timer({ id: 'plain', idleForMs: undefined, setGlobal: { plain: true } }), timer({ id: 'cond', condition: 'globalVars.x === true', setGlobal: { cond: true } })]);
    T(d, 0); T(d, 1000);
    assert.deepEqual(d.fired, ['plain']);
    window.gameState.globalVariables.x = true;
    T(d, 6000);
    assert.deepEqual(d.fired, ['plain', 'cond']);
});

test('shiftTimers moves the idle run too, so a paused modal is not idle time', () => {
    idle();
    const d = make([timer()]);
    T(d, 0); T(d, 100);
    d.shiftTimers(10000);   // startTime moves on too, so T() counts from the shifted start
    T(d, 4000);
    assert.deepEqual(d.fired, [], 'the 10 s pause is not idle time');
    T(d, 5000);
    assert.deepEqual(d.fired, ['a']);
});

test('a child minigame opened from a chat holds the idle run; a mid-close one does not', () => {
    idle();
    const d = make([timer()]);
    T(d, 0);
    window.MinigameFramework.currentMinigame = { _ending: false, params: { returnTo: { sceneType: 'person-chat' } } };
    T(d, 20000);
    assert.deepEqual(d.fired, [], 'the child of a chat is busy');
    window.MinigameFramework.currentMinigame = { _ending: true, params: { returnTo: { sceneType: 'person-chat' } } };
    T(d, 21000);
    T(d, 25999);
    assert.deepEqual(d.fired, [], 'mid-close counts as idle from the first frame, so the wait runs from 21 s');
    T(d, 26000);
    assert.deepEqual(d.fired, ['a']);
    window.MinigameFramework.currentMinigame = null;
});

test('a chat that is mid-close (_ending) is not busy', () => {
    idle();
    const d = make([timer()]);
    openScene = 'person-chat';
    window.MinigameFramework.currentMinigame = { _ending: true };
    T(d, 2000);
    T(d, 6999);
    assert.deepEqual(d.fired, []);
    T(d, 7000);
    assert.deepEqual(d.fired, ['a']);
    window.MinigameFramework.currentMinigame = null;
    idle();
});

test('a reload restarts the idle run: it counts from the first not-busy frame of the new page', () => {
    idle();
    const d1 = make([timer()]);
    const saved = d1.exportState(d1.startTime + 8000);
    window.gameState.globalVariables = {};
    const d2 = quiet(() => ScenarioTimerDispatcher.forGame({ timers: d1.timers }, { startTime: d1.startTime }, saved, 8000));
    d2.fired = []; d2._executeSetGlobal = (g) => d2.fired.push(Object.keys(g)[0]);
    const t0 = d1.startTime + 9000;
    quiet(() => d2.update(t0));
    quiet(() => d2.update(t0 + 4999));
    assert.deepEqual(d2.fired, [], 'due long ago, but the quiet spell has only just begun');
    quiet(() => d2.update(t0 + 5000));
    assert.deepEqual(d2.fired, ['a']);
});

test('a modal on the modal stack or a game confirm counts as busy', () => {
    idle();
    const d = make([timer()]);
    T(d, 0);
    window.openModalCount = () => 1;
    T(d, 20000);
    assert.deepEqual(d.fired, []);
    window.openModalCount = () => 0;
    window.gameConfirmOpen = () => true;
    T(d, 21000);
    assert.deepEqual(d.fired, []);
    window.gameConfirmOpen = () => false;
    T(d, 22000);
    T(d, 26999);
    assert.deepEqual(d.fired, []);
    T(d, 27000);
    assert.deepEqual(d.fired, ['a']);
    delete window.openModalCount; delete window.gameConfirmOpen;
});

test('idleMaxWaitMs: a backstop fires once due that long even if chats keep restarting the idle run, but never under an open chat', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 30000, idleMaxWaitMs: 20000 })]);
    T(d, 0);
    // a chat opens and closes every 10 s, so the idle run never reaches 30 s
    for (let t = 5000; t < 30000; t += 10000) { openScene = 'person-chat'; T(d, t); openScene = null; T(d, t + 1000); }
    T(d, 29999);
    assert.deepEqual(d.fired, [], 'due at 10 s, the cap is 30 s');
    openScene = 'person-chat';
    T(d, 30000);
    assert.deepEqual(d.fired, [], 'the cap does not fire under an open chat');
    openScene = null;
    T(d, 30100);
    assert.deepEqual(d.fired, [], 'not on the close: the quiet spell starts there');
    T(d, 50000);
    assert.deepEqual(d.fired, [], 'the bound (50 s) has passed, the chat closed 19.9 s ago');
    T(d, 60099);
    assert.deepEqual(d.fired, [], 'a chat close always gets its 30 s, bound or not');
    T(d, 60100);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs: a close right after the cap ran out waits the grace (min(idleForMs, 30 s)), then fires', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 20000);
    T(d, 63000);                       // cap ran out at 55 s, the chat is still open
    assert.deepEqual(d.fired, []);
    openScene = null; T(d, 63016);     // the close
    T(d, 63017);
    T(d, 80000);
    assert.deepEqual(d.fired, [], 'not within the grace of the close (the old code fired at 63016)');
    T(d, 93015);
    assert.deepEqual(d.fired, []);
    T(d, 93016);
    assert.deepEqual(d.fired, ['a'], 'grace is 30 s, not the 45 s idleForMs');
});

test('idleMaxWaitMs: the grace is idleForMs when that is shorter than 30 s', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 8000, idleMaxWaitMs: 20000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 5000);
    T(d, 35000);                       // cap ran out at 30 s
    openScene = null; T(d, 35000);
    T(d, 42999);
    assert.deepEqual(d.fired, []);
    T(d, 43000);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs: becoming busy again during the grace restarts it from the second close', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'notes'; T(d, 20000);
    T(d, 56000);
    openScene = null; T(d, 56000);     // close, cap (55 s) already out
    openScene = 'phone-chat'; T(d, 60000);
    openScene = null; T(d, 62000);     // second close, inside the first grace
    T(d, 86000);
    assert.deepEqual(d.fired, [], 'the first grace would have ended at 86 s');
    T(d, 91999);
    assert.deepEqual(d.fired, []);
    T(d, 92000);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs: the grace applies to a modal close too', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    window.openModalCount = () => 1; T(d, 70000);
    window.openModalCount = () => 0; T(d, 70000);
    T(d, 99999);
    assert.deepEqual(d.fired, []);
    T(d, 100000);
    assert.deepEqual(d.fired, ['a']);
    delete window.openModalCount;
});

test('idleMaxWaitMs: after the bound a notes close fires at once (a stuck player reaches done)', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'notes'; T(d, 20000);
    T(d, 99999);
    openScene = null; T(d, 99999);     // close, 1 ms short of delay + 2 caps = 100 s
    T(d, 100000);
    assert.deepEqual(d.fired, ['a'], 'a player who keeps reopening the notes is never held off for good');
});

test('idleMaxWaitMs: after the bound a modal close fires at once', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    window.openModalCount = () => 1; T(d, 100500);
    window.openModalCount = () => 0; T(d, 100600);
    assert.deepEqual(d.fired, ['a']);
    delete window.openModalCount;
});

test('idleMaxWaitMs: after the bound a chat close still waits the 30 s spell (never a lapse right after a close)', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 20000);
    T(d, 99999);
    openScene = null; T(d, 99999);     // close 1 ms before the bound
    T(d, 100000);
    T(d, 110000);
    assert.deepEqual(d.fired, [], 'the old bound fired here, 1 ms after the close');
    T(d, 129998);
    assert.deepEqual(d.fired, []);
    T(d, 129999);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs: after the bound a phone chat close waits too, and a reopened chat restarts the spell', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'phone-chat'; T(d, 150000);
    openScene = null; T(d, 150000);
    openScene = 'person-chat'; T(d, 170000);
    openScene = null; T(d, 171000);
    T(d, 200999);
    assert.deepEqual(d.fired, []);
    T(d, 201000);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs: after the bound a notes close within 30 s of an earlier chat close still waits for that chat', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 90000);
    openScene = 'notes'; T(d, 105000);   // chat closed into notes, notes still busy
    openScene = null; T(d, 110000);
    assert.deepEqual(d.fired, [], 'the chat closed at about 105 s');
    T(d, 134999);
    assert.deepEqual(d.fired, []);
    T(d, 135000);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs: a player who closes just before the bound still waits the grace', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 20000);
    openScene = null; T(d, 60000);     // close after the cap (55 s), before the bound (100 s)
    T(d, 89999);
    assert.deepEqual(d.fired, []);
    T(d, 90000);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs with a small cap and no chat ever opened: the 30 s quiet spell since the first frame still applies past the bound', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 30000, idleMaxWaitMs: 5000 })]);
    T(d, 0);
    T(d, 29999);
    assert.deepEqual(d.fired, [], 'past the cap (15 s) and the bound (20 s), not 30 s since the first frame');
    T(d, 30000);
    assert.deepEqual(d.fired, ['a']);
});

test('shiftTimers moves the last chat close too: past the bound, a pause after a chat close delays the fire by the pause', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 45000, idleMaxWaitMs: 45000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 20000);
    openScene = null; T(d, 105000);    // chat closed at 105 s, past the bound (100 s): only a chat close's 30 s spell counts
    d.shiftTimers(10000);              // a 10 s modal pause: the close is now 10 s further back on the shifted clock
    T(d, 125000);
    assert.deepEqual(d.fired, [], 'without the shift the 30 s spell would end at 125 s: still quiet-waiting here');
    T(d, 134999);
    assert.deepEqual(d.fired, [], 'the pause is not quiet time: the spell ends 10 s of real time later');
    T(d, 135000);
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs without idleForMs is ignored: the timer fires at its delay, a chat opened and closed before it changes nothing', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: undefined, idleMaxWaitMs: 5000 })]);
    T(d, 0);
    openScene = 'person-chat'; T(d, 4000);
    openScene = null; T(d, 9000);      // a chat closed at 9 s: with no idleForMs there is no quiet spell to wait for
    T(d, 9999);
    assert.deepEqual(d.fired, []);
    T(d, 10000);
    assert.deepEqual(d.fired, ['a']);
});

// A stuck player who keeps opening a chat, the brief or the notes screen must still reach done (BE0, M2): no later than
// the old backstop time plus the cap (the bound), on the real shipped timers.
import { existsSync } from 'node:fs';
const shellTimers = (n) => JSON.parse(readFileSync(join(js, `../../../scenarios/${n}/scenario.json.erb`), 'utf8').replace(/<%[\s\S]*?%>/g, '0')).timers;
for (const [shell, kit] of [['ca05_signin_pages', 'ca05'], ['ca06_texts_and_qr', 'ca06'], ['ca02_cv_lures', 'ca02'], ['ca14_social_media', 'ca14']]) {
    for (const suffix of ['t_done', 't_done_late']) {
        const t = shellTimers(shell).find((x) => x.id === `kit_${kit}_${suffix}`);
        if (!t) continue;
        test(`${shell} ${suffix}: a player who keeps opening the notes still reaches done by delay + two tails`, () => {
            idle();
            const d = make([{ ...t, startOnGlobal: undefined }]);
            const limit = t.delayMs + 2 * t.idleMaxWaitMs;   // the bound: two caps after due
            T(d, 0);
            // the notes screen (the brief) is open for 4 s out of every 10 s, for the whole run
            let at = 0;
            while (at < limit - 10000 && !d.fired.length) {
                openScene = 'notes'; T(d, at + 1000);
                openScene = null; T(d, at + 5000);
                at += 10000;
            }
            assert.deepEqual(d.fired, [], 'held until the cap');
            T(d, limit + 100);
            assert.deepEqual(d.fired, [t.setGlobal ? Object.keys(t.setGlobal)[0] : 'x'], `${t.id} fires by ${limit} ms`);
        });
    }
}
