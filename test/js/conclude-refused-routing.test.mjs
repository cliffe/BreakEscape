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

async function play(result) {
    const dir = mkdtempSync(join(tmpdir(), 'conclude-routing-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const stub = (name, body) => writeFileSync(join(dir, name), body);
    stub('music-controller.js', 'export default { playTrack() {}, switchPlaylist() {}, stopAfterCurrentTrack() {}, startDefault() {}, getState() { return {}; }, isLeader: false, context: null };');
    stub('closing-sequence.js', 'export const buildEndSequence = () => [{ text: "END" }]; export const replayEndingEntry = () => null;');
    stub('ending-audio.js', 'export const playEndingMusic = () => null; export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    stub('music-config.js', 'export const MUSIC_CONFIG = {};');
    stub('conclude-mission.js', `export const concludeWithRetry = () => Promise.resolve(globalThis.__result);
export const offlineEndingOptions = (o) => ({ ...o, kind: 'offline' });
export const refusedEndingOptions = (o) => ({ ...o, kind: 'refused' });
export const queueConcludeRetry = (id) => { globalThis.__retries.push(id); };
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);
    writeFileSync(join(dir, 'scenario-music-events.js'), readFileSync(join(jsRoot, 'music/scenario-music-events.js'), 'utf8'));
    const { initScenarioMusicEvents } = await import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
    globalThis.__result = result;
    globalThis.__retries = [];
    const log = [];
    const handlers = new Map();
    globalThis.window = Object.assign(globalThis.window || {}, {
        eventDispatcher: { on: (n, f) => handlers.set(n, f), off() {}, emit() {} },
        gameState: { globalVariables: {} },
        breakEscapeConfig: { gameId: 7 },
        stateSync: { sync: async () => {} },
        BondVisualiser: { open: (o) => { log.push('credits'); log.opened = o; }, setAutoOpenSuppressed() {} },
        phoneRinger: { suspend: (on) => log.push(`suspend:${on}`), close: () => log.push('close') },
        addEventListener() {}, removeEventListener() {},
        gameAlert: () => log.push('alert'),
    });
    initScenarioMusicEvents({ music: { events: [{ trigger: 'end_now', playlist: 'victory', credits: [{ text: 'END' }] }] } });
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
