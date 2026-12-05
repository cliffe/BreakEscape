// encode-audio retry loop (scripts/encode-loop.mjs): capped limiter steps and best-attempt fallback. Run: npm test (no ffmpeg).
import test from 'node:test'; import assert from 'node:assert/strict';
import { encodeLoop, nextParams, MAX_CEIL_STEP, CEIL_FLOOR } from '../scripts/encode-loop.mjs';

// The delivered readings of the m04 60 s trailer render on 2 Dec 2026, in order (log video_out/lth_loops_2026-12-02/logs/m04_16x9.log).
const M04 = [[-14.1, -2.2], [-14.0, 0.6], [-14.0, 1.4], [-14.9, -4.89], [-14.6, -5.0], [-14.4, -4.98], [-14.2, -4.7], [-14.2, -4.39]].map(([i, tp]) => ({ i, tp }));
const replay = (seq) => { let k = 0; const calls = []; return { calls, encode: (ceil, gain) => { calls.push({ ceil, gain }); return seq[Math.min(k++, seq.length - 1)]; } }; };
const opts = { target: -14, tp: '-1.5', tpLimit: -1.0, tol: 0.1 };

test('m04 replay: the old rule failed on these readings; the loop now keeps the first encode, which was inside the limits', () => {
  // old behaviour, for the record: ceiling -1.5 -> -3.4 -> -6.1 after the two spikes, ending at -14.2 LUFS = AUDIO CHECK FAILED
  const r = replay(M04); const res = encodeLoop({ encode: r.encode, ...opts });
  assert.equal(res.ok, true);
  assert.deepEqual(res.m, { i: -14.1, tp: -2.2 });
  assert.equal(res.ceil, -1.5); assert.equal(res.gain, 0);
  assert.equal(res.reencode, true, 'the best attempt was not the last one encoded, so the caller re-encodes it');
});

test('m04 replay: each limiter step is at most MAX_CEIL_STEP and the ceiling stays above CEIL_FLOOR', () => {
  const r = replay(M04); encodeLoop({ encode: r.encode, ...opts });
  for (let k = 1; k < r.calls.length; k++) {
    const step = r.calls[k - 1].ceil - r.calls[k].ceil;
    assert.ok(step <= MAX_CEIL_STEP + 1e-9, `step ${k}: ${step.toFixed(2)} dB`);
    assert.ok(r.calls[k].ceil >= CEIL_FLOOR, `ceiling ${r.calls[k].ceil}`);
  }
  assert.equal(r.calls[2].ceil, -2.0, 'after the +0.6 spike the ceiling moves -1.5 -> -2.0, not -3.4');
});

test('nextParams: a large overshoot is capped; a small one is used as it is', () => {
  assert.equal(nextParams({ ceil: -1.5, gain: 0, m: { i: -14, tp: 1.4 }, target: -14, tpLimit: -1, mode: '' }).ceil, -2.0);
  assert.ok(Math.abs(nextParams({ ceil: -1.5, gain: 0, m: { i: -14, tp: -1.0 }, target: -14, tpLimit: -1, mode: '' }).ceil - -1.8) < 1e-9);
  assert.equal(nextParams({ ceil: -3.8, gain: 0, m: { i: -14, tp: 2 }, target: -14, tpLimit: -1, mode: '' }).ceil, CEIL_FLOOR);
});

test('a clean first encode returns at once (unchanged behaviour)', () => {
  const r = replay([{ i: -14.02, tp: -1.9 }]); const res = encodeLoop({ encode: r.encode, ...opts });
  assert.equal(res.ok, true); assert.equal(r.calls.length, 1); assert.equal(res.reencode, false);
});

test('peak mode ignores loudness', () => {
  const r = replay([{ i: -30, tp: -2 }]); const res = encodeLoop({ encode: r.encode, ...opts, mode: 'peak' });
  assert.equal(res.ok, true); assert.equal(r.calls.length, 1);
});

test('nothing inside the limits still fails', () => {
  const r = replay([{ i: -14.5, tp: -3 }]); const res = encodeLoop({ encode: r.encode, ...opts });
  assert.equal(res.ok, false); assert.equal(r.calls.length, 8);
});
