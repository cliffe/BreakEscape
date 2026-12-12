// A clip whose duration reads NaN is "unknown", not silent (release follow-up, 5 Dec).
//  - TTSManager.play() gives a NaN length a moment to turn up (durationchange) before settling.
//  - PhoneCallVoice.speak() treats a NaN length while the clip plays as playing: it waits for the
//    clip's ended event instead of reporting 'silent' and skipping the line's wait.
//  - A null (no clip) still reads as silent.
// The real play() runs on a fake <audio>; PhoneCallVoice is the real class.
// Run with: bin/test-js test/js/tts-nan-duration.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const mgrSrc = readFileSync(join(js, 'systems/tts-manager.js'), 'utf8');

function method(src, name, deps) {
    const m = src.match(new RegExp(`\\n    (async )?${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const head = m[1] ? 'async function' : 'function';
    return new Function(...Object.keys(deps), `return ${head} (${m[2]}) {\n${m[3]}\n};`)(...Object.values(deps));
}

/** loadedmetadata fires with duration NaN; `lengthAt` (ms) later the real length lands via durationchange. */
class FakeAudio extends EventTarget {
    constructor(lengthAt, initial = NaN) { super(); this._src = ''; this.paused = true; this.ended = false; this.duration = initial; this.lengthAt = lengthAt; }
    /** Listeners currently attached for an event type. */
    count(type) { return this._ls?.get(type)?.size || 0; }
    addEventListener(type, fn, o) {
        const m = (this._ls ||= new Map());
        if (!m.has(type)) m.set(type, new Set());
        m.get(type).add(fn);
        return super.addEventListener(type, fn, o);
    }
    removeEventListener(type, fn, o) {
        this._ls?.get(type)?.delete(fn);
        return super.removeEventListener(type, fn, o);
    }
    get src() { return this._src; }
    set src(v) {
        this._src = v;
        setTimeout(() => this.dispatchEvent(new Event('loadedmetadata')), 0);
        if (this.lengthAt != null) setTimeout(() => { this.duration = 3; this.dispatchEvent(new Event('durationchange')); }, this.lengthAt);
    }
    removeAttribute() { this._src = ''; }
    pause() { this.paused = true; }
    async play() { this.paused = false; }
}

function manager(lengthAt, initial = NaN) {
    const deps = {
        ApiClient: { getTTS: async () => ({ size: 1 }) },
        URL: { createObjectURL: () => 'blob:1', revokeObjectURL: () => {} },
        MusicController: { context: null },
        console
    };
    const mgr = {
        audio: new FakeAudio(lengthAt, initial), enabled: true, preloadCache: new Map(), playing: false, _hasSrc: false,
        currentText: null, lipSync: null, playSeq: 0,
        _setActiveFXProfile() {}, _resolveFXProfile() { return null; }, _ensureAudioContext() {}, _alignLipSync() {}, setDistanceGain() {}
    };
    mgr._cacheKey = method(mgrSrc, '_cacheKey', {});
    mgr.stop = method(mgrSrc, 'stop', deps);
    mgr.play = method(mgrSrc, 'play', deps);
    return mgr;
}

test('a NaN length that turns up on durationchange is used, not read as silent', async () => {
    const mgr = manager(30);
    assert.equal(await mgr.play('npc', 'Hello there.'), 3000);
});

test('a length that never turns up stays NaN (unknown), and the clip still plays', async () => {
    const mgr = manager(null);
    const d = await mgr.play('npc', 'Hello there.');
    assert.ok(Number.isNaN(d), 'NaN reaches the caller');
    assert.equal(mgr.playing, true);
});

test('PhoneCallVoice: NaN length while playing waits for ended; no clip is silent', async () => {
    const { PhoneCallVoice } = await import(pathToFileURL(join(js, 'minigames/phone-chat/phone-call-voice.js')).href);
    const mk = (result, playing) => {
        const tts = { onEnded(cb) { this.cb = cb; }, play: async () => result, isPlaying: () => playing, stop() {}, setVoiceFX() {} };
        return tts;
    };
    // NaN while playing: still pending until the clip ends
    const tts = mk(NaN, true);
    const v = new PhoneCallVoice(tts, { graceMs: 10 });
    let state = 'pending';
    const p = v.speak('npc', 'A line that takes a while.').then(r => { state = r; });
    await new Promise(r => setTimeout(r, 60));
    assert.equal(state, 'pending', 'does not report silent or finish early');
    tts.cb();
    await p;
    assert.equal(state, 'played');
    // null: no clip
    const silent = new PhoneCallVoice(mk(null, false), { graceMs: 10 });
    assert.equal(await silent.speak('npc', 'x'), 'silent');
    // NaN but not playing (failed to start): silent
    const dead = new PhoneCallVoice(mk(NaN, false), { graceMs: 10 });
    assert.equal(await dead.speak('npc', 'x'), 'silent');
});

test('a clip whose length is known at loadedmetadata resolves at once, with no 1.5 s wait', async () => {
    const mgr = manager(null, 3);
    // Spy on setTimeout instead of timing: the 1.5 s length wait must never be armed.
    const realSetTimeout = globalThis.setTimeout;
    const armed = [];
    globalThis.setTimeout = (fn, ms, ...a) => { armed.push(ms); return realSetTimeout(fn, ms, ...a); };
    try { assert.equal(await mgr.play('npc', 'Hello there.'), 3000); } finally { globalThis.setTimeout = realSetTimeout; }
    assert.ok(!armed.includes(1500), `no NaN wait armed (timers: ${armed})`);
});

test('the durationchange listener is gone once the length has turned up (and after the wait times out)', async () => {
    const found = manager(30);
    await found.play('npc', 'Hello there.');
    assert.equal(found.audio.count('durationchange'), 0, 'removed after a length arrives');
    const never = manager(null);
    await never.play('npc', 'Hello there.');
    assert.equal(never.audio.count('durationchange'), 0, 'removed when the wait times out');
    // a later durationchange does not run the settled promise again
    never.audio.duration = 5;
    never.audio.dispatchEvent(new Event('durationchange'));
});

test('an audio error during the NaN wait rejects and leaves no listener or timer behind', async () => {
    const mgr = manager(null);
    const p = mgr.play('npc', 'Hello there.');
    await new Promise(r => setTimeout(r, 20));
    assert.equal(mgr.audio.count('durationchange'), 1, 'waiting for the length');
    mgr.audio.dispatchEvent(new Event('error'));
    const d = await p;
    assert.equal(d, null, 'play() reports no clip');
    assert.equal(mgr.audio.count('durationchange'), 0);
    assert.equal(mgr.audio.count('loadedmetadata'), 0);
});

const phoneTts = (result, playing) => ({
    onEnded(cb) { this.cb = cb; }, onError(cb) { this.err = cb; },
    play: async () => result, isPlaying: () => playing, stop() {}, setVoiceFX() {}
});
const loadVoice = async () => (await import(pathToFileURL(join(js, 'minigames/phone-chat/phone-call-voice.js')).href)).PhoneCallVoice;

test('PhoneCallVoice: an unknown length holds past the text estimate and releases on ended, not on the estimate timer', async () => {
    const PhoneCallVoice = await loadVoice();
    const tts = phoneTts(NaN, true);
    const v = new PhoneCallVoice(tts, { graceMs: 10 });
    let state = 'pending';
    const p = v.speak('npc', 'Hi.').then(r => { state = r; });   // estimate: the 2000 ms floor
    await new Promise(r => setTimeout(r, 2300));
    assert.equal(state, 'pending', 'still held after the estimate has elapsed, before ended');
    tts.cb();
    await p;
    assert.equal(state, 'played');
});

test('PhoneCallVoice: an Infinity length is unknown too (held until ended), not released at once', async () => {
    const PhoneCallVoice = await loadVoice();
    const tts = phoneTts(Infinity, true);
    const v = new PhoneCallVoice(tts, { graceMs: 10 });
    let state = 'pending';
    const p = v.speak('npc', 'A line that takes a while.').then(r => { state = r; });
    await new Promise(r => setTimeout(r, 200));
    assert.equal(state, 'pending');
    tts.cb();
    await p;
    assert.equal(state, 'played');
});

test('PhoneCallVoice: the clip erroring mid-play releases the line', async () => {
    const PhoneCallVoice = await loadVoice();
    const tts = phoneTts(NaN, true);
    const v = new PhoneCallVoice(tts, { graceMs: 10 });
    let state = 'pending';
    const p = v.speak('npc', 'A line that takes a while.').then(r => { state = r; });
    await new Promise(r => setTimeout(r, 100));
    assert.equal(state, 'pending');
    tts.err();
    await p;
    assert.equal(state, 'played');
});

test('spokenEstimateMs: a floor of 2 s, then 90 ms a character', async () => {
    const { spokenEstimateMs } = await import(pathToFileURL(join(js, 'minigames/person-chat/dialogue-pacing.js')).href);
    assert.equal(spokenEstimateMs(''), 2000);
    assert.equal(spokenEstimateMs(null), 2000);
    assert.equal(spokenEstimateMs('x'.repeat(100)), 9000);
});
