// P10-OT: playEntry's routing of a conclude result in scenario-music-events.js: refused goes to
// the MISSION ENDED options with no background retry; offline goes to the offline options and retries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

console.log = () => {};
console.warn = () => {};
const jsRoot = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

async function play(result, { ending, entry = { trigger: 'end_now', playlist: 'victory', credits: [{ text: 'END' }] }, vars = {} } = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'conclude-routing-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const stub = (name, body) => writeFileSync(join(dir, name), body);
    stub('music-controller.js', 'export default { playTrack() {}, switchPlaylist() {}, stopAfterCurrentTrack() {}, startDefault() {}, getState() { return {}; }, isLeader: false, context: null };');
    stub('closing-sequence.js', 'export const buildEndSequence = () => [{ text: "END" }]; export const replayEndingEntry = () => null;');
    stub('ending-audio.js', 'export const playEndingMusic = () => null; export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    stub('music-config.js', 'export const MUSIC_CONFIG = {};');
    stub('conclude-mission.js', `export const concludeWithRetry = () => { globalThis.__onConclude?.(); return Promise.resolve(globalThis.__result); };
export const offlineEndingOptions = (o) => ({ ...o, kind: 'offline' });
export const refusedEndingOptions = (o) => ({ ...o, kind: 'refused' });
export const queueConcludeRetry = (id) => { globalThis.__retries.push(id); };
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);
    writeFileSync(join(dir, 'scenario-music-events.js'), readFileSync(join(jsRoot, 'music/scenario-music-events.js'), 'utf8'));
    const { initScenarioMusicEvents } = await import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
    globalThis.__result = result;
    globalThis.__retries = [];
    globalThis.__onConclude = ending ? () => { ending.atConclude = ending.state; } : undefined;
    const log = [];
    const handlers = new Map();
    globalThis.window = Object.assign(globalThis.window || {}, {
        eventDispatcher: { on: (n, f) => handlers.set(n, f), off() {}, emit() {} },
        gameState: { globalVariables: { ...vars } },
        endingCheck: ending?.endingCheck,
        breakEscapeConfig: { gameId: 7 },
        stateSync: { sync: async () => {} },
        BondVisualiser: { open: (o) => { log.push('credits'); log.opened = o; }, setAutoOpenSuppressed() {} },
        phoneRinger: { suspend: (on) => log.push(`suspend:${on}`), close: () => log.push('close') },
        addEventListener() {}, removeEventListener() {},
        gameAlert: () => log.push('alert'),
    });
    initScenarioMusicEvents({ music: { events: [entry] } });
    handlers.get('end_now')({});
    for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r));
    return log;
}

test('playEntry: a refused conclude opens the refused ending, closes the ringer, no background retry, no alert', async () => {
    const log = await play({ concluded: false, missing: [], offline: false, refused: true, status: 410 });
    assert.equal(log.opened.kind, 'refused');
    assert.ok(log.includes('close') && log.includes('credits'));
    assert.deepEqual(globalThis.__retries, []);
    assert.ok(!log.includes('alert'));
    assert.ok(!log.includes('suspend:false'), 'the mission is over: calls do not ring again');
});

test('playEntry: an offline conclude opens the offline ending and queues the background retry', async () => {
    const log = await play({ concluded: true, missing: [], offline: true });
    assert.equal(log.opened.kind, 'offline');
    assert.deepEqual(globalThis.__retries, [7]);
});

// --- ending stand-down (REVIEW_R2 M2): the credits commit and the refused-conclude uncommit, run for real ---

/** window.endingCheck as a recorder: `state` is the commit, `atConclude` is the state when the conclude request went out. */
function endingRecorder({ needs = false, confirm = async () => true } = {}) {
    const rec = { state: null, calls: [], atConclude: 'unset', held: 0 };
    rec.endingCheck = {
        needsAnswer: () => needs,
        confirm: async () => { rec.calls.push('confirm'); const yes = await confirm(); return yes; },
        hold: () => { rec.held++; },
        commit: (r) => { rec.calls.push(`commit:${r}`); rec.state = rec.state || r; return true; },
        uncommit: (r) => { rec.calls.push(`uncommit:${r}`); rec.state = null; return true; },
        registerRebuilder() {}
    };
    return rec;
}

test('credits start: the ending commits "credits" before the conclude request, and a concluded answer keeps it', async () => {
    const rec = endingRecorder();
    await play({ concluded: true, missing: [], offline: false }, { ending: rec });
    assert.equal(rec.atConclude, 'credits');
    assert.equal(rec.state, 'credits');
    assert.ok(!rec.calls.some((c) => c.startsWith('uncommit')));
});

test('credits start: outstanding work (conclude says missing) clears the commit; an offline answer and a 4xx mission-ended refusal keep it', async () => {
    const refused = endingRecorder();
    await play({ concluded: false, missing: ['x'], offline: false }, { ending: refused });
    assert.equal(refused.atConclude, 'credits');
    assert.deepEqual(refused.calls, ['commit:credits', 'uncommit:conclusion-refused']);
    assert.equal(refused.state, null);
    const offline = endingRecorder();
    await play({ concluded: true, missing: [], offline: true }, { ending: offline });
    assert.equal(offline.state, 'credits');
    const ended = endingRecorder();
    await play({ concluded: false, missing: [], offline: false, refused: true, status: 410 }, { ending: ended });
    assert.equal(ended.state, 'credits', 'the mission is over (4xx): it stays stood down');
});

test('credits entry: no commit when its condition is false, and none while the ending is held on Keep going', async () => {
    const cond = endingRecorder();
    await play({ concluded: true, missing: [], offline: false }, { ending: cond, entry: { trigger: 'end_now', playlist: 'victory', condition: "globalVars.ready === true", credits: [{ text: 'END' }] }, vars: { ready: false } });
    assert.deepEqual(cond.calls, [], 'a false condition does nothing');
    assert.equal(cond.state, null);
    const keep = endingRecorder({ needs: true, confirm: async () => false });
    await play({ concluded: true, missing: [], offline: false }, { ending: keep });
    assert.equal(keep.state, null, 'Keep going: nothing committed');
    assert.equal(keep.held, 1, 'the ending is held for the panel button');
    assert.ok(!keep.calls.some((c) => c.startsWith('commit')));
});
