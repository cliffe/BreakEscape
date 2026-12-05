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
    constructor(lengthAt) { super(); this._src = ''; this.paused = true; this.ended = false; this.duration = NaN; this.lengthAt = lengthAt; }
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

function manager(lengthAt) {
    const deps = {
        ApiClient: { getTTS: async () => ({ size: 1 }) },
        URL: { createObjectURL: () => 'blob:1', revokeObjectURL: () => {} },
        MusicController: { context: null },
        console
    };
    const mgr = {
        audio: new FakeAudio(lengthAt), enabled: true, preloadCache: new Map(), playing: false, _hasSrc: false,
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
