// A refused conclude (Not Yet) is retried once when the last task it named completes: the ending
// plays if the server then agrees. Runs scenario-music-events.js with the real ending-check.js
// (refusedToastText) in a temp dir. BE_JS_ROOT points the engine files elsewhere (a check against main).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

console.log = () => {};
console.warn = () => {};
const jsRoot = process.env.BE_JS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ENTRY = { trigger: 'end_now', playlist: 'victory', track: 'Final', credits: [{ text: 'END' }] };
const task = (taskId, title, status = 'active') => ({ taskId, title, status });

/** A small real emitter: several handlers per event, on, off, emit. */
function emitter() {
    const map = new Map();
    return {
        on(n, f) { if (!map.has(n)) map.set(n, new Set()); map.get(n).add(f); },
        off(n, f) { map.get(n)?.delete(f); },
        emit(n, d) { [...(map.get(n) || [])].forEach((f) => f(d)); },
        count(n) { return map.get(n)?.size || 0; },
    };
}

/** results: the conclude answers in order (the last one repeats). */
async function setup(results, { tasks = [task('t_flag', 'Submit the flag')], lockedAim = [] } = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'conclude-rearm-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const put = (name, body) => { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), body); };
    put('music-controller.js', 'export default { playTrack(...a) { globalThis.__plays.push(a); globalThis.__state = { playing: true, trackTitle: a[0], playlist: a[1] }; }, switchPlaylist() {}, stopAfterCurrentTrack() {}, startDefault() {}, getState() { return globalThis.__state; }, isLeader: false, context: null };');
    put('closing-sequence.js', 'export const buildEndSequence = () => [{ text: "END" }]; export const replayEndingEntry = () => null;');
    put('ending-audio.js', 'export const playEndingMusic = () => null; export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    put('music-config.js', 'export const MUSIC_CONFIG = {};');
    put('conclude-mission.js', `export const concludeWithRetry = () => { globalThis.__calls++; const r = globalThis.__results; return Promise.resolve(r[Math.min(globalThis.__calls - 1, r.length - 1)]); };
export const offlineEndingOptions = (o) => o; export const refusedEndingOptions = (o) => ({ ...o, kind: 'refused' });
export const queueConcludeRetry = () => {};
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);
    put('scenario-music-events.js', readFileSync(join(jsRoot, 'music/scenario-music-events.js'), 'utf8'));
    for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js']) put(rel, readFileSync(join(jsRoot, rel), 'utf8'));

    globalThis.__results = results; globalThis.__calls = 0; globalThis.__plays = []; globalThis.__state = {};
    const log = [];
    const ed = emitter();
    const index = Object.fromEntries([...tasks, ...lockedAim].map((t) => [t.taskId, t]));
    const manager = {
        aims: [{ aimId: 'work', status: 'active', tasks }, { aimId: 'later', status: 'locked', tasks: lockedAim }],
        taskIndex: index, _conclusionHandled: false, _sceneOpen: () => false,
        musicEndingTookOver() {}, openDeferredConclusionScreen() {},
    };
    const ringer = { cur: null, queue: 0, suspend() {}, close() { log.push('close'); }, current() { return this.cur; }, queueLength() { return this.queue; } };
    globalThis.window = Object.assign(globalThis.window || {}, {
        eventDispatcher: ed, objectivesManager: manager, phoneRinger: ringer,
        gameState: { globalVariables: {} }, breakEscapeConfig: { gameId: 7 }, stateSync: { sync: async () => {} },
        BondVisualiser: { open: (o) => { log.push('credits'); log.opened = o; }, setAutoOpenSuppressed() {} },
        addEventListener() {}, removeEventListener() {},
        gameAlert: (text, kind, title, ms) => log.push({ text, title, ms }),
    });
    const ev = await import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
    await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);
    // keep the real toast text; everything else the ending check does is out of scope here
    Object.assign(window.endingCheck, { needsAnswer: () => false, commit() {}, uncommit() {}, registerRebuilder() {} });
    ev._setRefusedRetryTiming?.({ quietMs: 30, pollMs: 5 });
    ev._resetEndingMusicLock?.();
    ev.initScenarioMusicEvents({ music: { events: [ENTRY] } });
    return { ed, manager, ringer, log, ev, toasts: () => log.filter((l) => l?.title === 'Not Yet') };
}
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
const refusal = (missing) => ({ concluded: false, missing });
const finish = (m, id) => { m.taskIndex[id].status = 'completed'; };

test('1: a refusal shows the Not Yet toast naming the open task, one conclude call, no credits', async () => {
    const s = await setup([refusal(['task:t_flag'])]);
    s.ed.emit('end_now', {}); await settle();
    assert.equal(globalThis.__calls, 1);
    assert.ok(!s.log.includes('credits'));
    const [toast] = s.toasts();
    assert.match(toast.text, /^1 required objective is still open: Submit the flag\. The mission ends once they are done\.$/);
    assert.equal(toast.ms, 6000);
});

test('2: a listener fire or a reconcile re-emit does not send another conclude', async () => {
    const s = await setup([refusal(['task:t_flag'])]);
    s.ed.emit('end_now', {}); await settle();
    s.ed.emit('objective_task_completed:t_flag', { _reconcile: true });
    s.ed.emit('minigame_ended', {});
    await sleep(120);
    assert.equal(globalThis.__calls, 1);
});

test('3: completing the named task retries once; the ending plays once with its track not restarted', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [], score: 80 }]);
    s.ed.emit('end_now', {}); await settle();
    assert.equal(globalThis.__plays.length, 1, 'the first attempt asked for the ending track');
    assert.equal(s.toasts().length, 1);
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', {});
    assert.equal(globalThis.__calls, 1, 'waits for a clear moment first');
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 2);
    assert.ok(s.log.includes('credits'));
    assert.equal(s.log.filter((l) => l === 'credits').length, 1);
    assert.equal(globalThis.__plays.length, 1, 'no second playTrack: the same track would restart');
    assert.equal(s.toasts().length, 1, 'no second toast');
    assert.equal(s.ed.count('objective_task_completed:t_flag'), 0, 'listeners removed');
});

test('4: refused again gives a second toast, no credits, no third call', async () => {
    const s = await setup([refusal(['task:t_flag'])]);
    s.ed.emit('end_now', {}); await settle();
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 2);
    assert.ok(!s.log.includes('credits'));
    assert.equal(s.toasts().length, 2);
    s.ed.emit('objective_task_completed:t_flag', {}); s.ed.emit('minigame_ended', {});
    await sleep(100);
    assert.equal(globalThis.__calls, 2);
});

test('4b: a second answer of refused:true goes to the MISSION ENDED screen, not a toast', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: false, refused: true, missing: [] }]);
    s.ed.emit('end_now', {}); await settle();
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(150); await settle();
    assert.equal(s.log.opened?.kind, 'refused');
    assert.equal(s.toasts().length, 1);
});

test('5: an open scene or a ringing call holds the retry until it clears', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [] }]);
    s.ed.emit('end_now', {}); await settle();
    s.manager._sceneOpen = () => true;
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(120);
    assert.equal(globalThis.__calls, 1, 'scene open');
    s.manager._sceneOpen = () => false; s.ringer.cur = { id: 'call' };
    s.ed.emit('minigame_ended', {});
    await sleep(120);
    assert.equal(globalThis.__calls, 1, 'call ringing');
    s.ringer.cur = null; s.ringer.queue = 1;
    await sleep(80);
    assert.equal(globalThis.__calls, 1, 'call queued');
    s.ringer.queue = 0;
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 2);
    assert.ok(s.log.includes('credits'));
});

test('6: a mission already concluded when the task completes gets no retry', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [] }]);
    s.ed.emit('end_now', {}); await settle();
    s.manager._conclusionHandled = true;
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 1);
    assert.ok(!s.log.includes('credits'));
});

test('6b: an ending that lands while the retry request is out is not shown twice', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [] }]);
    s.ed.emit('end_now', {}); await settle();
    finish(s.manager, 't_flag');
    window.stateSync.sync = async () => { s.manager._conclusionHandled = true; };
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(150); await settle();
    assert.ok(!s.log.includes('credits'));
});

test('7: toast wording: titles the panel shows, locked counted not named, no missing strings', async () => {
    const s = await setup([refusal(['task:a', 'task:b', 'task:c'])], {
        tasks: [task('a', 'Find the key'), task('b', 'Open the safe')], lockedAim: [task('c', 'Secret locked step')],
    });
    s.ed.emit('end_now', {}); await settle();
    const text = s.toasts()[0].text;
    assert.equal(text, '3 required objectives are still open: Find the key; Open the safe. The mission ends once they are done.');
    assert.ok(!/task:|Secret locked/.test(text));
    // non-task items only: no retry, plain wording
    const t = await setup([refusal(['global:x'])]);
    t.ed.emit('end_now', {}); await settle();
    assert.equal(t.toasts()[0].text, 'There is still required work to finish. Check your objectives.');
    assert.equal(t.ed.count('objective_task_completed:t_flag'), 0, 'nothing armed');
    // mixed: the promise is left out
    const m = await setup([refusal(['task:t_flag', 'global:x'])]);
    m.ed.emit('end_now', {}); await settle();
    assert.equal(m.toasts()[0].text, '1 required objective is still open: Submit the flag. Check your objectives.');
    // nothing nameable (the task is hidden from the panel)
    const h = await setup([refusal(['task:zz'])]);
    h.ed.emit('end_now', {}); await settle();
    assert.equal(h.toasts()[0].text, 'There is still required work to finish. Check your objectives.');
    assert.equal(h.ed.count('objective_task_completed:zz'), 0, 'unknown id: nothing armed');
    // known but hidden from the panel (a locked task alone): the promise stays, the retry is armed
    const k = await setup([refusal(['task:c'])], { lockedAim: [task('c', 'Secret')] });
    k.ed.emit('end_now', {}); await settle();
    assert.equal(k.toasts()[0].text, 'There is still required work to finish. Check your objectives; the mission ends once it is done.');
    assert.equal(k.ed.count('objective_task_completed:c'), 1, 'armed');
});

test('8: a reconcile re-emit after the task is completed sends no retry', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [] }]);
    s.ed.emit('end_now', {}); await settle();
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', { _reconcile: true });
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 1);
    assert.ok(!s.log.includes('credits'));
});

test('9: two named tasks: the first completing does not retry, the second retries once', async () => {
    const s = await setup([refusal(['task:a', 'task:b']), { concluded: true, missing: [] }], { tasks: [task('a', 'A'), task('b', 'B')] });
    s.ed.emit('end_now', {}); await settle();
    finish(s.manager, 'a');
    s.ed.emit('objective_task_completed:a', {});
    await sleep(120); await settle();
    assert.equal(globalThis.__calls, 1);
    finish(s.manager, 'b');
    s.ed.emit('objective_task_completed:b', {});
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 2);
    assert.equal(s.log.filter((l) => l === 'credits').length, 1);
});

test('10: the retry waits out the quiet hold after the clear moment', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [] }]);
    s.ev._setRefusedRetryTiming({ quietMs: 200, pollMs: 5 });
    s.ed.emit('end_now', {}); await settle();
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(120);
    assert.equal(globalThis.__calls, 1, 'just under the hold: no conclude');
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 2, 'after the hold: one conclude');
});

test('11: a rejected retry request clears the retry and its poll, shows one toast, no second retry', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [] }]);
    s.ed.emit('end_now', {}); await settle();
    finish(s.manager, 't_flag');
    window.stateSync.sync = async () => { throw new Error('offline'); };
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(150); await settle();
    assert.equal(globalThis.__calls, 1, 'the request never got out');
    assert.equal(s.toasts().length, 2, 'the refusal toast and one for the failure');
    assert.equal(s.ed.count('objective_task_completed:t_flag'), 0);
    assert.equal(s.ed.count('minigame_ended'), 0);
    window.stateSync.sync = async () => {};
    s.ed.emit('objective_task_completed:t_flag', {}); s.ed.emit('minigame_ended', {});
    await sleep(100); await settle();
    assert.equal(globalThis.__calls, 1, 'no second retry');
});

test('12: music that moved on after the refusal: the retried ending asks for its track again', async () => {
    const s = await setup([refusal(['task:t_flag']), { concluded: true, missing: [] }]);
    s.ed.emit('end_now', {}); await settle();
    globalThis.__state = { playing: true, playlist: 'office', trackTitle: 'Desk' };
    finish(s.manager, 't_flag');
    s.ed.emit('objective_task_completed:t_flag', {});
    await sleep(150); await settle();
    assert.equal(globalThis.__plays.length, 2);
    assert.ok(s.log.includes('credits'));
});

test('13: initScenarioMusicEvents clears an armed retry', async () => {
    const s = await setup([refusal(['task:t_flag'])]);
    s.ed.emit('end_now', {}); await settle();
    assert.equal(s.ed.count('objective_task_completed:t_flag'), 1);
    s.ev.initScenarioMusicEvents({ music: { events: [ENTRY] } });
    assert.equal(s.ed.count('objective_task_completed:t_flag'), 0);
});
