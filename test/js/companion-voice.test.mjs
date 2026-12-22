// Play companion slice 3: guide lines never talk over the game. anyVoicePlaying covers the
// conversation, phone chat and phone call voices and barks.
// Run with: node test/js/companion-voice.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { anyVoicePlaying } from '../../public/break_escape/js/companion/context.js';

/** A TTSManager stand-in: isPlaying() returns its flag, as systems/tts-manager.js does. */
const tts = (playing, audio = { paused: false, ended: false }) => ({ playing, audio, isPlaying() { return this.playing; } });

/** The bark system's own test, copied from systems/npc-barks.js _voicePlaying. */
function barks(...managers) {
    return {
        ttsManagers: new Map(managers.map((m, i) => ['npc' + i, m])),
        _voicePlaying(mgr) { const a = mgr && mgr.audio; return !!(a && mgr.playing !== false && !a.paused && !a.ended); }
    };
}

test('anyVoicePlaying: silent game, no game at all', () => {
    assert.equal(anyVoicePlaying({}), false);
    assert.equal(anyVoicePlaying(null), false);
    assert.equal(anyVoicePlaying({ MinigameFramework: { currentMinigame: { ttsManager: tts(false) } }, barkSystem: barks(tts(false)) }), false);
});

test('anyVoicePlaying: each of the four voices counts', () => {
    const mg = (extra) => ({ MinigameFramework: { currentMinigame: extra } });
    assert.equal(anyVoicePlaying(mg({ ttsManager: tts(true) })), true, 'person chat');
    assert.equal(anyVoicePlaying(mg({ ui: { ttsManager: tts(true) } })), true, 'phone chat');
    assert.equal(anyVoicePlaying(mg({ _callVoice: { tts: tts(true) } })), true, 'phone call');
    assert.equal(anyVoicePlaying({ barkSystem: barks(tts(false), tts(true)) }), true, 'a bark');
});

test('anyVoicePlaying: an ended clip or a paused bark is not playing', () => {
    assert.equal(anyVoicePlaying({ MinigameFramework: { currentMinigame: { ttsManager: tts(true, { ended: true }) } } }), false);
    assert.equal(anyVoicePlaying({ barkSystem: barks(tts(true, { paused: true, ended: false })) }), false);
});

test('anyVoicePlaying never throws', () => {
    const boom = { isPlaying() { throw new Error('x'); } };
    assert.equal(anyVoicePlaying({ MinigameFramework: { currentMinigame: { ttsManager: boom, ui: { ttsManager: tts(true) } } } }), true, 'a broken manager is skipped');
    assert.equal(anyVoicePlaying({ get MinigameFramework() { throw new Error('getter'); } }), false);
    assert.equal(anyVoicePlaying({ barkSystem: { ttsManagers: {}, _voicePlaying: () => true } }), false, 'not a Map');
    assert.equal(anyVoicePlaying({ barkSystem: { ttsManagers: new Map([['a', {}]]), _voicePlaying() { throw new Error('y'); } } }), false);
});
