// encode-loop.mjs: the retry loop behind encode-audio.mjs, kept free of ffmpeg so tests can replay recorded measurements.
// encode(ceil, gain) encodes with that limiter ceiling (dBTP) and gain (dB) and returns the delivered { i, tp }.
// Why the caps: the AAC encode's true peak does not move steadily with the limiter. On the m04 trailer (2 Dec 2026) one encode
// read TP +0.6 and the next +1.4, so the old rule (lower the ceiling by the whole overshoot) dropped it from -1.5 to -6.1 dB in two
// steps; the limiter then squashed the mix and gain trims could not bring the loudness back (-14.2 LUFS after 8 tries).
// Now each ceiling step is at most MAX_CEIL_STEP and the ceiling never goes below CEIL_FLOOR. And when no attempt meets the
// inner 0.05 margin, the best attempt inside the real limits is used (m04's first encode, -14.1 LUFS / -2.2 dBTP, already was).
export const MAX_CEIL_STEP = 0.5, CEIL_FLOOR = -4.0, TRIES = 8;

export function nextParams({ ceil, gain, m, target, tpLimit, mode }) {
  const tpOk = m.tp < tpLimit - 0.05, iOk = mode === 'peak' || Math.abs(m.i - target) <= 0.05;
  if (!tpOk) ceil = Math.max(CEIL_FLOOR, ceil - Math.min(MAX_CEIL_STEP, m.tp - (tpLimit - 0.3)));
  if (mode !== 'peak' && !iOk) gain += target - m.i;
  return { ceil, gain, done: tpOk && iOk };
}

const passes = (m, { target, tpLimit, tol, mode }) => m.tp < tpLimit && (mode === 'peak' || Math.abs(m.i - target) <= tol);

// Returns { ok, m, ceil, gain, log, reencode }: reencode is true when the best attempt was not the last one encoded,
// so the caller must encode (ceil, gain) once more to leave that version in the output file.
export function encodeLoop({ encode, target, tp, tpLimit = -1.0, tol = 0.1, mode = '' }) {
  let ceil = Math.min(Number(tp), -1.5), gain = 0, best = null, last = null; const log = [];
  for (let k = 0; k < TRIES; k++) {
    const m = encode(ceil, gain); log.push({ ceil, gain, ...m }); last = { ceil, gain, m };
    if (passes(m, { target, tpLimit, tol, mode })) {
      const score = (mode === 'peak' ? 0 : Math.abs(m.i - target)) + Math.max(0, m.tp - (tpLimit - 0.3)) * 0.01;
      if (!best || score < best.score) best = { ceil, gain, m, score };
    }
    const n = nextParams({ ceil, gain, m, target, tpLimit, mode });
    if (n.done) return { ok: true, m, ceil, gain, log, reencode: false };
    ({ ceil, gain } = n);
  }
  if (best) return { ok: true, m: best.m, ceil: best.ceil, gain: best.gain, log, reencode: (best.ceil !== last.ceil || best.gain !== last.gain) };
  return { ok: false, m: last.m, ceil: last.ceil, gain: last.gain, log, reencode: false };
}
