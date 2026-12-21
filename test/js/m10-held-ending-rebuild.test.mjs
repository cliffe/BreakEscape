// m10's held ending rebuilt after a reload (the credits rebuilder in scenario-music-events.js). The
// night_closed entries share one trigger and are told apart by globalVars.ending, so the rebuilder
// must hand the entry's condition the global's current value ("value === true"). Without it every
// condition on the trigger fails, or only an entry that ignores value matches, and a held "executed"
// or "scorched" ending comes back as the first entry (victory music, the arrest card).
// Entry conditions are read from the rendered scenario; no flag values are written here.
// Real modules: the rendered m10 scenario, scenario-music-events.js, closing-sequence.js.
// Stubbed: the music controller, ending audio, the conclude request.
// Run with: node test/js/m10-held-ending-rebuild.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { renderScenario, root } from './helpers/mapping-sim.mjs';

const jsRoot = join(root, 'public/break_escape/js');
const quiet = { log: console.log, warn: console.warn };
console.log = () => {};
console.warn = () => {};

const { scenario, error } = renderScenario('m10_full_disclosure');
assert.ok(scenario, `m10 renders: ${error}`);
const TRIGGER = 'global_variable_changed:night_closed';
const GLOBAL_TRIGGER_RECORD = { reason: 'credits', trigger: TRIGGER };

const entries = scenario.music.events.filter((e) => e.trigger === TRIGGER);
/** The ending an entry answers to, read from its own condition. */
const endingOf = (e) => e.condition.match(/globalVars\.ending\s*===\s*'([^']+)'/)?.[1];
const texts = (credits) => (credits || []).map((c) => c.text);
/** The opened credits start with the closing card's lines, and carry the entry's own credits rows. */
function assertOwnCredits(opened, entry, how) {
    const got = texts(opened.credits);
    const own = texts(entry.credits).filter(Boolean);
    assert.ok(got[0].startsWith(entry.closingCard.lines[0].text), `${how}: opens on its own closing card`);
    for (const t of own) assert.ok(got.includes(t), `${how}: carries its own credits row "${String(t).slice(0, 30)}"`);
}

let loadCount = 0;
async function loadEvents() {
    const dir = mkdtempSync(join(tmpdir(), `m10-held-ending-${loadCount++}-`));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const stub = (name, body) => writeFileSync(join(dir, name), body);
    stub('music-controller.js', `const s = { playlist: null, trackTitle: null, playing: false };
export default {
  isLeader: true, context: null,
  playTrack(title, playlist) { globalThis.__music.push(['track', title, playlist]); Object.assign(s, { playlist, trackTitle: title, playing: true }); },
  switchPlaylist(playlist) { globalThis.__music.push(['playlist', playlist]); Object.assign(s, { playlist, trackTitle: 'shuffled', playing: true }); },
  stopAfterCurrentTrack() {}, startDefault() {},
  getState() { return { ...s }; },
};`);
    stub('ending-audio.js', 'export const playEndingMusic = () => ({ ready: Promise.resolve() }); export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    stub('music-config.js', 'export const MUSIC_CONFIG = { playlists: {} };');
    stub('conclude-mission.js', `export const concludeWithRetry = () => Promise.resolve({ concluded: true, missing: [], offline: false, score: 77 });
export const offlineEndingOptions = (o) => o; export const refusedEndingOptions = (o) => o; export const queueConcludeRetry = () => {};
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);
    writeFileSync(join(dir, 'closing-sequence.js'), readFileSync(join(jsRoot, 'music/closing-sequence.js'), 'utf8'));
    writeFileSync(join(dir, 'scenario-music-events.js'), readFileSync(join(jsRoot, 'music/scenario-music-events.js'), 'utf8'));
    return import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
}

function page(globals) {
    const handlers = new Map();
    const opened = [];
    const rebuilders = {};
    globalThis.__music = [];
    globalThis.window = {
        eventDispatcher: {
            on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); },
            off: (n, f) => handlers.set(n, (handlers.get(n) || []).filter((g) => g !== f)),
            emit: (n, d) => (handlers.get(n) || []).slice().forEach((f) => f(d)),
        },
        gameState: { globalVariables: globals },
        gameScenario: scenario,
        breakEscapeConfig: { gameId: 1 },
        stateSync: { sync: async () => {} },
        BondVisualiser: { open: (o) => opened.push(o), setAutoOpenSuppressed() {} },
        phoneRinger: { suspend() {}, close() {} },
        endingCheck: {
            needsAnswer: () => false, confirm: () => Promise.resolve(true), hold() {}, commit() {}, uncommit() {},
            registerRebuilder: (reason, fn) => { rebuilders[reason] = fn; },
        },
        addEventListener() {}, removeEventListener() {},
    };
    return { opened, rebuilders };
}

const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };

/** Reload with night_closed and the ending set, then rebuild the held credits by its global trigger. */
async function rebuild(ending) {
    const M = await loadEvents();
    const globals = { ...scenario.globalVariables, night_closed: true, ending };
    const p = page(globals);
    M.initScenarioMusicEvents(scenario);
    const proceed = p.rebuilders.credits?.(GLOBAL_TRIGGER_RECORD);
    assert.equal(typeof proceed, 'function', `the held ${ending} ending can be rebuilt by its global trigger`);
    proceed();
    await settle();
    return p;
}

test('the rendered m10 night_closed entries are one per ending, each with its own credits', () => {
    assert.ok(entries.length >= 3, 'several endings share the trigger');
    const endings = entries.map(endingOf);
    assert.ok(endings.every(Boolean), 'every entry names its ending');
    assert.equal(new Set(endings).size, endings.length, 'one entry per ending');
    assert.ok(entries.every((e) => /value === true/.test(e.condition)), 'each reads the global value');
});

test('a held ending that is not the first entry rebuilds as its own entry', async () => {
    const own = entries.find((e) => endingOf(e) === 'executed');
    assert.ok(own, 'an executed entry');
    assert.notEqual(entries.indexOf(own), 0, 'executed is not the first entry on the trigger');
    const first = entries[0];
    assert.notDeepEqual(texts(first.credits), texts(own.credits), 'the first entry reads differently');
    assert.notEqual(first.playlist, own.playlist, 'and plays from a different playlist');

    const p = await rebuild('executed');
    assert.equal(p.opened.length, 1, 'one credits open');
    assertOwnCredits(p.opened[0], own, 'executed');
    assert.ok(!texts(p.opened[0].credits)[0].startsWith(first.closingCard.lines[0].text), 'not the first entry\'s card');
    assert.equal(p.opened[0].statusText, own.statusText);
    assert.equal(globalThis.__music[0]?.[2] ?? globalThis.__music[0]?.[1], own.playlist, 'the executed entry\'s playlist');
    assert.ok(!globalThis.__music.some((m) => m.includes(first.playlist)), 'nothing from the first entry\'s playlist');
});

test('every ending on the trigger rebuilds as its own entry, one credits open each', async () => {
    for (const own of entries) {
        const ending = endingOf(own);
        const p = await rebuild(ending);
        assert.equal(p.opened.length, 1, `${ending}: one credits open`);
        assertOwnCredits(p.opened[0], own, ending);
        assert.equal(p.opened[0].statusText, own.statusText, `${ending}: its own status`);
        assert.equal(p.opened[0].headerText, own.headerText, `${ending}: its own header`);
    }
});

test('a second ending value picks a different entry from the first', async () => {
    const [a, b] = ['executed', 'scorched'].map((e) => entries.find((x) => endingOf(x) === e));
    assert.ok(a && b);
    const pa = await rebuild('executed');
    const pb = await rebuild('scorched');
    assertOwnCredits(pa.opened[0], a, 'executed');
    assertOwnCredits(pb.opened[0], b, 'scorched');
    assert.notDeepEqual(texts(pa.opened[0].credits), texts(pb.opened[0].credits));
});

test.after(() => { console.log = quiet.log; console.warn = quiet.warn; });
