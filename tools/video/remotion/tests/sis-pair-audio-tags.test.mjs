// sis pair trailer pieces: music.then (second music track), audio.source (sound from another take) in mix-audio, and cc_tags (ccTags.js, lint, wiring).
// Run: npm test   (from tools/video/remotion; no render, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ccTagProblems, tagVisible, tagLines, tagFont, tagAnchor, resolveAccent } from '../src/ccTags.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..'); const repo = path.resolve(root, '../../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sis-pair-'));
const takes = path.join(tmp, 'takes'); fs.mkdirSync(takes);
const tone = (name, hz) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=8`, '-f', 'lavfi', '-i', 'color=c=black:s=64x36:d=8:r=30', '-shortest', '-c:v', 'mpeg4', '-c:a', 'aac', path.join(takes, name)]); assert.equal(r.status, 0, String(r.stderr)); };
tone('a.mkv', 440); tone('b.mkv', 880);
const music = (extra = {}) => ({ track: 'CutScene/Shadow Code 0.mp3', start: 0, length: 6, gain_db: -4, fade_in: 0, fade_out: 0.5, ...extra });
const shot = (id, file, extra = {}) => ({ id, type: 'gameplay', duration: 3, snap: false, join: { type: 'cut' }, source: { file, in: 1, out: 4.5 }, audio: { gain_db: 0, dialogue: true, duck_music: true }, framing: { '16:9': { cx: 0.5, cy: 0.5, zoom: 1 } }, ...extra });
const edit = (m, shots) => ({ mission: 'sis_pair', id: 'x', fps: 30, length: 6, music: m, duck: { db: -9, attack: 0.12, release: 0.3 }, audio: { fade_ms: 8 }, shots });
let n = 0;
function dry(e) { const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(e)); const r = spawnSync('node', [path.join(root, 'scripts/mix-audio.mjs'), f, path.join(tmp, 'o.wav'), '--takes-dir', takes, '--dry'], { encoding: 'utf8' }); return { code: r.status, out: r.stdout, err: r.stderr }; }
function lint(e, extra = []) { const f = path.join(tmp, `l${n++}.json`); fs.writeFileSync(f, JSON.stringify(e)); const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', takes, ...extra], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; }
const two = [shot('s1', 'a.mkv'), shot('s2', 'a.mkv')];

test('music.then: two music inputs, the second seeks to start minus half the cross-fade, delayed to at minus half', () => {
  const r = dry(edit(music({ then: { track: 'Noir/Shadow In E Minor.mp3', start: 10, at: 3, xfade: 0.4, gain_db: -6 } }), two)); assert.equal(r.code, 0, r.err);
  const ins = r.err.split('\n').filter((l) => l.startsWith('input '));
  assert.match(ins[0], /Shadow Code 0\.mp3 ss=0$/); assert.match(ins[1], /Shadow In E Minor\.mp3 ss=9\.8$/);
  assert.match(r.out, /afade=t=out:st=2\.8000:d=0\.4\[m1\]/); assert.match(r.out, /volume=-6dB,afade=t=in:d=0\.4,adelay=2800\|2800\[m2\]/);
  assert.match(r.out, /\[m1\]\[m2\]amix=inputs=2/); assert.match(r.out, /\[music\]/);
  assert.match(ins[2], /a\.mkv ss=1$/); // take inputs follow the two music inputs
});

test('music.then absent: unchanged single music input, no m1/m2', () => {
  const r = dry(edit(music(), two)); assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /\[m1\]/); assert.equal(r.err.split('\n').filter((l) => l.startsWith('input ')).length, 3);
});

test('music.then.at outside the edit stops mix-audio', () => {
  const r = dry(edit(music({ then: { track: 'Noir/Shadow In E Minor.mp3', start: 0, at: 9 } }), two)); assert.notEqual(r.code, 0); assert.match(r.err, /music\.then\.at/);
});

test('audio.source: the sound seeks in the other take, the picture source is untouched', () => {
  const r = dry(edit(music(), [shot('s1', 'a.mkv', { audio: { gain_db: 0, dialogue: true, duck_music: true, source: { file: 'b.mkv', in: 2.5 } } }), shot('s2', 'a.mkv')]));
  assert.equal(r.code, 0, r.err); const ins = r.err.split('\n').filter((l) => l.startsWith('input '));
  assert.match(ins[1], /b\.mkv ss=2\.5$/); assert.match(ins[2], /a\.mkv ss=1$/); assert.match(r.err, /s1, s2/);
});

test('audio.source plays even when the picture is a clip, and a gameplay shot without any source stays silent', () => {
  const r = dry(edit(music(), [shot('s1', 'x.mp4', { source: { file: 'x.mp4', type: 'clip', in: 0, out: 4 }, audio: { gain_db: 0, source: { file: 'b.mkv', in: 0 } } }), shot('s2', 'x.mp4', { source: { file: 'x.mp4', type: 'clip', in: 0, out: 4 } })]));
  assert.equal(r.code, 0, r.err); assert.match(r.err, /1 take audio shot\(s\) \(s1\)/);
});

test('lint: music.then and audio.source are checked', () => {
  const ok = lint(edit(music({ then: { track: 'Noir/Shadow In E Minor.mp3', start: 5, at: 3 } }), [shot('s1', 'a.mkv', { audio: { gain_db: 0, dialogue: true, duck_music: true, source: { file: 'b.mkv', in: 1 } } }), shot('s2', 'a.mkv')]));
  assert.doesNotMatch(ok.out, /music\.then|audio\.source/);
  const bad = lint(edit(music({ then: { track: 'Noir/nope.mp3', start: -1, at: 99, xfade: 5 } }), [shot('s1', 'a.mkv', { audio: { gain_db: 0, source: { file: 'zz.mkv', in: -2 } } }), shot('s2', 'a.mkv')]));
  assert.equal(bad.code, 1); assert.match(bad.out, /music\.then track file not found/); assert.match(bad.out, /music\.then\.start/); assert.match(bad.out, /music\.then\.xfade/); assert.match(bad.out, /music\.then\.at/);
  assert.match(bad.out, /audio\.source take not found/); assert.match(bad.out, /audio\.source\.in/);
});

test('ccTags helpers: windows, lines, sizes, accents, anchors', () => {
  assert.ok(tagVisible({}, 3, 0) && tagVisible({}, 3, 2.99) && !tagVisible({}, 3, 3));
  assert.ok(!tagVisible({ from: 1, to: 2 }, 3, 0.9) && tagVisible({ from: 1, to: 2 }, 3, 1) && !tagVisible({ from: 1, to: 2 }, 3, 2));
  assert.deepEqual(tagLines({ text: 'Sarah Mitchell', sub: 'charge nurse' }), ['SARAH MITCHELL', 'CHARGE NURSE']); assert.deepEqual(tagLines({ text: 'Alarm panel', sub: ' ' }), ['ALARM PANEL']);
  for (const [w, h] of [[1920, 1080], [1080, 1920], [1080, 1080]]) for (const k of ['plate', 'place', 'label']) { const s = tagFont(w, h, k); assert.equal(s % 8, 0); assert.ok(s >= 16); }
  assert.equal(resolveAccent('teal', '#fff'), '#46c4c0'); assert.equal(resolveAccent('#AABBCC', '#fff'), '#AABBCC'); assert.equal(resolveAccent(undefined, '#123456'), '#123456'); assert.equal(resolveAccent('red', '#123456'), '#123456');
  assert.deepEqual(Object.keys(tagAnchor({ kind: 'place' }, 1920, 1080)), ['left', 'top']); assert.ok(tagAnchor({ kind: 'label' }, 1920, 1080).centre); assert.ok(tagAnchor({ kind: 'plate', side: 'right' }, 1920, 1080).right > 0);
  assert.ok(tagAnchor({ kind: 'plate' }, 1080, 1920).bottom > tagAnchor({ kind: 'plate' }, 1920, 1080).bottom * 1.5, 'portrait sits above the burned caption zone');
});

test('ccTagProblems: kinds, text, windows, accent, branding', () => {
  assert.deepEqual(ccTagProblems([{ kind: 'plate', text: 'Sarah Mitchell', sub: 'charge nurse', accent: 'teal', from: 0.5, to: 2 }, { kind: 'label', text: 'Alarm panel' }], 3), []);
  assert.match(ccTagProblems([], 3)[0], /non-empty/); assert.match(ccTagProblems([{ kind: 'badge', text: 'x' }], 3)[0], /kind/);
  assert.match(ccTagProblems([{ kind: 'place', text: '' }], 3)[0], /text/); assert.match(ccTagProblems([{ kind: 'place', text: 'x', from: 2, to: 5 }], 3)[0], /from\/to/);
  assert.match(ccTagProblems([{ kind: 'place', text: 'x', accent: 'red' }], 3)[0], /accent/);
  assert.match(ccTagProblems([{ kind: 'label', text: 'Hacktivity Labs' }], 3)[0], /branding/); assert.match(ccTagProblems([{ kind: 'label', text: 'x', sub: 'Break Escape' }], 3)[0], /branding/);
});

test('wiring: Teaser draws CcTags beside the lower third inside the shot, and CcTags uses the helpers and the pixel font', () => {
  const t = fs.readFileSync(path.join(root, 'src/Teaser.tsx'), 'utf8');
  assert.match(t, /import \{ CcTags \} from '\.\/components\/CcTags'/); assert.match(t, /shot\.cc_tags\?\.length \? <>\{gt\}<CcTags shot=\{shot\}/); assert.match(t, /: gc;/);
  const c = fs.readFileSync(path.join(root, 'src/components/CcTags.tsx'), 'utf8');
  assert.match(c, /from '\.\.\/ccTags\.js'/); assert.match(c, /PIXEL_FONT/); assert.match(c, /\$\{2 \* u\}px solid/); assert.doesNotMatch(c, /Labs|Hacktivity|Break Escape/i);
});

test('lint: cc_tags needs a cc edit and valid tags', () => {
  const e = edit(music(), [shot('s1', 'a.mkv', { cc_tags: [{ kind: 'plate', text: 'Sarah', from: 0, to: 9 }] }), shot('s2', 'a.mkv')]);
  const a = lint(e); assert.match(a.out, /cc_tags is for Critical Cases/); assert.match(a.out, /cc_tags\[0\] from\/to/);
});
