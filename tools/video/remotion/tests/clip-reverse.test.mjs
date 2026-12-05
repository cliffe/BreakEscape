// Close/title clip reversed-copy extension (clip.reverse_frames): frame mapping and lint. Run: npm test (no render, no browser).
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clipFrame } from '../src/clipframe.js';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '..');

test('without reverse the clip holds its last frame (unchanged behaviour)', () => {
  assert.deepEqual([0, 50, 116, 117, 140, 300].map((f) => clipFrame(f, 117)), [0, 50, 116, 116, 116, 116]);
});
test('reverse plays whole frames backwards from the last frame, then holds', () => {
  const seq = [];
  for (let f = 114; f <= 156; f++) seq.push(clipFrame(f, 117, 37));
  assert.deepEqual(seq.slice(0, 6), [114, 115, 116, 115, 114, 113]);
  for (let i = 1; i < seq.length; i++) assert.ok(Math.abs(seq[i] - seq[i - 1]) <= 1, `jump at ${114 + i}: ${seq[i - 1]} -> ${seq[i]}`);
  assert.equal(clipFrame(116 + 37, 117, 37), 79);
  assert.equal(clipFrame(400, 117, 37), 79);
});
test('reverse never runs past the first frame', () => {
  assert.equal(clipFrame(1000, 10, 50), 0);
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-rev-')); let n = 0;
function lintClose(clip) {
  const e = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ca_theme_demo.json'), 'utf8'));
  const i = e.shots.findIndex((s) => s.preset === 'hacktivity-close' || s.type === 'cta');
  const close = { preset: 'hacktivity-close', clip: { file: 'spy_laptop_out.mp4', frames: 117, audio: { gain_db: -4 }, ...clip } };
  if (i >= 0) e.shots[i] = close; else e.shots.push(close);
  const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(e));
  const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', tmp], { encoding: 'utf8' });
  return r.stdout + r.stderr;
}
test('lint: reverse_frames must be a whole number inside the clip', () => {
  assert.doesNotMatch(lintClose({ reverse_frames: 37 }), /reverse_frames/);
  assert.match(lintClose({ reverse_frames: 1.5 }), /reverse_frames must be a whole number/);
  assert.match(lintClose({ reverse_frames: 200 }), /reverse_frames must be a whole number of frames, 0-116/);
});
