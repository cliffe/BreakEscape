// placeholder: false + missing clip is a lint error (m07 trailer rendered the placeholder pattern, owner LtH r9),
// and the shared hacktivity-close preset carries the looped agent ending (clip.reverse_frames 37). Run: npm test.
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveEdit } from '../scripts/load-edit.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'final-footage-')); let n = 0;

function lintWithClipShot(extra, env = {}) {
  const e = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ca_theme_demo.json'), 'utf8'));
  const i = e.shots.findIndex((s) => s.id === 'research');
  e.shots[i] = { ...e.shots[i], source: { type: 'clip', file: 'no_such_console_clip.mp4', in: 0, out: 30 }, ...extra };
  const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(e));
  const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', tmp], { encoding: 'utf8', env: { ...process.env, BE_CLIPS_DIR: '', ...env } });
  return r.stdout + r.stderr;
}

test('lint: a missing clip on a shot marked placeholder: false is an error', () => {
  assert.match(lintWithClipShot({ placeholder: false }), /ERROR\s+research: clip file not found \(no_such_console_clip\.mp4\)/);
});
test('lint: a missing clip with no placeholder flag stays a warning outside --final', () => {
  const out = lintWithClipShot({});
  assert.match(out, /WARN\s+research: clip file not found yet/);
  assert.doesNotMatch(out, /ERROR\s+research: clip file not found/);
});
test('lint: the clip is found through BE_CLIPS_DIR', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-')); fs.writeFileSync(path.join(dir, 'no_such_console_clip.mp4'), '');
  assert.doesNotMatch(lintWithClipShot({ placeholder: false }, { BE_CLIPS_DIR: dir }), /research: clip file not found/);
});
test('hacktivity-close preset ends on the looped agent clip (reverse_frames 37)', () => {
  const e = resolveEdit({ shots: [{ preset: 'hacktivity-close' }] });
  assert.equal(e.shots[0].clip.file, 'spy_laptop_out.mp4');
  assert.equal(e.shots[0].clip.reverse_frames, 37);
  assert.ok(e.shots[0].clip.reverse_frames <= e.shots[0].clip.frames - 1);
});
