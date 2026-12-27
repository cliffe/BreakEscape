// `resumeNote` (a timer key): after a reload that restored the timer still counting, its actions run once, on the
// first frame a held beat could fire, and only while the timer has not fired, its conditions hold and at least
// minRemainingMs is left. A timer restored overdue (or due under the Mission Brief) fires instead and the note is
// dropped. A new game (no saved block) never sends one.
// Run with: node test/js/timer-resume-note.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const makeEmitter = () => {
    const subs = new Map();
    return {
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        emit(ev, payload) { for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};
let ko = false;
let busy = 0;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: makeEmitter(),
    isVmContextActive: () => false,
    playerIsKnockedOut: () => ko,
    openModalCount: () => busy
};
globalThis.__ran = [];
const applyUrl = dataUrl('export function applyActions(actions, ctx) { for (const a of actions) globalThis.__ran.push(`${ctx.source}|${a.message}`); return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

const TIMER = {
    id: 'fix_t', startOnGlobal: 'out', delayMs: 180000, condition: 'globalVars.out && !globalVars.fixed', setGlobal: { fixed: true },
    actions: [{ type: 'hint', message: 'Fixed.' }],
    resumeNote: { minRemainingMs: 20000, condition: '!globalVars.finale', actions: [{ type: 'hint', message: 'Still out.' }] }
};
const reset = (globals = { out: true }) => {
    ko = false; busy = 0;
    window.missionBriefPending = undefined;
    window.gameState.globalVariables = { ...globals };
    window.eventDispatcher = makeEmitter();
    globalThis.__ran = [];
};
// A reload whose last save had the timer running for ranMs (undefined: started after the last save)
const reload = (ranMs, extra = {}) => quiet(() => new ScenarioTimerDispatcher({ timers: [{ ...TIMER, ...extra }] },
    { saved: { elapsedMs: 400000, fired: [], cancelled: [], started: ranMs === undefined ? {} : { fix_t: ranMs } } }));
const tick = (d, t) => quiet(() => d.update(t));
const said = () => globalThis.__ran.map((x) => x.split('|')[1]);

test('plenty of time left: the note once, then the beat when due', () => {
    reset();
    const d = reload(5000);
    const t0 = Date.now();
    tick(d, t0 + 100);
    assert.deepEqual(said(), ['Still out.']);
    assert.equal(globalThis.__ran[0].split('|')[0], 'timer_resume:fix_t');
    tick(d, t0 + 1000);
    assert.deepEqual(said(), ['Still out.'], 'once only');
    tick(d, t0 + 176000);
    assert.deepEqual(said(), ['Still out.', 'Fixed.']);
    assert.equal(window.gameState.globalVariables.fixed, true);
});

test('restored overdue: only the beat, the note is dropped', () => {
    reset();
    const d = reload(200000);
    tick(d, Date.now() + 50);
    assert.deepEqual(said(), ['Fixed.']);
    tick(d, Date.now() + 5000);
    assert.deepEqual(said(), ['Fixed.']);
});

test('less than minRemainingMs left: no note; the beat speaks when due', () => {
    reset();
    const d = reload(170000);
    const t0 = Date.now();
    tick(d, t0 + 50);
    assert.deepEqual(said(), []);
    tick(d, t0 + 11000);
    assert.deepEqual(said(), ['Fixed.']);
});

test('held under the Mission Brief: the note waits for it, and is dropped if the beat came due meanwhile', () => {
    reset();
    window.missionBriefPending = true;
    let d = reload(150000);
    const t0 = Date.now();
    tick(d, t0 + 1000);
    assert.deepEqual(said(), [], 'nothing under the brief');
    tick(d, t0 + 40000);   // came due under the brief (not restored overdue, so not held): fires
    window.missionBriefPending = false;
    tick(d, t0 + 41000);
    assert.deepEqual(said(), ['Fixed.'], 'never "still out" beside "fixed"');

    reset();
    window.missionBriefPending = true;
    d = reload(150000);
    tick(d, t0 + 15000);
    window.missionBriefPending = false;
    tick(d, t0 + 15100);
    assert.deepEqual(said(), [], '15 s left when the brief closes: under the minimum');

    reset();
    window.missionBriefPending = true;
    d = reload(5000);
    tick(d, t0 + 30000);
    busy = 1;
    window.missionBriefPending = false;
    tick(d, t0 + 31000);
    assert.deepEqual(said(), [], 'a modal open: still waits');
    busy = 0;
    tick(d, t0 + 32000);
    assert.deepEqual(said(), ['Still out.']);
});

test('no note when the conditions fail, the timer is done, or it is a new game', () => {
    reset({ out: true, fixed: true });
    let d = reload(5000);
    tick(d, Date.now() + 50);
    assert.deepEqual(said(), [], 'the timer condition fails');
    reset({ out: true, finale: true });
    d = reload(5000);
    tick(d, Date.now() + 50);
    assert.deepEqual(said(), [], 'the note condition fails');
    reset();
    d = quiet(() => new ScenarioTimerDispatcher({ timers: [TIMER] }, { saved: { elapsedMs: 1000, fired: ['fix_t'], cancelled: [], started: {} } }));
    tick(d, Date.now() + 50);
    assert.deepEqual(said(), [], 'saved as fired');
    reset({});
    d = reload(undefined);
    tick(d, Date.now() + 50);
    assert.deepEqual(said(), [], 'dormant (its global not set)');
    reset();
    d = quiet(() => new ScenarioTimerDispatcher({ timers: [TIMER] }));
    tick(d, Date.now() + 50);
    assert.deepEqual(said(), [], 'a new game');
});

test('a global set while the page was away (no saved start): counts from the load, so the note is sent', () => {
    reset();
    const d = reload(undefined);
    tick(d, Date.now() + 50);
    assert.deepEqual(said(), ['Still out.']);
});

test('knocked out at the load: waits for the player to be up', () => {
    reset();
    ko = true;
    const d = reload(5000);
    const t0 = Date.now();
    tick(d, t0 + 100);
    assert.deepEqual(said(), []);
    ko = false;
    tick(d, t0 + 200);
    assert.deepEqual(said(), ['Still out.']);
});
