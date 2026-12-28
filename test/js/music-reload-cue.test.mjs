// After a reload only game_loaded entries used to run, so a mood set by a global's change (m02's
// threat while the Bed 2 crisis runs) came back as the briefing-played mood. scenario-music-events.js
// now replays, on game_loaded, the last plain playlist entry whose global is set and whose condition
// holds. Endings, one-track cues and globals going false are left alone.
// Real source in jsdom. Run with: node test/js/music-reload-cue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };

const switches = [];
window.MusicController = {
    switchPlaylist: (name, fade) => { switches.push([name, fade]); },
    playTrack: (track, name) => { switches.push([`${name}:${track}`]); },
    startDefault() {}, stopAfterCurrentTrack() {}, getState: () => ({}), isLeader: () => true
};

const { initScenarioMusicEvents, reloadCueEntry } = await import(pathToFileURL(join(js, 'music/scenario-music-events.js')));

function bus() {
    const h = {};
    return {
        on: (e, f) => { (h[e] ||= []).push(f); },
        off: (e, f) => { h[e] = (h[e] || []).filter((x) => x !== f); },
        emit: (e, d) => { (h[e] || []).slice().forEach((f) => f(d)); }
    };
}

// m02's shape: briefing moods on load, threat on the hijack, noir when the crisis ends, an ending
const EVENTS = [
    { trigger: 'game_loaded', condition: '!globalVars.briefing_played', playlist: 'cutscene', fade: false },
    { trigger: 'game_loaded', condition: 'globalVars.briefing_played === true', playlist: 'noir', fade: false },
    { trigger: 'global_variable_changed:hijacked', condition: 'value === true', playlist: 'threat', fade: true, restoreOnReload: true },
    { trigger: 'global_variable_changed:over', condition: 'value === true', playlist: 'noir', fade: true, restoreOnReload: true },
    { trigger: 'global_variable_changed:quiet', condition: 'value === false', playlist: 'calm', fade: true, restoreOnReload: true },
    { trigger: 'global_variable_changed:done', condition: 'value === true', playlist: 'victory', track: 'Digital Ghost', fade: true, restoreOnReload: true },
    { trigger: 'global_variable_changed:ended', condition: 'value === true', playlist: 'victory', credits: [{ text: 'END' }], restoreOnReload: true }
];
const UNFLAGGED = EVENTS.map(({ restoreOnReload, ...e }) => e);

function reload(globals, events = EVENTS) {
    window.gameState.globalVariables = { ...globals };
    window.eventDispatcher = bus();
    switches.length = 0;
    initScenarioMusicEvents({ music: { events } });
    window.eventDispatcher.emit('game_loaded', {});
    return switches.map((s) => s[0]);
}

test('a fresh game plays only the game_loaded mood', () => {
    assert.deepEqual(reload({ briefing_played: false, hijacked: false, over: false, quiet: false }), ['cutscene']);
});

test('a reload during the crisis ends on threat, without a fade', () => {
    assert.deepEqual(reload({ briefing_played: true, hijacked: true, over: false }), ['noir', 'threat']);
    assert.equal(switches.at(-1)[1], false);
});

test('a reload after the crisis ends on noir (the later entry in the list wins)', () => {
    assert.deepEqual(reload({ briefing_played: true, hijacked: true, over: true }), ['noir', 'noir']);
});

test('an entry without restoreOnReload is never restored', () => {
    assert.equal(reloadCueEntry(UNFLAGGED, { hijacked: true }), null);
    // a later unflagged entry does not beat an earlier flagged one
    const mixed = EVENTS.map((e) => e.trigger.endsWith(':over') ? { ...e, restoreOnReload: false } : e);
    assert.equal(reloadCueEntry(mixed, { hijacked: true, over: true }).entry.playlist, 'threat');
});

test('with start and end both flagged and both true, the later one wins', () => {
    assert.equal(reloadCueEntry(EVENTS, { hijacked: true, over: true }).entry.playlist, 'noir');
});

test('with no flags a reload switches nothing beyond the game_loaded mood', () => {
    assert.deepEqual(reload({ briefing_played: true, hijacked: true, over: true }, UNFLAGGED), ['noir']);
});

test('track cues, endings and globals going false are never replayed', () => {
    assert.equal(reloadCueEntry(EVENTS, { done: true }), null);
    assert.equal(reloadCueEntry(EVENTS, { ended: true }), null);
    assert.equal(reloadCueEntry(EVENTS, { quiet: false }), null);
    assert.equal(reloadCueEntry(EVENTS, {}), null);
    assert.equal(reloadCueEntry(EVENTS, { hijacked: true }).entry.playlist, 'threat');
});

test('a second init does not leave a stale game_loaded listener behind', () => {
    window.gameState.globalVariables = { briefing_played: true, hijacked: true };
    window.eventDispatcher = bus();
    initScenarioMusicEvents({ music: { events: EVENTS } });
    initScenarioMusicEvents({ music: { events: EVENTS } });
    switches.length = 0;
    window.eventDispatcher.emit('game_loaded', {});
    assert.deepEqual(switches.map((s) => s[0]), ['noir', 'threat']);
});
