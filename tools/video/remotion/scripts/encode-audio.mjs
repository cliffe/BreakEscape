#!/usr/bin/env node
// encode-audio.mjs <video.mp4> <norm.wav> <out.mp4> [I=-14] [TP=-1.5] [peak] : mux the video stream (copied) with the normalised wav as AAC 192k, then measure the DELIVERED file.
// Why: loudnorm's true-peak target applies to the wav, and the lossy AAC encode adds inter-sample peaks (about +0.5 dB), so a wav at -1.5 dBTP can land near -0.9 dBTP as AAC.
// So the wav goes through a limiter set below the target, and the loop below lowers the limiter ceiling (and trims gain to hold the loudness) until the delivered file
// measures TP < -1.0 dBTP and integrated I = target +-0.1. Exits 1 with a clear message if it cannot. With `peak` (silent bumpers) only the peak is checked.
import { spawnSync } from 'node:child_process'; import { encodeLoop } from './encode-loop.mjs';
const [vid, wav, out, I = '-14', TP = '-1.5', mode = ''] = process.argv.slice(2);
const target = Number(I), TP_LIMIT = -1.0, TOL = 0.1;
const run = (args) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' });
const measure = (f) => { // integrated loudness from ebur128, true peak (2 decimals, 4x oversampled) from loudnorm
  const e = run(['-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr; const t = e.slice(e.lastIndexOf('Summary'));
  const l = run(['-i', f, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']).stderr; const j = JSON.parse(/\{[\s\S]*?\}/.exec(l)[0]);
  const num = (x) => { const n = Number(String(x).replace(/^-inf$/i, '-Infinity')); return Number.isNaN(n) ? -Infinity : n; }; // silence reads -inf
  const get = (re) => num((re.exec(t) || [])[1] ?? '-inf');
  return { i: get(/I:\s+(-?(?:[\d.]+|inf)) LUFS/), tp: Math.max(num(j.input_tp), get(/Peak:\s+(-?(?:[\d.]+|inf)) dBFS/)) };
};
let k = 0;
const encode = (ceil, gain) => {
  const lim = Math.pow(10, ceil / 20).toFixed(5);
  const af = `volume=${gain.toFixed(3)}dB,alimiter=limit=${lim}:level=disabled:attack=5:release=50`;
  const r = run(['-v', 'error', '-y', '-i', vid, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out]);
  if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
  const m = measure(out); console.log(`  encode ${k++}: limiter ${ceil.toFixed(2)} dB, gain ${gain.toFixed(2)} dB -> delivered ${m.i} LUFS, TP ${m.tp} dBTP`);
  return m;
};
// retry rules (capped limiter steps, best attempt inside the limits kept) live in encode-loop.mjs
const res = encodeLoop({ encode, target, tp: TP, tpLimit: TP_LIMIT, tol: TOL, mode });
if (!res.ok) { console.error(`AUDIO CHECK FAILED on ${out}: ${res.m.i} LUFS (need ${target} +-${TOL}), TP ${res.m.tp} dBTP (need < ${TP_LIMIT})`); process.exit(1); }
if (res.reencode) { console.log('  re-encoding the best attempt'); const m = encode(res.ceil, res.gain); if (Math.abs(m.i - res.m.i) > 0.05 || m.tp >= TP_LIMIT) { console.error(`AUDIO CHECK FAILED on ${out}: best attempt did not repeat (${m.i} LUFS, TP ${m.tp} dBTP)`); process.exit(1); } }
console.log(`audio ok: ${res.m.i} LUFS, TP ${res.m.tp} dBTP on the delivered file`);
