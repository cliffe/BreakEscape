/**
 * voice-duck.js: the music drops while a voiced line is audible.
 *
 * Holds a Set of active voices (tokens). While any of them is audible the music
 * controller's duckGain (musicGain → duckGain → masterGain) is ramped down; after
 * the last one ends it stays down for a short hold, then ramps back up. duckGain
 * sits on top of the player's music setting, which it never touches, so sliders,
 * saved volumes and getState() are unaffected. Nothing else writes duckGain.
 * Depth and timings: MUSIC_CONFIG.voiceDuck.
 *
 * A token is any object with an `audio` property ({ paused, ended }) and, optionally,
 * `distanceGain` (0..1, faint far-off lines do not duck). TTSManager uses itself.
 * A scenario turns ducking off with "music": { "voiceDuck": false }.
 *
 * Known limit: music playing in ANOTHER tab (the cross-tab leader) is not lowered.
 */

import MusicController from './music-controller.js';
import { MUSIC_CONFIG } from './music-config.js';

const DEFAULTS = { depthDb: -4, downMs: 200, upMs: 600, holdMs: 1800, minLineVolume: 0.5 };

class VoiceDuck {
    constructor() {
        this.voices = new Set();
        this.enabled = true;
        this._down = false;
        this._ramp = { from: 1, to: 1, start: 0, end: 0 };   // the last ramp scheduled, in context time
    }

    get config() { return { ...DEFAULTS, ...MUSIC_CONFIG?.voiceDuck }; }

    hold(token) {
        if (!token) return;
        this.voices.add(token);
        this.reconcile();
    }

    release(token) {
        if (!this.voices.delete(token)) return;
        this.reconcile();
    }

    setEnabled(enabled) {
        this.enabled = !!enabled;
        this.reconcile();
    }

    /** Drop voices whose audio has stopped without saying so (checked when the tab returns). */
    prune() {
        for (const token of this.voices) {
            const audio = token.audio;
            if (!audio || audio.paused || audio.ended) this.voices.delete(token);
        }
        this.reconcile();
    }

    /** Start a ramp down or up if what is audible has changed. */
    reconcile() {
        const down = this._shouldDuck();
        if (down === this._down) return;
        const gain = MusicController?.duckGain?.gain;
        const ctx = MusicController?.context;
        if (!gain || !ctx) return;

        const cfg = this.config;
        const now = ctx.currentTime;
        const level = this.levelAt(now);
        const to = down ? Math.pow(10, cfg.depthDb / 20) : 1;
        // Coming up waits out the hold; going down starts at once, from wherever the gain is
        const start = down ? now : now + cfg.holdMs / 1000;
        const end = start + (down ? cfg.downMs : cfg.upMs) / 1000;
        try {
            gain.cancelScheduledValues(now);
            gain.setValueAtTime(level, now);
            if (start > now) gain.setValueAtTime(level, start);
            gain.linearRampToValueAtTime(to, end);
        } catch (_) {
            return;   // a closed context: nothing to lower
        }
        this._ramp = { from: level, to, start, end };
        this._down = down;
    }

    /**
     * The gain the scheduled ramp has reached at a context time. Computed, because
     * AudioParam.value lags and Firefox has no cancelAndHoldAtTime.
     */
    levelAt(time) {
        const { from, to, start, end } = this._ramp;
        if (time >= end) return to;
        if (time <= start) return from;
        return from + (to - from) * (time - start) / (end - start);
    }

    _shouldDuck() {
        if (!this.enabled || !this.voices.size) return false;
        const state = MusicController?.getState?.() || {};
        if (state.voiceVolume === 0 || state.masterVolume === 0) return false;
        const min = this.config.minLineVolume;
        return [...this.voices].some(token => (token.distanceGain ?? 1) >= min);
    }
}

const voiceDuck = new VoiceDuck();

/** The scenario's switch: only "music": { "voiceDuck": false } turns ducking off. */
export function setScenarioVoiceDuck(scenario) {
    voiceDuck.setEnabled(scenario?.music?.voiceDuck !== false);
}

if (typeof window !== 'undefined') {
    // The Voice or Master slider moved while a line plays
    window.addEventListener?.('musiccontroller:statechange', () => voiceDuck.reconcile());
    window.addEventListener?.('pageshow', () => voiceDuck.prune());
}
if (typeof document !== 'undefined') {
    document.addEventListener?.('visibilitychange', () => {
        if (document.visibilityState === 'visible') voiceDuck.prune();
    });
}

export default voiceDuck;
