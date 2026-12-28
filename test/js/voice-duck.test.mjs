// The music drops while a voiced line plays (music/voice-duck.js): the REAL music-controller.js,
// voice-duck.js and tts-manager.js on a fake AudioContext (whose gain params follow their
// scheduled automation), a fake <audio> that fires its events as tasks, and a fake fetch.
// Levels are read from duckGain at a context time.
// Run with: node test/js/voice-duck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const load = rel => import(pathToFileURL(join(js, rel)).href);
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

/** An AudioParam that keeps its automation list, as Web Audio does. */
class FakeParam {
    constructor(ctx) { this.ctx = ctx; this._base = 1; this.events = []; }
    // As in a browser, .value is what the last render quantum left, not the value at this instant
    get value() { return this.at(this.ctx.currentTime - 128 / 48000); }
    set value(v) { this._base = v; this.events = []; }
    at(t) {
        let v = this._base, from = 0;
        for (const e of this.events) {
            if (e.t <= t) { v = e.v; from = e.t; continue; }
            if (e.ramp) v += (e.v - v) * Math.max(0, t - from) / (e.t - from);
            break;
        }
        return v;
    }
    cancelScheduledValues(t) { this.events = this.events.filter(e => e.t < t); }
    setValueAtTime(v, t) { this.events.push({ v, t }); this.events.sort((a, b) => a.t - b.t); }
    linearRampToValueAtTime(v, t) { this.events.push({ v, t, ramp: true }); this.events.sort((a, b) => a.t - b.t); }
    setTargetAtTime() {}
}

const anything = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : anything()), apply: () => anything(), set: () => true });
class FakeAudioContext {
    constructor() { this.currentTime = 10; this.state = 'running'; this.destination = {}; }
    createGain() { return { gain: new FakeParam(this), to: [], connect(n) { this.to.push(n); }, disconnect() {} }; }
    createAnalyser() { return { connect() {}, disconnect() {}, fftSize: 256, frequencyBinCount: 128 }; }
    createMediaElementSource() { return { connect() {}, disconnect() {} }; }
    createBufferSource() { return anything(); }
    decodeAudioData() { return Promise.reject(new Error('no decoder here')); }
    resume() { return Promise.resolve(); }
}

/** How the next clip behaves: 'ok', 'loadfail' or 'reject' (play() refused). */
let clip = 'ok';
const elements = [];
class FakeAudio extends EventTarget {
    constructor() { super(); this._src = ''; this.paused = true; this.ended = false; this.duration = 2; this.currentTime = 0; this.volume = 1; this._loaded = false; elements.push(this); }
    fire(type) { setTimeout(() => this.dispatchEvent(new Event(type)), 0); }
    get src() { return this._src; }
    set src(v) {
        // Loading over an earlier load, even one whose src attribute was since removed
        if (this._loaded) { this.fire('abort'); this.fire('emptied'); }
        this._loaded = true;
        this._src = v; this.paused = true; this.ended = false;
        this.fire(clip === 'loadfail' ? 'error' : 'loadedmetadata');
    }
    removeAttribute(name) { if (name === 'src') { this._src = ''; this.paused = true; } }
    pause() { if (!this.paused) { this.paused = true; this.fire('pause'); } }
    async play() {
        if (clip === 'reject') throw new Error('NotAllowedError');
        this.paused = false; this.fire('playing');
    }
    finish() { this.ended = true; this.paused = true; this.fire('pause'); this.fire('ended'); }
}

const windowTarget = new EventTarget();
const documentTarget = Object.assign(new EventTarget(), { visibilityState: 'visible', querySelector: () => null });
const store = new Map();
Object.assign(globalThis, {
    window: globalThis,
    addEventListener: windowTarget.addEventListener.bind(windowTarget),
    removeEventListener: windowTarget.removeEventListener.bind(windowTarget),
    dispatchEvent: windowTarget.dispatchEvent.bind(windowTarget),
    document: documentTarget,
    AudioContext: FakeAudioContext,
    Audio: FakeAudio,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    fetch: async () => ({ ok: true, blob: async () => ({ size: 1 }), headers: { get: () => null } }),
});
URL.createObjectURL = () => 'blob:clip';
URL.revokeObjectURL = () => {};
Object.defineProperty(globalThis, 'navigator', { value: { locks: { request: () => new Promise(() => {}) } }, configurable: true });

const { default: MusicController } = await load('music/music-controller.js');
const { default: voiceDuck, setScenarioVoiceDuck } = await load('music/voice-duck.js');
const { default: TTSManager } = await load('systems/tts-manager.js');
const { MUSIC_CONFIG } = await load('music/music-config.js');

const ctx = MusicController.context;
const duck = MusicController.duckGain.gain;
const DOWN = Math.pow(10, -4 / 20);
const RECOVERED = 3;   // seconds: past the 1.8 s hold and the 0.6 s rise
const tick = () => new Promise(r => setTimeout(r, 5));
const advance = async s => { await tick(); ctx.currentTime += s; };
const near = (actual, expected, msg) => assert.ok(Math.abs(actual - expected) < 0.005, `${msg || 'level'}: ${actual} != ${expected}`);
const level = (expected, msg) => near(duck.at(ctx.currentTime), expected, msg);
const later = (s, expected, msg) => near(duck.at(ctx.currentTime + s), expected, msg);

/** Back to silence at full level, then `n` fresh managers. */
async function setup(n = 1) {
    for (const t of [...voiceDuck.voices]) voiceDuck.release(t);
    clip = 'ok';
    voiceDuck.setEnabled(true);
    MusicController.setMusicVolume(0.3);
    MusicController.setVoiceVolume(1);
    MusicController.setMasterVolume(1);
    await advance(5);
    level(1, 'at rest');
    return Array.from({ length: n }, () => new TTSManager());
}

async function say(mgr, text = 'Morning.', options) {
    const result = await mgr.play('kevin', text, options);
    await tick();
    return result;
}

test('duckGain sits between musicGain and masterGain; the analyser stays on musicGain', () => {
    assert.ok(MusicController.musicGain.to.includes(MusicController.duckGain));
    assert.ok(!MusicController.musicGain.to.includes(MusicController.masterGain));
    assert.ok(MusicController.musicGain.to.includes(MusicController.analyser));
    assert.deepEqual(MusicController.duckGain.to, [MusicController.masterGain]);
});

test('down over 200 ms, held 1800 ms after the line, up over 600 ms; getState never shows it', async () => {
    const [mgr] = await setup();
    const before = MusicController.getState();
    const saved = store.get('be_music_vol');
    await say(mgr);
    level(1, 'starts from full');
    later(0.1, (1 + DOWN) / 2, 'half way down');
    later(0.2, DOWN, 'down');
    await advance(2);
    mgr.audio.finish();
    await tick();
    later(1.79, DOWN, 'holding');
    later(2.1, (1 + DOWN) / 2, 'half way up');
    later(2.4, 1, 'back');
    assert.deepEqual(MusicController.getState(), before);
    assert.equal(store.get('be_music_vol'), saved);
    assert.equal(MusicController.musicGain.gain.value, 0.3);
});

test('a second line 1.5 s later stays down; one during the rise turns it from where it is', async () => {
    const [mgr] = await setup();
    await say(mgr);
    await advance(1);
    mgr.audio.finish();
    await advance(1.5);
    level(DOWN);
    await say(mgr, 'Again.');
    for (const s of [0, 0.1, 0.5, 2]) later(s, DOWN, `stays down at +${s}`);

    mgr.audio.finish();
    await advance(2.1);
    const mid = duck.at(ctx.currentTime);
    assert.ok(mid > DOWN + 0.05 && mid < 0.95, `rising: ${mid}`);
    await say(mgr, 'Third.');
    // Tight: a level read from gain.value is a quantum stale, a step of under 0.002 here
    assert.ok(Math.abs(duck.at(ctx.currentTime) - mid) < 1e-6, `no jump: ${duck.at(ctx.currentTime)} != ${mid}`);
    later(0.2, DOWN);
});

test('overlapping voices: down until the last one ends', async () => {
    const [a, b] = await setup(2);
    await say(a);
    await say(b);
    await advance(1);
    a.audio.finish();
    await advance(3);
    level(DOWN, 'b still speaking');
    b.audio.finish();
    await advance(RECOVERED);
    level(1);
});

test('load failure and play() rejection leave the music up', async () => {
    const [mgr] = await setup();
    for (const how of ['loadfail', 'reject']) {
        clip = how;
        assert.equal(await say(mgr, how), null);
        await advance(1);
        level(1, how);
        assert.equal(voiceDuck.voices.size, 0);
    }
});

for (const [name, act] of [
    ['mid-line error', mgr => mgr.audio.fire('error')],
    ['abort', mgr => mgr.audio.fire('abort')],
    ['stop (skip, chat close)', mgr => mgr.stop()],
    ['destroy', mgr => mgr.destroy()],
    ['pause', mgr => mgr.audio.pause()],
    ['emptied (element re-loaded)', mgr => mgr.audio.fire('emptied')],
]) {
    test(`${name} brings it back up`, async () => {
        const [mgr] = await setup();
        await say(mgr);
        await advance(1);
        level(DOWN);
        act(mgr);
        await advance(RECOVERED);
        level(1);
        assert.equal(voiceDuck.voices.size, 0);
    });
}

test('stop() and destroy() let go at once, before any queued event', async () => {
    for (const how of ['stop', 'destroy']) {
        const [mgr] = await setup();
        await say(mgr);
        assert.equal(voiceDuck.voices.size, 1);
        mgr[how]();
        assert.equal(voiceDuck.voices.size, 0, how);
    }
});

test('stop() straight after play(), before the queued playing event, does not stick down', async () => {
    const [mgr] = await setup();
    await mgr.play('kevin', 'Quick.');
    mgr.stop();
    await advance(2);
    level(1);
    assert.equal(voiceDuck.voices.size, 0);
});

test('a superseded play leaves no token behind', async () => {
    const [mgr] = await setup();
    await say(mgr, 'One.');
    const first = mgr.play('kevin', 'Two.');
    const second = mgr.play('kevin', 'Three.');
    await first; await second; await tick();
    assert.equal(voiceDuck.voices.size, 1);
    mgr.audio.finish();
    await advance(RECOVERED);
    level(1);
    assert.equal(voiceDuck.voices.size, 0);
});

test('tab hidden then shown with a line that ended without an event', async () => {
    for (const [target, type] of [[documentTarget, 'visibilitychange'], [windowTarget, 'pageshow']]) {
        const [mgr, live] = await setup(2);
        await say(mgr);
        await say(live);
        await advance(1);
        mgr.audio.ended = true;           // no 'ended' event ever arrives
        target.dispatchEvent(new Event(type));
        assert.deepEqual([...voiceDuck.voices], [live], 'the live line keeps its token');
        live.audio.paused = true;
        target.dispatchEvent(new Event(type));
        await advance(RECOVERED);
        level(1, type);
    }
});

test('volume sliders mid-line: music off stays off, voice or master at 0 lifts the duck', async () => {
    const [mgr] = await setup();
    await say(mgr);
    await advance(1);
    MusicController.isLeader = true;      // only the leader announces slider moves
    MusicController.setMusicVolume(0);
    assert.equal(MusicController.musicGain.gain.value, 0);
    MusicController.setMusicVolume(0.6);
    assert.equal(MusicController.musicGain.gain.value, 0.6);
    assert.equal(MusicController.getState().musicVolume, 0.6);
    level(DOWN, 'the music slider leaves the duck alone');
    for (const set of ['setVoiceVolume', 'setMasterVolume']) {
        MusicController[set](0);
        await advance(RECOVERED);
        level(1, `${set}(0)`);
        MusicController[set](1);
        await advance(0.3);
        level(DOWN, `${set}(1)`);
    }
    MusicController.isLeader = false;
});

test('a faint line does not lower; crossing 0.5 mid-line switches', async () => {
    const [mgr] = await setup();
    await say(mgr, 'Psst.', { volume: 0.4 });
    await advance(1);
    level(1, 'faint');
    mgr.setDistanceGain(0.7);
    await advance(0.3);
    level(DOWN, 'walked closer');
    mgr.setDistanceGain(0.2);
    await advance(RECOVERED);
    level(1, 'walked away');
});

test('playlist change and stop while down leave duckGain alone', async () => {
    const [mgr] = await setup();
    MusicController.isLeader = true;
    MusicController._playTrack = () => {};
    await say(mgr);
    await advance(1);
    const events = JSON.stringify(duck.events);
    MusicController.switchPlaylist('silence');
    MusicController.switchPlaylist('noir');
    MusicController._currentSource = { stop() {} };
    MusicController._currentTrackGain = MusicController.context.createGain();
    MusicController._stopCurrent(true);
    MusicController.stopAfterCurrentTrack();
    assert.equal(JSON.stringify(duck.events), events);
    level(DOWN);
    MusicController.isLeader = false;
});

test('the scenario switch: false never lowers and lifts a line in progress; true or absent lowers', async () => {
    const [mgr] = await setup();
    await say(mgr);
    await advance(1);
    setScenarioVoiceDuck({ music: { voiceDuck: false } });
    await advance(RECOVERED);
    level(1, 'lifted');
    await say(mgr, 'More.');
    await advance(1);
    level(1, 'false');
    for (const [name, scenario] of [['true', { music: { voiceDuck: true } }], ['no key', { music: {} }], ['no music', {}]]) {
        setScenarioVoiceDuck({ music: { voiceDuck: false } });
        await advance(RECOVERED);
        setScenarioVoiceDuck(scenario);
        await advance(0.3);
        level(DOWN, name);
    }
    // game.js calls it for every scenario, before and outside the `music` check
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    assert.match(game, /\n    setScenarioVoiceDuck\(gameScenario\);\n    if \(gameScenario\?\.music\)/);
});

test('depthDb is the number that sets the depth', async () => {
    const [mgr] = await setup();
    const was = MUSIC_CONFIG.voiceDuck.depthDb;
    MUSIC_CONFIG.voiceDuck.depthDb = -12;
    await say(mgr);
    later(0.2, Math.pow(10, -12 / 20));
    MUSIC_CONFIG.voiceDuck.depthDb = was;
});

test('a suspended or missing context does nothing harmful', async () => {
    const [mgr] = await setup();
    ctx.state = 'suspended';
    await say(mgr);
    mgr.stop();
    ctx.state = 'running';
    await advance(RECOVERED);
    level(1);
    const gain = MusicController.duckGain;
    MusicController.duckGain = undefined;
    await say(mgr, 'No graph.');
    mgr.stop();
    MusicController.duckGain = gain;
});

test('phone browser-speech fallback: hold on start, release on end, error, cancel and close', async () => {
    await setup();
    const phone = readFileSync(join(js, 'minigames/phone-chat/phone-chat-ui.js'), 'utf8');
    const synth = { speaking: false, paused: false, cancel() { this.speaking = false; }, speak(u) { this.speaking = true; u.onstart(); } };
    const lift = name => {
        const m = phone.match(new RegExp(`\\n    (async )?${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
        assert.ok(m, `${name} found`);
        return new Function('voiceDuck', 'MusicController', 'SpeechSynthesisUtterance',
            `return ${m[1] ? 'async ' : ''}function (${m[2]}) {\n${m[3]}\n};`)(voiceDuck, MusicController, function () {});
    };
    const ui = {
        isPlaying: false, speechAvailable: true, speechSynthesis: synth, voiceSettings: { volume: 1 },
        currentNPCId: null, npcManager: {}, ttsManager: { stop() {}, destroy() {} }, updatePlayButton() {},
    };
    for (const name of ['playVoiceMessage', 'stopVoiceMessage', '_newSpeechDuck', '_holdSpeechDuck', '_releaseSpeechDuck']) ui[name] = lift(name);

    for (const [name, end] of [
        ['end', u => u.onend()],
        ['error', u => u.onerror({})],
        ['cancel', () => ui.stopVoiceMessage(null)],
    ]) {
        await ui.playVoiceMessage('Hello.', null);
        await advance(0.3);
        level(DOWN, `speaking (${name})`);
        synth.speaking = false;
        end(ui.currentUtterance);
        await advance(RECOVERED);
        level(1, name);
        ui.isPlaying = false;
    }
    await ui.playVoiceMessage('Hello.', null);
    const stale = ui.currentUtterance;
    ui.stopVoiceMessage(null);
    stale.onstart();                      // a start that lands after the cancel
    assert.equal(voiceDuck.voices.size, 0);
    assert.match(phone, /this\.speechSynthesis\.cancel\(\);\n        \}\n        this\._releaseSpeechDuck\?\.\(\);\n\n        this\.isPlaying = false;\n        this\.currentPlayButton = null;/, 'cleanup releases');
});
