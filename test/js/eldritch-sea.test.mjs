// The Eldritch Hacker credits sea (music/eldritch-sea.js): eased levels, silence, no NaN, lightning rate, reduced
// motion, and a renderer that draws finite frames without growing. Run: node test/js/eldritch-sea.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../public/break_escape/js/music/eldritch-sea.js';

const DT = 1000 / 60;
const run = (seconds, rawAt, opts) => {
    const s = M.createSeaState(), raw = {}, lv = {};
    const out = [];
    for (let i = 0; i < seconds * 60; i++) { rawAt(i * DT / 1000, raw); M.stepSea(s, raw, DT, opts); out.push({ ...M.levelsOf(s, lv), t: s.t }); }
    return { s, out };
};
const loud = (t, r) => { r.live = true; r.bass = 0.7 * (0.5 + 0.5 * Math.exp(-((t * 2) % 1) * 6)); r.high = 0.25; r.loud = 0.55 + 0.3 * (Math.sin(t * 0.9) > 0.6 ? 1 : 0); };
const silent = (t, r) => { r.live = false; r.bass = 0; r.high = 0; r.loud = 0; };

test('ease is frame-rate independent and ignores bad dt', () => {
    let a = 0; for (let i = 0; i < 60; i++) a = M.ease(a, 1, DT, 1000);
    let b = 0; for (let i = 0; i < 30; i++) b = M.ease(b, 1, 2 * DT, 1000);
    assert.ok(Math.abs(a - b) < 1e-9);
    assert.equal(M.ease(0.3, 1, NaN, 1000), 0.3);
    assert.equal(M.ease(0.3, 1, -5, 1000), 0.3);
});

test('the swell eases over 1 to 3 s: a sudden bass step is not reached in 0.3 s, is mostly reached by 3 s', () => {
    const s = M.createSeaState(), raw = { live: true, bass: 0.05, high: 0.05, loud: 0.1 };
    for (let i = 0; i < 600; i++) M.stepSea(s, raw, DT);
    const before = s.swell; raw.bass = 0.9; raw.loud = 0.6;
    for (let i = 0; i < 18; i++) M.stepSea(s, raw, DT);
    const at03 = s.swell;
    for (let i = 18; i < 180; i++) M.stepSea(s, raw, DT);
    const target = 0.1 + 1.1 * 1;   // full bass against its ceiling
    assert.ok((at03 - before) / (target - before) < 0.3, 'not a twitch');
    assert.ok((s.swell - before) / (target - before) > 0.75, 'reached within ~3 s');
});

test('silence, muted or no analyser: a gentle built-in swell that never stops, little rain, no lightning', () => {
    const { out } = run(60, silent);
    const sw = out.map((o) => o.swell);
    assert.ok(Math.max(...sw) - Math.min(...sw) > 0.05, 'never still');
    assert.ok(out.every((o) => o.rain < 0.15), 'drizzle at most');
    assert.ok(out.every((o) => o.strikeMs < 0));
});

test('no NaN from missing, NaN or junk input, and the renderer draws opaque finite pixels', () => {
    const s = M.createSeaState();
    for (const raw of [undefined, null, {}, { bass: NaN, high: Infinity, loud: -3, live: true }, { bass: '1', live: 1 }]) M.stepSea(s, raw, DT);
    M.stepSea(s, {}, NaN); M.stepSea(s, {}, undefined);
    const lv = M.levelsOf(s, {});
    for (const k of ['swell', 'glint', 'rain', 'cloud', 'mist']) assert.ok(Number.isFinite(lv[k]), k);
    const R = M.createSeaRenderer(422, 195);
    const buf = R.render(12345, lv);
    assert.equal(buf.length, 422 * 195);
    assert.ok(buf.every((p) => (p >>> 24) === 0xff));
    const b2 = R.render(NaN, { swell: NaN, rain: undefined });
    assert.ok(b2 === buf, 'same buffer every frame');
});

test('quiet passages are clearly lighter in rain than loud ones', () => {
    const q = run(30, (t, r) => { r.live = true; r.bass = 0.1; r.high = 0.04; r.loud = 0.1; }).out.at(-1).rain;
    const l = run(30, loud).out.at(-1).rain;
    assert.ok(q < 0.12 && l > 0.6, `quiet ${q.toFixed(2)} loud ${l.toFixed(2)}`);
});

test('lightning: at most one strike in any 20 s, none in the first seconds of music', () => {
    const spiky = (t, r) => { r.live = true; r.bass = 0.8; r.high = 0.3; r.loud = (t % 3) < 0.4 ? 1 : 0.15; };
    const { s, out } = run(180, spiky);
    const starts = []; let last = 0;
    for (const o of out) if (o.strikeN !== last) { starts.push(o.t); last = o.strikeN; }
    assert.ok(s.strikes >= 1, 'it does strike on strong swells');
    assert.ok(starts[0] >= M.LIVE_SETTLE_MS);
    for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= M.LIGHTNING_GAP_MS - 1e-6);
});

test('reduced motion: no lightning, no shape, no rain, moods fade slowly, frames still', () => {
    const { out } = run(120, loud, { reduced: true });
    assert.ok(out.every((o) => o.strikeMs < 0 && o.shapeMs < 0 && o.rain === 0));
    for (let i = 1; i < out.length; i++) assert.ok(Math.abs(out[i].cloud - out[i - 1].cloud) < 0.002, 'slow fade');
    const R = M.createSeaRenderer(320, 180);
    const lv = { ...out.at(-1), still: true };
    const a = Uint32Array.from(R.render(1000, lv)), b = R.render(9000, lv);
    assert.deepEqual(a, Uint32Array.from(b), 'nothing moves');
});

test('headsAt fills reusable slots, never more than it has, and heads rise and sink smoothly', () => {
    const slots = Array.from({ length: 8 }, () => ({}));
    for (let t = 0; t < 400; t += 0.5) assert.ok(M.headsAt(t * 1000, slots) <= 8);
    assert.equal(M.headRise(0), 0); assert.equal(M.headRise(M.HEAD_RISE + 10), 1);
    assert.ok(M.headRise(M.HEAD_RISE / 2) > 0.3 && M.headRise(M.HEAD_RISE / 2) < 0.7);
});

test('blockFor goes by area: 1440p and 4K draw no more scene px than 1080p; phones keep 2 px', () => {
    assert.equal(M.blockFor(1920, 1080), 3); assert.equal(M.blockFor(1280, 720), 2); assert.equal(M.blockFor(844, 390), 2);
    assert.equal(M.blockFor(2560, 1440), 4); assert.equal(M.blockFor(3840, 2160), 6);
    for (const [w, h] of [[1366, 768], [1920, 1200], [3440, 1440], [5120, 2880]]) {
        const b = M.blockFor(w, h);
        assert.ok(Math.ceil(w / b) * Math.ceil(h / b) <= M.MAX_SCENE_PX, `${w}x${h}`);
    }
    assert.equal(M.blockFor(NaN, undefined), 2);
});

test('a target buffer is drawn into; a wrong-sized one is ignored', () => {
    const lv = { swell: 0.5, rain: 0.2, cloud: 0.4, mist: 0.5, strikeMs: -1, shapeMs: -1 };
    const target = new Uint32Array(64 * 48);
    const R = M.createSeaRenderer(64, 48, target);
    assert.equal(R.render(1000, lv), target);
    assert.ok(target.every((p) => (p >>> 24) === 0xff));
    assert.notEqual(M.createSeaRenderer(32, 48, target).buf, target);
});

test('the kept sky: a renderer that has drawn other frames draws the same picture as a new one', () => {
    const base = { swell: 0.9, glint: 0.5, rain: 0.6, cloud: 0.6, mist: 0.5, storm: 0.5, strikeMs: -1, shapeMs: -1, strikeN: 1 };
    const R = M.createSeaRenderer(320, 180);
    for (const [t, over] of [[1000, {}], [1033, {}], [1066, { strikeMs: 70 }], [1099, {}], [5000, { cloud: 0.2 }], [5033, { cloud: 0.2 }], [20000, {}]]) {
        const lv = { ...base, ...over };
        assert.deepEqual(Uint32Array.from(R.render(t, lv)), Uint32Array.from(M.createSeaRenderer(320, 180).render(t, lv)), `t ${t}`);
    }
});

test('the storm level rises and falls over seconds, and faster up than down', () => {
    const at = (level) => ({ live: true, bass: level, high: 0.1, loud: level });
    const s = M.createSeaState();
    const play = (seconds, level) => {
        let biggest = 0;
        for (let i = 0; i < seconds * 60; i++) { const was = s.storm; M.stepSea(s, at(level), DT); biggest = Math.max(biggest, Math.abs(s.storm - was)); }
        assert.ok(biggest < 0.01, `no jump in one frame (${biggest})`);
        return s.storm;
    };
    play(20, 0.6);                                  // the track teaches the ceilings
    assert.ok(play(40, 0.1) < 0.02, 'a quiet passage is calm');
    assert.ok(play(0.5, 0.6) < 0.25, 'not a beat: half a second of loud barely stirs it');
    assert.ok(play(12, 0.6) > 0.9, 'builds in a long loud passage');
    const falling = play(2, 0.1);
    assert.ok(falling > 0.55, `still running 2 s after the music drops (${falling.toFixed(2)})`);
    assert.ok(play(40, 0.1) < 0.02, 'and settles');
});

test('silent or muted music keeps the storm calm', () => {
    assert.ok(run(60, silent).out.every((o) => o.storm === 0));
    // analyser there, nothing sounding
    assert.ok(run(60, (t, r) => { r.live = true; r.bass = 0; r.high = 0; r.loud = 0; }).out.every((o) => o.storm === 0));
    // muted in the middle of a loud track
    const { out } = run(60, (t, r) => (t < 20 ? loud(t, r) : silent(t, r)));
    assert.ok(out[20 * 60 - 1].storm > 0.5);
    assert.ok(out.at(-1).storm < 0.02);
});

test('a head rises, holds still, then sinks and is gone', () => {
    const [start] = M.HEADS[0];
    const slots = Array.from({ length: 8 }, () => ({}));
    const kAt = (ms) => slots.slice(0, M.headsAt(start * 1000 + ms, slots)).find((o) => o.seed === 0)?.k ?? 0;   // the first head only
    const whole = M.HEAD_RISE + M.HEAD_HOLD + M.HEAD_SINK;
    assert.equal(kAt(-100), 0);
    let last = 0;
    for (let ms = 100; ms <= M.HEAD_RISE; ms += 100) { const k = kAt(ms); assert.ok(k >= last && k - last < 0.05, `rising at ${ms}`); last = k; }
    for (let ms = M.HEAD_RISE; ms < M.HEAD_RISE + M.HEAD_HOLD; ms += 500) assert.ok(kAt(ms) > 0.999, `held at ${ms}`);
    last = 1;
    for (let ms = M.HEAD_RISE + M.HEAD_HOLD; ms < whole; ms += 100) { const k = kAt(ms); assert.ok(k <= last && last - k < 0.05, `sinking at ${ms}`); last = k; }
    assert.equal(kAt(whole + 100), 0);
});

test('reduced motion with the head switched off draws none, whenever; switched on it draws one', () => {
    const R = M.createSeaRenderer(320, 180);
    const lv = { swell: 0.3, glint: 0.12, rain: 0, cloud: 0.4, mist: 0.55, head: 0, strikeMs: -1, shapeMs: -1, still: true };
    const off = Uint32Array.from(R.render(0, lv));
    // every half second across the whole list of appearances and one repeat: the moving scene has heads up here
    for (let t = 0; t < 200; t += 0.5) assert.deepEqual(Uint32Array.from(R.render(t * 1000, lv)), off, `t ${t}`);
    const on = R.render(0, { ...lv, head: 1 });
    assert.ok(on.some((p, i) => p !== off[i]), 'the mood can show one');
});

test('creatures: false leaves the water empty, moving and still', () => {
    const lv = { swell: 0.5, glint: 0.2, rain: 0, cloud: 0.3, mist: 0.5, head: 1, strikeMs: -1, shapeMs: -1 };
    const a = M.createSeaRenderer(320, 180), b = M.createSeaRenderer(320, 180);
    const shot = (R, t, over) => Uint32Array.from(R.render(t, { ...lv, ...over }));
    for (const still of [false, true]) {
        assert.notDeepEqual(shot(a, 14000, { still }), shot(b, 14000, { still, creatures: false }), 'a head is up here');
    }
    // no heads at 2 s, so nothing differs; the big shape is a creature too
    assert.deepEqual(shot(a, 2000, {}), shot(b, 2000, { creatures: false }));
    assert.notDeepEqual(shot(a, 2000, { shapeMs: 12000 }), shot(b, 2000, {}), 'the shape shows');
    assert.deepEqual(shot(a, 2000, { shapeMs: 12000, creatures: false }), shot(b, 2000, {}));
});

test('every swell train rolls in: a crest moves to smaller zw (toward the shore) as time goes on', () => {
    assert.equal(typeof M.wavePhase, 'function', 'the module exports its phase function');
    for (let n = 0; n < 3; n++) {
        for (const t of [0, 7.3, 41]) {
            // the crest (phase pi/2 mod 2 pi) nearest zw = 4, then the same crest 0.5 s later
            const crestZw = (m, tt) => { let lo = 1, hi = 30; const f = (z) => M.wavePhase(n, 0, z, tt) - (Math.PI / 2 + 2 * Math.PI * m); for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; } return (lo + hi) / 2; };
            const m = Math.round((M.wavePhase(n, 0, 4, t) - Math.PI / 2) / (2 * Math.PI));
            assert.ok(crestZw(m, t + 0.5) < crestZw(m, t) - 1e-3, `train ${n} at ${t} s rolls in`);
        }
    }
});

test('rendered: the swell\'s light and dark bands move down the screen (toward the viewer) over time', () => {
    const R = M.createSeaRenderer(640, 360), lv = { swell: 0.9, glint: 0, rain: 0, cloud: 0.3, mist: 0, storm: 0, strikeMs: -1, shapeMs: -1, creatures: false };
    const r0 = R.hy + 25, r1 = R.hy + 95;                     // the middle sea, above the breaker and wash
    const prof = (tMs) => {
        const b = R.render(tMs, lv), p = [];
        for (let y = r0; y < r1; y++) { let s = 0; for (let x = 200; x < 440; x++) { const c = b[y * 640 + x]; s += (c & 0xff) + ((c >> 8) & 0xff) + ((c >> 16) & 0xff); } p.push(s / 240); }
        return p;
    };
    const frames = []; for (let i = 0; i < 45; i++) frames.push(prof(20000 + i * 200));
    const mean = frames[0].map((_, k) => frames.reduce((a, f) => a + f[k], 0) / frames.length);
    const dev = frames.map((f) => f.map((v, k) => v - mean[k]));
    let down = 0, up = 0;
    for (let i = 0; i + 5 < dev.length; i++) {
        const a = dev[i], b = dev[i + 5];                     // 1 s apart: under half the shortest train's period
        let best = 0, bestE = Infinity;
        for (let s = -10; s <= 10; s++) { let e = 0, n = 0; for (let k = 10; k < a.length - 10; k++) { const d = b[k] - a[k - s]; e += d * d; n++; } e /= n; if (e < bestE) { bestE = e; best = s; } }
        if (best > 0) down++; else if (best < 0) up++;
    }
    assert.ok(down > 3 * up && down > 20, `bands moved down ${down} times, up ${up}`);
});
