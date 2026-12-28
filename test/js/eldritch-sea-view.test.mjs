// The DOM glue for the eldritch credits sea (music/eldritch-sea-view.js): scene size, raw band
// levels with a missing, throwing or silent analyser, the animation frame loop (hidden page, resize,
// reduced motion) and what stop() leaves behind (nothing).
// Run with: node test/js/eldritch-sea-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const music = join(here, '../../public/break_escape/js/music');
const { sceneSize, musicLive, readRawLevels, createSeaView, FRAME_MS, REDUCED_FRAME_MS } =
    await import(pathToFileURL(join(music, 'eldritch-sea-view.js')).href);
const SEA = await import(pathToFileURL(join(music, 'eldritch-sea.js')).href);

// What the view takes from the scene module (INTERFACE.md): the scene may change, these may not go
const USED = {
    blockFor: 'function', createSeaState: 'function', stepSea: 'function', levelsOf: 'function',
    bandLevels: 'function', createSeaRenderer: 'function',
};

test('the scene module still has every export the view uses, and the view imports no other', () => {
    for (const [name, type] of Object.entries(USED)) assert.equal(typeof SEA[name], type, `eldritch-sea.js lost ${name}`);
    const src = readFileSync(join(music, 'eldritch-sea-view.js'), 'utf8');
    const names = src.match(/import\s*\{([^}]*)\}\s*from\s*'\.\/eldritch-sea\.js'/)[1].split(',').map(n => n.trim()).filter(Boolean);
    assert.deepEqual(names.sort(), Object.keys(USED).sort());
    assert.equal(typeof SEA.createSeaRenderer(16, 16).render, 'function');
});

const PLAYING = { playing: true, paused: false, musicVolume: 0.5, masterVolume: 1 };
const analyserOf = (fill, extra = {}) => ({
    frequencyBinCount: 1024, fftSize: 2048, context: { sampleRate: 48000 },
    getByteFrequencyData: (a) => a.fill(fill), ...extra,
});
const throwing = () => analyserOf(0, { getByteFrequencyData: () => { throw new Error('gone'); } });

/** A window with a hand-driven animation frame queue and counted listeners and draws. */
function fakeWin({ Image } = {}) {
    const dom = new JSDOM('<!doctype html><body><div id="host"><span></span></div></body>');
    const { document } = dom.window;
    const w = { document, innerWidth: 844, innerHeight: 390, Image, reducedMotion: false, visibility: 'visible' };
    Object.defineProperty(document, 'visibilityState', { get: () => w.visibility });
    const frames = new Map();
    let nextId = 1;
    w.requestAnimationFrame = (f) => { frames.set(nextId, f); return nextId++; };
    w.cancelAnimationFrame = (id) => { frames.delete(id); };
    const timers = new Map();
    let now = 0;
    w.setTimeout = (f, ms) => { timers.set(nextId, { f, at: now + ms }); return nextId++; };
    w.clearTimeout = (id) => { timers.delete(id); };
    w.pending = () => frames.size;
    w.waiting = () => timers.size;
    w.frameCalls = 0;
    w.step = (t) => {
        now = t;
        for (const [id, x] of [...timers]) if (x.at <= t) { timers.delete(id); x.f(); }
        const f = [...frames.values()];
        frames.clear();
        f.forEach(cb => { w.frameCalls++; cb(t); });
    };
    w.matchMedia = () => ({ get matches() { return w.reducedMotion; } });
    const listeners = new Set();
    const counted = (target, name) => {
        const add = target.addEventListener?.bind(target), remove = target.removeEventListener?.bind(target);
        target.addEventListener = (type, fn) => { listeners.add(`${name}:${type}`); add?.(type, fn); };
        target.removeEventListener = (type, fn) => { listeners.delete(`${name}:${type}`); remove?.(type, fn); };
    };
    counted(w, 'win');
    counted(document, 'doc');
    w.listeners = listeners;
    w.puts = 0;
    w.draws = [];
    dom.window.HTMLCanvasElement.prototype.getContext = () => ({
        createImageData: (cw, ch) => ({ width: cw, height: ch, data: new Uint8ClampedArray(cw * ch * 4) }),
        putImageData: (img) => { w.puts++; w.last = img; },
        drawImage: (...a) => { w.draws.push(a); },
        getImageData: (x, y, cw, ch) => ({ data: new Uint8ClampedArray(cw * ch * 4).fill(200) }),
    });
    w.host = document.getElementById('host');
    w.fire = (target, type) => (target === 'doc' ? document : dom.window).dispatchEvent(new dom.window.Event(type));
    return w;
}
// The view listens on `win`; the fake's window events go through these
function viewOf(w, opts = {}) {
    const handlers = {};
    const add = w.addEventListener, remove = w.removeEventListener;
    w.addEventListener = (type, fn) => { handlers[type] = fn; add(type, fn); };
    w.removeEventListener = (type, fn) => { if (handlers[type] === fn) delete handlers[type]; remove(type, fn); };
    w.resize = (width, height) => { w.innerWidth = width; w.innerHeight = height; handlers.resize?.(); };
    return createSeaView({ host: w.host, win: w, analyser: () => analyserOf(120), state: () => PLAYING, ...opts });
}
const noNaN = (sea) => {
    for (const [k, v] of Object.entries(sea)) assert.ok(!Number.isNaN(v), `${k} is NaN`);
    for (const k of ['swell', 'glint', 'rain', 'cloud', 'mist', 'loud', 'live']) assert.ok(Number.isFinite(sea[k]), `${k} = ${sea[k]}`);
};
const run = (w, n, from = 0, dt = 16) => { for (let i = 0; i < n; i++) w.step(from + i * dt); };

test('sceneSize: whole scene px, covering the window, never tiny or NaN', () => {
    assert.deepEqual(sceneSize(844, 390), { w: 422, h: 195, block: 2, cssW: 844, cssH: 390 });
    assert.deepEqual(sceneSize(845, 391), { w: 423, h: 196, block: 2, cssW: 846, cssH: 392 });
    for (const bad of [[0, 0], [-5, NaN], [undefined, undefined]]) {
        const s = sceneSize(bad[0], bad[1]);
        assert.deepEqual([s.w, s.h], [16, 16]);
    }
});

test('sceneSize at any devicePixelRatio: every scene px is the same whole number of device px', () => {
    for (const dpr of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.625, 3]) {
        for (const [W, H] of [[844, 390], [1536, 864], [1920, 1080], [3840, 2160]]) {
            const s = sceneSize(W, H, dpr);
            assert.ok(Number.isInteger(s.block));
            assert.ok(Math.abs(s.cssW * dpr / s.w - s.block) < 1e-9 && Math.abs(s.cssH * dpr / s.h - s.block) < 1e-9);
            assert.ok(s.cssW >= W - 1 && s.cssH >= H - 1, `covers ${W}x${H} at ${dpr}`);
            assert.ok(s.block / dpr >= 1.99, `not finer than 2 CSS px at ${dpr}`);
            assert.ok(s.w * s.h <= SEA.MAX_SCENE_PX);
        }
    }
    assert.equal(sceneSize(1536, 864, 1.25).block, 3); // 1920x1080 device px: 3 each, not 2.5
    const w = fakeWin();
    w.devicePixelRatio = 1.25; w.innerWidth = 1536; w.innerHeight = 864;
    const view = viewOf(w);
    view.start();
    run(w, 1);
    assert.deepEqual([view.canvas.width, view.canvas.style.width], [640, '1536px']);
    w.devicePixelRatio = 1; // moved to another monitor, no resize event
    run(w, 1, 100);
    assert.deepEqual([view.canvas.width, view.canvas.style.width], [512, '1536px']);
    view.stop();
});

test('the music state is read a few times a second, not every frame', () => {
    const w = fakeWin();
    let reads = 0;
    const view = viewOf(w, { state: () => { reads++; return PLAYING; } });
    view.start();
    run(w, 250); // 4 s
    assert.ok(reads >= 12 && reads <= 17, `${reads} reads`);
    view.stop();
});

test('musicLive: only audible, playing music with an analyser', () => {
    const a = analyserOf(1);
    assert.equal(musicLive(a, PLAYING), true);
    assert.equal(musicLive(null, PLAYING), false);
    assert.equal(musicLive(a, null), false);
    assert.equal(musicLive(a, { ...PLAYING, playing: false }), false);
    assert.equal(musicLive(a, { ...PLAYING, paused: true }), false);
    assert.equal(musicLive(a, { ...PLAYING, musicVolume: 0 }), false);
    assert.equal(musicLive(a, { ...PLAYING, masterVolume: 0 }), false);
});

test('readRawLevels: missing, empty, throwing and silent analysers give zeros; the buffer is reused', () => {
    const holder = { freq: null }, out = {};
    for (const a of [null, undefined, analyserOf(0, { frequencyBinCount: 0 }), throwing(), analyserOf(0)]) {
        readRawLevels(a, PLAYING, holder, out);
        assert.deepEqual([out.bass, out.high, out.loud], [0, 0, 0]);
    }
    readRawLevels(analyserOf(255), PLAYING, holder, out);
    assert.ok(out.bass > 0.9 && out.loud > 0.9);
    const buf = holder.freq;
    readRawLevels(analyserOf(10), PLAYING, holder, out);
    assert.equal(holder.freq, buf);
    readRawLevels(analyserOf(10, { context: undefined, fftSize: undefined }), PLAYING, holder, out);
    assert.ok(Number.isFinite(out.loud));
});

for (const [name, analyser] of [['no', () => null], ['a throwing', throwing], ['a silent', () => analyserOf(0)]]) {
    test(`with ${name} analyser the sea still draws and moves, with no NaN`, () => {
        const w = fakeWin();
        const a = analyser();
        const view = viewOf(w, { analyser: () => a });
        view.start();
        run(w, 1);
        const first = w.last.data.slice();
        run(w, 300, 16);
        assert.equal(w.puts, 151); // every second 16 ms frame
        noNaN(view.sea);
        assert.ok(view.sea.swell > 0.1, 'the built-in swell');
        assert.ok(w.last.data.some((v, i) => v !== first[i]), 'the picture changed');
        view.stop();
    });
}

test('start and stop: the canvas, listeners and animation frame come and go, repeatedly', () => {
    const w = fakeWin();
    const view = viewOf(w);
    assert.equal(w.host.querySelector('canvas'), null, 'nothing in the page before start');
    for (let i = 0; i < 3; i++) {
        view.start();
        view.start();
        assert.equal(w.host.querySelectorAll('canvas.bv-sea').length, 1);
        assert.equal(w.host.firstChild, view.canvas, 'under the rest of the overlay');
        assert.equal(w.pending(), 1);
        assert.deepEqual([...w.listeners].filter(k => !k.startsWith('doc:mouse')).sort(), ['doc:visibilitychange', 'win:resize']); // mouse*: jsdom's own
        run(w, 3, i * 1000);
        assert.equal(w.pending(), 1, 'one loop only');
        view.stop();
        assert.equal(w.host.querySelector('canvas'), null);
        assert.equal(w.pending(), 0);
        assert.deepEqual([...w.listeners].filter(k => !k.startsWith('doc:mouse')), []);
        assert.equal(view.scheduled, false);
    }
});

test('a hidden page unschedules; shown again it carries on without one long step', () => {
    const w = fakeWin();
    const view = viewOf(w);
    view.start();
    run(w, 5);
    w.visibility = 'hidden';
    w.fire('doc', 'visibilitychange');
    assert.equal(w.pending(), 0);
    const t = view.sea.t, puts = w.puts;
    w.visibility = 'visible';
    w.fire('doc', 'visibilitychange');
    w.fire('doc', 'visibilitychange');
    assert.equal(w.pending(), 1);
    w.step(600000);
    assert.equal(view.sea.t - t, 16);
    assert.equal(w.puts, puts + 1);
    view.stop();
});

test('started while hidden: no frame until the page is shown', () => {
    const w = fakeWin();
    w.visibility = 'hidden';
    const view = viewOf(w);
    view.start();
    assert.equal(w.pending(), 0);
    w.visibility = 'visible';
    w.fire('doc', 'visibilitychange');
    assert.equal(w.pending(), 1);
    view.stop();
});

test('resize: the canvas is remade to whole scene px on the next frame', () => {
    const w = fakeWin();
    const view = viewOf(w);
    view.start();
    run(w, 2);
    assert.deepEqual([view.canvas.width, view.canvas.height, view.canvas.style.width], [422, 195, '844px']);
    w.resize(391, 745);
    run(w, 1, 100);
    assert.deepEqual([view.canvas.width, view.canvas.height, view.canvas.style.width, view.canvas.style.height], [196, 373, '392px', '746px']);
    assert.equal(w.last.width, 196);
    view.stop();
});

test('big screens get 3 px blocks, also after a resize that keeps the scene size', () => {
    const w = fakeWin();
    const view = viewOf(w);
    w.innerWidth = 1920; w.innerHeight = 1080;
    view.start();
    run(w, 1);
    assert.deepEqual([view.canvas.width, view.canvas.height, view.canvas.style.width], [640, 360, '1920px']);
    w.resize(1280, 720);
    run(w, 1, 100);
    assert.deepEqual([view.canvas.width, view.canvas.height, view.canvas.style.width], [640, 360, '1280px']);
    view.stop();
});

for (const hz of [30, 60, 90, 120, 144, 240]) {
    test(`at ${hz} Hz it draws about every ${FRAME_MS} ms and the scene keeps real time`, () => {
        const w = fakeWin();
        const view = viewOf(w);
        view.start();
        run(w, hz * 4, 0, 1000 / hz); // 4 s
        assert.ok(w.puts >= 4000 / 36 && w.puts <= 4000 / 29 + 1, `${w.puts} draws`);
        assert.ok(Math.abs(view.sea.t - 4000) < 60, `${view.sea.t}`);
        view.stop();
    });
}

test('reduced motion draws at most every REDUCED_FRAME_MS, without lightning; a resize redraws at once', () => {
    const w = fakeWin();
    w.reducedMotion = true;
    const view = viewOf(w, { analyser: () => analyserOf(255) });
    view.start();
    run(w, 1000); // 16 s of 16 ms frames
    assert.ok(w.puts <= 16000 / REDUCED_FRAME_MS + 1, `${w.puts} draws`);
    assert.ok(w.puts >= 16000 / (REDUCED_FRAME_MS + 32) - 1, `${w.puts} draws`);
    assert.ok(w.frameCalls <= w.puts + 1, `a timer paces it, not the animation frame: ${w.frameCalls} frames`);
    assert.equal(view.sea.strikes, 0);
    noNaN(view.sea);
    const puts = w.puts;
    w.resize(800, 400);
    w.step(15999 + 16);
    assert.equal(w.puts, puts + 1);
    w.visibility = 'hidden';
    w.fire('doc', 'visibilitychange');
    assert.deepEqual([w.pending(), w.waiting(), view.scheduled], [0, 0, false]);
    w.visibility = 'visible';
    w.fire('doc', 'visibilitychange');
    w.step(17000);
    assert.equal(w.waiting(), 1);
    view.stop();
    assert.deepEqual([w.pending(), w.waiting()], [0, 0]);
});

test('the near head is drawn in code: the view makes no image and fetches no atlas', () => {
    let images = 0;
    class Img { constructor() { images++; } }
    const w = fakeWin({ Image: Img });
    const view = viewOf(w);
    view.start();
    run(w, 3);
    assert.equal(images, 0);
    assert.equal(w.draws.length, 0);
    assert.doesNotMatch(readFileSync(join(music, 'eldritch-sea-view.js'), 'utf8'), /deep_one|new Image/);
    view.stop();
});
