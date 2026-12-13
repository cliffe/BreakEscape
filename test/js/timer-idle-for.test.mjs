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
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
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
    assert.deepEqual(d.fired, ['a']);
});

test('idleMaxWaitMs does not shorten the wait: it fires no sooner than the delay plus the cap, or the idle run, whichever comes first', () => {
    idle();
    const d = make([timer({ delayMs: 10000, idleForMs: 30000, idleMaxWaitMs: 5000 })]);
    T(d, 0);
    T(d, 14999);
    assert.deepEqual(d.fired, []);
    T(d, 15000);
    assert.deepEqual(d.fired, ['a']);
});

// A stuck player who keeps opening a chat, the brief or the notes screen must still reach done (BE0, M2): no later than
// the old backstop time plus one tail, on the real shipped timers.
import { existsSync } from 'node:fs';
const shellTimers = (n) => JSON.parse(readFileSync(join(js, `../../../scenarios/${n}/scenario.json.erb`), 'utf8').replace(/<%[\s\S]*?%>/g, '0')).timers;
for (const [shell, kit] of [['ca05_signin_pages', 'ca05'], ['ca06_texts_and_qr', 'ca06'], ['ca02_cv_lures', 'ca02'], ['ca14_social_media', 'ca14']]) {
    for (const suffix of ['t_done', 't_done_late']) {
        const t = shellTimers(shell).find((x) => x.id === `kit_${kit}_${suffix}`);
        if (!t) continue;
        test(`${shell} ${suffix}: a player who keeps opening the notes or a chat still reaches done by delay + one tail`, () => {
            idle();
            const d = make([{ ...t, startOnGlobal: undefined }]);
            const limit = t.delayMs + t.idleMaxWaitMs;
            T(d, 0);
            // a chat or the brief is open for 4 s out of every 10 s, for the whole run
            let at = 0;
            while (at < limit - 10000 && !d.fired.length) {
                openScene = at % 20000 === 0 ? 'notes' : 'person-chat'; T(d, at + 1000);
                openScene = null; T(d, at + 5000);
                at += 10000;
            }
            assert.deepEqual(d.fired, [], 'held until the cap');
            T(d, limit + 100);
            assert.deepEqual(d.fired, [t.setGlobal ? Object.keys(t.setGlobal)[0] : 'x'], `${t.id} fires by ${limit} ms`);
        });
    }
}
