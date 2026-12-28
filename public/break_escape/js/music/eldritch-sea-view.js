/**
 * eldritch-sea-view.js — puts the night-sea credits scene (eldritch-sea.js) on screen for the
 * "eldritch" credits theme. bond-visualiser.js loads it with a dynamic import only when that theme
 * opens, so no other theme (and no test harness that copies the visualiser) needs it.
 *
 * It owns: a low-resolution canvas under the visualiser's bars, scaled up by a whole number
 * (blockFor whole device px per scene px, by the window's area; image-rendering pixelated); the resize; its own animation frame
 * loop, paused while the tab is hidden; raw band levels read straight from the music analyser
 * (analyseAudio in bond-visualiser.js normalises fast and flattens a quiet passage, so it is not
 * used); prefers-reduced-motion (a still sea redrawn about 4 times a second as the moods fade).
 * It draws about 30 times a second whatever the screen's refresh rate: the scene is a function of time.
 * The analyser buffer, levels and image are made once per size; the music's state (a fresh object each call) is read
 * 4 times a second. Under reduced motion a timer, not the animation frame, paces the loop.
 */
// The exports used here are listed in INTERFACE.md and held by test/js/eldritch-sea-view.test.mjs
import { blockFor, createSeaState, stepSea, levelsOf, bandLevels, createSeaRenderer } from './eldritch-sea.js';

export const FRAME_MS = 33;
export const REDUCED_FRAME_MS = 250;
export const STATE_MS = 250;
const EARLY_MS = 4;          // an animation frame this much before its time still counts (60 Hz: every second one)

/**
 * Scene size for a W x H window (CSS px) at devicePixelRatio dpr: whole scene px, each `block` device px. The canvas
 * is cssW x cssH CSS px, less than one block past the window's edge, which the overlay clips.
 */
export function sceneSize(W, H, dpr = 1, block = blockFor(W, H, dpr)) {
    const r = dpr > 0 ? dpr : 1;
    const b = Math.max(1, block | 0);
    const w = Math.max(16, Math.ceil(Math.round((W > 0 ? W : 0) * r) / b));
    const h = Math.max(16, Math.ceil(Math.round((H > 0 ? H : 0) * r) / b));
    return { w, h, block: b, cssW: (w * b) / r, cssH: (h * b) / r };
}

const volumeOf = (v) => (typeof v === 'number' ? v : 1);

/** The music can be heard and has an analyser behind it. A missing state reads as silence. */
export function musicLive(analyser, state) {
    if (!analyser || !state) return false;
    if (!state.playing || state.paused) return false;
    return volumeOf(state.musicVolume) > 0 && volumeOf(state.masterVolume) > 0;
}

/**
 * Raw band levels into out ({ bass, high, loud, live }) from the analyser's byte frequency data.
 * holder.freq is the reusable buffer: made again only when the analyser's bin count changes.
 * No analyser, a throwing analyser or a silent one gives zeros (the scene then keeps its own swell).
 */
export function readRawLevels(analyser, state, holder, out) {
    out.live = musicLive(analyser, state);
    if (!analyser) { out.bass = 0; out.high = 0; out.loud = 0; out.live = false; return out; }
    const n = analyser.frequencyBinCount | 0;
    if (n <= 0) { out.bass = 0; out.high = 0; out.loud = 0; out.live = false; return out; }
    if (!holder.freq || holder.freq.length !== n) holder.freq = new Uint8Array(n);
    try {
        analyser.getByteFrequencyData(holder.freq);
    } catch (e) {
        holder.freq.fill(0);
        out.live = false;
    }
    const rate = analyser.context?.sampleRate > 0 ? analyser.context.sampleRate : 48000;
    const fft = analyser.fftSize > 0 ? analyser.fftSize : n * 2;
    bandLevels(holder.freq, rate / fft, out);
    return out;
}

/**
 * A sea view on `host` (the #bond-vis-overlay element).
 * opts.analyser() and opts.state() give the music analyser and MusicController.getState();
 * opts.win is the window; opts.creatures() false keeps the water empty (no heads, no big shape).
 * Returns { start, stop, frame(tMs), running, canvas }. stop() takes the canvas, both listeners
 * and the animation frame away; start() puts them back.
 */
export function createSeaView({ host, analyser = () => null, state = () => null, win = globalThis.window, creatures = () => true } = {}) {
    const doc = win?.document;
    const canvas = doc.createElement('canvas');
    canvas.className = 'bv-sea';
    canvas.setAttribute('aria-hidden', 'true'); // in the page only while running (start/stop)
    const ctx = canvas.getContext('2d');
    const sea = createSeaState();
    const holder = { freq: null };
    const raw = { bass: 0, high: 0, loud: 0, live: false };
    const lv = {};
    let renderer = null, image = null, size = null;
    let raf = 0, timer = 0, running = false, last = -1, dirty = true;
    let music = null, musicAt = -Infinity, fittedDpr = 0;
    const reducedQuery = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!reducedQuery?.matches;

    function fit() {
        dirty = false;
        fittedDpr = win.devicePixelRatio || 1;
        const next = sceneSize(win.innerWidth, win.innerHeight, fittedDpr);
        if (size && next.w === size.w && next.h === size.h && next.cssW === size.cssW && next.cssH === size.cssH && image) return;
        size = next;
        canvas.width = size.w;
        canvas.height = size.h;
        canvas.style.width = `${size.cssW}px`;
        canvas.style.height = `${size.cssH}px`;
        image = ctx?.createImageData ? ctx.createImageData(size.w, size.h) : null;
        const pixels = image?.data ? new Uint32Array(image.data.buffer, image.data.byteOffset, size.w * size.h) : null;
        renderer = createSeaRenderer(size.w, size.h, pixels); // draws straight into the image
        last = -1;          // a new canvas is blank: draw it now
    }

    /** One step and draw at tMs (performance.now() time). Exposed for tests. */
    function frame(tMs) {
        if (dirty || (win.devicePixelRatio || 1) !== fittedDpr) fit();
        const still = reduced();
        if (last >= 0 && tMs - last < (still ? REDUCED_FRAME_MS : FRAME_MS) - EARLY_MS) return;
        const dt = last < 0 ? 16 : tMs - last;
        last = tMs;
        if (tMs - musicAt >= STATE_MS) { music = state(); musicAt = tMs; }
        readRawLevels(analyser(), music, holder, raw);
        stepSea(sea, raw, dt, { reduced: still });
        levelsOf(sea, lv);
        lv.still = still;
        lv.creatures = creatures() !== false;
        renderer.render(sea.t, lv);
        if (image) ctx.putImageData(image, 0, 0);
    }

    function loop(tMs) {
        raf = 0;
        if (!running) return;
        frame(tMs);
        if (!reduced()) { raf = win.requestAnimationFrame(loop); return; }
        timer = win.setTimeout(() => { timer = 0; schedule(); }, REDUCED_FRAME_MS);
    }
    function schedule() {
        if (running && !raf && !timer && doc.visibilityState !== 'hidden') raf = win.requestAnimationFrame(loop);
    }
    function unschedule() {
        if (raf) win.cancelAnimationFrame(raf);
        if (timer) win.clearTimeout(timer);
        raf = 0;
        timer = 0;
    }
    const onResize = () => {
        dirty = true;
        if (timer) { unschedule(); schedule(); } // the still sea redraws at once
    };
    const onVisibility = () => {
        if (doc.visibilityState === 'hidden') {
            unschedule();
        } else {
            last = -1; // the time away is not one long step
            schedule();
        }
    };

    function start() {
        if (running) return;
        running = true;
        host.insertBefore(canvas, host.firstChild);
        last = -1;
        dirty = true;
        musicAt = -Infinity;
        win.addEventListener('resize', onResize);
        doc.addEventListener('visibilitychange', onVisibility);
        schedule();
    }
    function stop() {
        running = false;
        unschedule();
        canvas.remove();
        win.removeEventListener('resize', onResize);
        doc.removeEventListener('visibilitychange', onVisibility);
    }

    return {
        start, stop, frame, canvas, sea,
        get running() { return running; },
        get scheduled() { return raf !== 0 || timer !== 0; },
    };
}
