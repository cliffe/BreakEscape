#!/usr/bin/env node
// mix-audio.mjs <edit.json> <out.wav> [--takes-dir DIR] [--dry]
// Builds the teaser's audio with ffmpeg from the edit list:
//   music window (fade in/out, gain) with a smooth duck of edit.duck.db under dialogue shots,
//   plus each gameplay shot's take audio at the shot's gain_db with edit.audio.fade_ms fades at both cut points.
// music.then {track, start, at, xfade?, gain_db?}: a second music track takes over at edit time `at` (seconds). `start` is the position in the
// second track that plays at `at`; the two cross-fade over `xfade` s (default 0.25) centred on `at`. The first track carries music.gain_db, the second then.gain_db (default: music.gain_db).
// A gameplay shot's audio.source {file, in} plays that take (seeking to `in`) instead of the shot's own picture source: the voice runs across a picture cut.
// Shots whose take file does not exist yet (placeholders) contribute no take audio.
// Not part of the Remotion render: the render is silent; render.sh muxes this mix and runs loudnorm.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { takesDirFor } from './mission.mjs';
import { loadEdit } from './load-edit.mjs';
import { buildTimeline } from '../src/timeline.js';
const here = path.dirname(fileURLToPath(import.meta.url)); const repo = path.resolve(here, '../../../..');
const a = process.argv.slice(2); const [editFile, out] = a;
const ti = a.indexOf('--takes-dir');
const edit = loadEdit(editFile);
const takesDir = ti >= 0 ? a[ti + 1] : takesDirFor(repo, edit, editFile); // default video_out/<edit.mission>/takes
const tl = buildTimeline(edit);
const total = tl.totalFrames / tl.fps;
const m = edit.music; const noMusic = !!m.none; // music.none: silent bumper, the clip/take sound only
const musicFile = noMusic ? null : path.join(repo, 'public/break_escape/assets/music', m.track);
const fade = (edit.audio?.fade_ms ?? 8) / 1000;
const inputs = noMusic ? ['-f', 'lavfi', '-t', String(total + 0.05), '-i', 'anullsrc=r=48000:cl=stereo'] : ['-ss', String(m.start), '-t', String(total + 0.05), '-i', musicFile]; let n = 1;
const then = !noMusic && m.then ? m.then : null; // second music track (see header)
const xf = then ? (then.xfade ?? 0.25) : 0, thenAt = then ? then.at : 0;
if (then) {
  if (!(thenAt > xf / 2 && thenAt < total)) { console.error(`mix: music.then.at ${thenAt} must lie inside the edit (after ${xf / 2} s, before ${total.toFixed(3)} s)`); process.exit(1); }
  const thenFile = path.join(repo, 'public/break_escape/assets/music', then.track);
  const t0 = thenAt - xf / 2; // the second track enters here, `xf` s before it is at full level
  inputs.push('-ss', String(Math.max(0, then.start - xf / 2)), '-t', String(total - t0 + 0.05), '-i', thenFile); n = 2;
}
const parts = []; const mixIn = [];
// duck envelope: product of per-window dips with attack/release ramps
const duckK = Math.pow(10, (edit.duck?.db ?? -9) / 20), att = edit.duck?.attack ?? 0.12, rel = edit.duck?.release ?? 0.3;
// consecutive dialogue shots (e.g. a wide shot and its close-up) are one duck window, so the dips don't multiply at the cut
const duckWins = [];
// s.audio.pre (seconds): J-cut, the shot's audio (and its duck window) begins that long before its picture.
// s.audio.post (seconds): L-cut, the shot's audio (and its duck window) runs that long past its last frame. Overlapping duck windows merge (one dip, never two multiplied).
for (const s of tl.shots) { if (!(s.type === 'gameplay' && s.audio?.duck_music)) continue; const l = duckWins[duckWins.length - 1]; const w0 = s.startSec - (s.audio.pre ?? 0), w1 = s.endSec + (s.audio.post ?? 0); if (l && w0 <= l[1] + 1e-6) l[1] = Math.max(l[1], w1); else duckWins.push([w0, w1]); }
// voice-over: a voiced cue (edit.vo[].file) plays at its start and ducks the music AND every take's own audio by edit.duck.db for its length
const voCues = (edit.vo || []).filter((c) => c.file && c.end > c.start).map((c) => ({ ...c, path: path.isAbsolute(c.file) ? c.file : path.join(takesDir, c.file) })).filter((c) => { const ok = fs.existsSync(c.path); if (!ok) console.error(`mix: vo ${c.id}: file not found (${c.path}), caption only`); return ok; });
const dipOf = ([t0, t1]) => `(1-${(1 - duckK).toFixed(5)}*min(clip((t-${(t0 - att).toFixed(4)})/${att},0,1),clip((${(t1 + rel).toFixed(4)}-t)/${rel},0,1)))`;
// a cue's own duck {db, attack, release} (for example a line that ends just before a music hit): its own dip, never merged with the others
const customDip = (c) => { const k = Math.pow(10, (c.duck.db ?? edit.duck?.db ?? -9) / 20), a = c.duck.attack ?? att, r = c.duck.release ?? rel; return `(1-${(1 - k).toFixed(5)}*min(clip((t-${(c.start - a).toFixed(4)})/${a},0,1),clip((${(c.end + r).toFixed(4)}-t)/${r},0,1)))`; };
const customDips = voCues.filter((c) => c.duck).map(customDip);
const voWins = []; for (const c of [...voCues].filter((c) => !c.duck).sort((x, y) => x.start - y.start)) { const l = voWins[voWins.length - 1]; if (l && c.start <= l[1] + 1e-6) l[1] = Math.max(l[1], c.end); else voWins.push([c.start, c.end]); }
const voDuck = voWins.length || customDips.length ? [...voWins.map(dipOf), ...customDips].join('*') : null;
for (const w of voWins) duckWins.push(w);
duckWins.sort((x, y) => x[0] - y[0]); // overlapping windows multiply; merge them so the music dips once
for (let i = 1; i < duckWins.length;) { if (duckWins[i][0] <= duckWins[i - 1][1] + 1e-6) { duckWins[i - 1][1] = Math.max(duckWins[i - 1][1], duckWins[i][1]); duckWins.splice(i, 1); } else i++; }
const dips = duckWins.map(([t0, t1]) => {
  return `(1-${(1 - duckK).toFixed(5)}*min(clip((t-${(t0 - att).toFixed(4)})/${att},0,1),clip((${(t1 + rel).toFixed(4)}-t)/${rel},0,1)))`;
});
const duckExpr = dips.length || customDips.length ? [...dips, ...customDips].join('*') : '1';
const fo = m.fade_out ?? 0, fi = m.fade_in ?? 0;
const norm = (i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,`;
let mf;
if (then) {
  const t0 = thenAt - xf / 2, ms = Math.round(t0 * 1000);
  parts.push(`${norm(0)}atrim=0:${(t0 + xf).toFixed(4)},asetpts=PTS-STARTPTS,volume=${m.gain_db ?? 0}dB,afade=t=out:st=${t0.toFixed(4)}:d=${xf}[m1]`);
  parts.push(`${norm(1)}asetpts=PTS-STARTPTS,volume=${then.gain_db ?? m.gain_db ?? 0}dB,afade=t=in:d=${xf},adelay=${ms}|${ms}[m2]`);
  mf = `[m1][m2]amix=inputs=2:normalize=0:duration=longest,atrim=0:${total},asetpts=PTS-STARTPTS`;
} else mf = `${norm(0)}atrim=0:${total},asetpts=PTS-STARTPTS,volume=${m.gain_db ?? 0}dB`;
if (fi) mf += `,afade=t=in:d=${fi}`;
if (fo) mf += `,afade=t=out:st=${(total - fo).toFixed(3)}:d=${fo}`;
mf += `,volume='${duckExpr}':eval=frame[music]`;
parts.push(mf); mixIn.push('[music]');
const used = [];
for (const s of tl.shots) {
  // title/cta shots carry a Veo clip whose own sound is mixed (clip.audio.gain_db); the clip freezes on its last frame, so its audio is limited to the clip's length
  const isClipAudio = (s.type === 'title' || s.type === 'cta') && s.clip?.audio;
  const as = s.type === 'gameplay' ? s.audio?.source : null; // audio.source {file, in}: the sound comes from another take than the picture
  if (!isClipAudio && (s.type !== 'gameplay' || !(as?.file || (s.source?.file && s.source.type !== 'clip')))) continue; // clips (old-trailer placeholders) are silent
  const src0 = isClipAudio ? { file: s.clip.file, in: s.clip.in ?? 0 } : as?.file ? { file: as.file, in: as.in ?? 0 } : s.source;
  const f = isClipAudio ? path.join(repo, 'tools/video/assets/clips', src0.file) : path.join(takesDir, src0.file); if (!fs.existsSync(f)) continue;
  const has = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim();
  if (!has) { console.error(`mix: ${s.id}: take has no audio stream`); continue; }
  const gdb = isClipAudio ? s.clip.audio.gain_db : s.audio.gain_db;
  const pre = isClipAudio ? 0 : (s.audio?.pre ?? 0); // J-cut lead (seconds of audio before the picture)
  const post = isClipAudio ? 0 : (s.audio?.post ?? 0); // L-cut tail (seconds of audio after the picture)
  inputs.push('-ss', String(Math.max(0, src0.in - pre)), '-t', String(s.duration + pre + post), '-i', f);
  const d = s.duration + pre + post, ms = Math.round((s.startSec - pre) * 1000);
  parts.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${d},asetpts=PTS-STARTPTS,volume=${gdb}dB${(s.audio?.boosts || []).map((b) => `,volume=${b.gain_db}dB:enable='between(t,${b.from},${b.to})'`).join('')}${s.audio?.limit_db != null ? `,alimiter=limit=${(10 ** (s.audio.limit_db / 20)).toFixed(4)}:level=disabled` : ''},afade=t=in:d=${fade},afade=t=out:st=${(d - fade).toFixed(4)}:d=${fade},adelay=${ms}|${ms}${voDuck ? `,volume='${voDuck}':eval=frame` : ''}[t${n}]`);
  mixIn.push(`[t${n}]`); used.push(s.id); n++;
}
for (const c of voCues) {
  inputs.push('-i', c.path); const ms = Math.round(c.start * 1000);
  parts.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${c.gain_db ?? 0}dB${c.limit_db != null ? `,alimiter=limit=${(10 ** (c.limit_db / 20)).toFixed(4)}:level=disabled` : ''},adelay=${ms}|${ms}[t${n}]`);
  mixIn.push(`[t${n}]`); used.push(`vo:${c.id}`); n++;
}
parts.push(`${mixIn.join('')}amix=inputs=${mixIn.length}:normalize=0:duration=longest,atrim=0:${total},alimiter=limit=0.95[out]`);
const script = parts.join(';\n');
console.error(`mix: music + ${used.length} take audio shot(s)${used.length ? ' (' + used.join(', ') + ')' : ''}`);
if (a.includes('--dry')) {
  // --dry writes nothing (no filter file beside <out>): stderr lists each ffmpeg input with its seek (the -ss before it, else 0), stdout is the filter script
  let ss = 0, k = 0; for (let i = 0; i < inputs.length; i++) { if (inputs[i] === '-ss') ss = inputs[i + 1]; if (inputs[i] === '-i') { console.error(`input ${k++}: ${inputs[i + 1]} ss=${ss}`); ss = 0; } }
  console.log(script); process.exit(0);
}
const sf = out + '.filter.txt'; fs.writeFileSync(sf, script);
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex_script', sf, '-map', '[out]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);
