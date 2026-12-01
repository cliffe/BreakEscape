#!/usr/bin/env node
// encode-audio.mjs <video.mp4> <norm.wav> <out.mp4> [I=-14] [TP=-1.5] [peak] : mux the video stream (copied) with the normalised wav as AAC 192k, then measure the DELIVERED file.
// Why: loudnorm's true-peak target applies to the wav, and the lossy AAC encode adds inter-sample peaks (about +0.5 dB), so a wav at -1.5 dBTP can land near -0.9 dBTP as AAC.
// So the wav goes through a limiter set below the target, and the loop below lowers the limiter ceiling (and trims gain to hold the loudness) until the delivered file
// measures TP < -1.0 dBTP and integrated I = target +-0.1. Exits 1 with a clear message if it cannot. With `peak` (silent bumpers) only the peak is checked.
import { spawnSync } from 'node:child_process';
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
let ceil = Math.min(Number(TP), -1.5), gain = 0, m = null;
for (let k = 0; k < 8; k++) {
  const lim = Math.pow(10, ceil / 20).toFixed(5);
  const af = `volume=${gain.toFixed(3)}dB,alimiter=limit=${lim}:level=disabled:attack=5:release=50`;
  const r = run(['-v', 'error', '-y', '-i', vid, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out]);
  if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
  m = measure(out); console.log(`  encode ${k}: limiter ${ceil.toFixed(2)} dB, gain ${gain.toFixed(2)} dB -> delivered ${m.i} LUFS, TP ${m.tp} dBTP`);
  const tpOk = m.tp < TP_LIMIT - 0.05, iOk = mode === 'peak' || Math.abs(m.i - target) <= 0.05; // 0.05 margin inside the 0.1 / 1.0 limits
  if (tpOk && iOk) { console.log(`audio ok: ${m.i} LUFS, TP ${m.tp} dBTP on the delivered file`); process.exit(0); }
  if (!tpOk) ceil -= (m.tp - (TP_LIMIT - 0.3));
  if (mode !== 'peak' && !iOk) gain += target - m.i;
}
const iBad = mode !== 'peak' && Math.abs(m.i - target) > TOL, tpBad = m.tp >= TP_LIMIT;
if (iBad || tpBad) { console.error(`AUDIO CHECK FAILED on ${out}: ${m.i} LUFS (need ${target} +-${TOL}), TP ${m.tp} dBTP (need < ${TP_LIMIT})`); process.exit(1); }
console.log(`audio ok (after retries): ${m.i} LUFS, TP ${m.tp} dBTP`);
