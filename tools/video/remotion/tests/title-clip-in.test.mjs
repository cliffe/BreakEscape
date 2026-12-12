// Title shots with clip.in: the picture enters the clip that far in (TitleCard), the sound seeks there (mix-audio --dry stderr), the lint checks it.
// Run: npm test   (from tools/video/remotion; no render, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const repo = path.resolve(root, '../../..');
const fixture = path.join(here, 'fixtures/title_clip_in.json');
const clipFile = path.join(repo, 'tools/video/assets/clips/spy_into_frame.mp4');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'title-clip-in-'));
const noTakes = path.join(tmp, 'takes'); fs.mkdirSync(noTakes); // empty: the title needs no take
let n = 0;
const base = () => JSON.parse(fs.readFileSync(fixture, 'utf8'));
const withIn = (v, extra = {}) => { const e = base(); const s = e.shots[0]; if (v === undefined) delete s.clip.in; else s.clip.in = v; Object.assign(s, extra); if (extra.duration) { e.music.length = extra.duration; } return e; };
function lint(edit) {
  const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(edit));
  const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', noTakes], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}
function dry(edit) { // output goes to the temp dir; --dry writes nothing
  const f = path.join(tmp, `d${n++}.json`); fs.writeFileSync(f, JSON.stringify(edit));
  const r = spawnSync('node', [path.join(root, 'scripts/mix-audio.mjs'), f, path.join(tmp, `o${n}.wav`), '--takes-dir', noTakes, '--dry'], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('fixtures exist and ffprobe runs (a missing fixture fails here, it is never skipped)', () => {
  assert.ok(fs.existsSync(fixture), `missing fixture ${fixture}`);
  assert.ok(fs.existsSync(clipFile), `missing title clip ${clipFile}`);
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', clipFile], { encoding: 'utf8' });
  assert.equal(r.status, 0, `ffprobe failed: ${r.error || r.stderr}`);
  assert.ok(r.stdout.trim(), 'the title clip has no audio stream, so mix-audio would skip it');
  const music = path.join(repo, 'public/break_escape/assets/music', base().music.track);
  assert.ok(fs.existsSync(music), `missing music ${music}`);
});

test('TitleCard reads shot.clip?.in, builds cf and puts the reveal on it; fadeIn stays on the shot frame', () => {
  const src = fs.readFileSync(path.join(root, 'src/components/TitleCard.tsx'), 'utf8');
  assert.match(src, /import \{[^}]*\buseVideoConfig\b[^}]*\} from 'remotion'/);
  assert.match(src, /Math\.round\(\(shot\.clip\?\.in \?\? 0\) \* fps\)/);
  assert.match(src, /const cf = frame \+ clipFrom/);
  assert.match(src, /<ClipBg file=\{clip\.file\} frame=\{cf\}/);
  assert.match(src, /const u = [^;]*\(cf - rs\) \/ rf/);
  assert.match(src, /const hide = [^;]*\(cf < rs \? 0\.05 : 0\)/);
  assert.match(src, /const step = Math\.floor\(cf \/ 2\)/);
  assert.match(src, /const glitching = cf < rs \+ rf/);
  assert.match(src, /glowIn = clip \? [^;]*\(cf - /);
  assert.match(src, /const fadeIn = clip \? 1 : Math\.min\(1, frame \//);
  assert.doesNotMatch(src, /\(frame - rs\)/);
  assert.doesNotMatch(src, /frame < rs/);
  assert.match(src, /\+ 0\.05 \* \(frames > 1 \? frame \//); // the still art's push-in stays on the shot frame
});

test('mix-audio --dry: the clip input seeks to clip.in, and to 0 without it', () => {
  const a = dry(withIn(1.6)); assert.equal(a.code, 0, a.err);
  const line = a.err.split('\n').find((l) => l.includes('spy_into_frame.mp4'));
  assert.ok(line, `no clip input line in stderr:\n${a.err}`);
  assert.match(line, /ss=1\.6$/);
  const b = dry(withIn(undefined)); assert.equal(b.code, 0, b.err);
  const line0 = b.err.split('\n').find((l) => l.includes('spy_into_frame.mp4'));
  assert.ok(line0, `no clip input line in stderr:\n${b.err}`);
  assert.match(line0, /ss=0$/);
  const music = a.err.split('\n').find((l) => l.startsWith('input 0:'));
  assert.match(music, /ss=0$/); // the music window starts at 0 in the fixture
});

test('mix-audio --dry writes no filter file and keeps stdout to the filter script', () => {
  const before = fs.readdirSync(tmp).length;
  const a = dry(withIn(1.6));
  assert.equal(fs.readdirSync(tmp).length, before + 1, 'only the edit file written by the helper'); // d<n>.json, no .filter.txt
  assert.match(a.out, /\[out\]\s*$/);
  assert.doesNotMatch(a.out, /^input \d+:/m);
});

test('lint: clip.in 1.6 passes; 1.61, negative and the last frame fail', () => {
  const ok = lint(withIn(1.6)); assert.equal(ok.code, 0, ok.out); assert.match(ok.out, /0 error/); assert.doesNotMatch(ok.out, /settles/);
  const frac = lint(withIn(1.61)); assert.equal(frac.code, 1); assert.match(frac.out, /not a whole frame/);
  const neg = lint(withIn(-1 / 30)); assert.equal(neg.code, 1); assert.match(neg.out, /must not be negative/);
  const end = lint(withIn(3.9)); assert.equal(end.code, 1); assert.match(end.out, /past the clip's last frame|at or past/);
  const pastEnd = lint(withIn(5)); assert.equal(pastEnd.code, 1); assert.match(pastEnd.out, /at or past/);
});

test('lint: a 2.0 s title entered at 1.6 s warns that the name settles with 0.2 s left', () => {
  const r = lint(withIn(1.6, { duration: 2.0 })); assert.equal(r.code, 0, r.out);
  assert.match(r.out, /title name settles 1\.80 s in, leaving 0\.20 s to read it/);
});

test('lint: frames default to 117 for the in check, as the renderer does', () => {
  const e = withIn(3.9); delete e.shots[0].clip.frames;
  const r = lint(e); assert.equal(r.code, 1); assert.match(r.out, /117 frames/);
});

test('no shipped edit sets title clip.in except the new cut-downs', () => {
  const dir = path.join(repo, 'tools/video/edits');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    if (/^lth_game_(30_v[4-9]|60_v[2-9])/.test(f)) continue;
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const s of j.shots || []) if (s && s.clip && s.clip.in != null) assert.fail(`${f}: shot ${s.id} sets clip.in`);
  }
});
