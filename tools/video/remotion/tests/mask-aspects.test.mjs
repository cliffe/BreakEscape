// masks[].aspects: the per-aspect filter and its lint rule. Run: npm test (no render, no browser).
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { maskInAspect } from '../src/maskaspect.js';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mask-asp-')); let n = 0;

test('a mask without aspects draws in every aspect', () => {
  for (const a of ['16:9', '9:16', '1:1']) assert.equal(maskInAspect({ x: 0, y: 0, w: 1, h: 1 }, a), true);
});
test('a mask with aspects draws only in those', () => {
  const m = { aspects: ['9:16', '1:1'] };
  assert.deepEqual(['16:9', '9:16', '1:1'].map((a) => maskInAspect(m, a)), [false, true, true]);
});

function lintMasks(masks) {
  const e = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ca_theme_demo.json'), 'utf8'));
  const s = e.shots.find((x) => x.type === 'gameplay'); s.masks = masks;
  const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(e));
  const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', path.join(tmp, 'none')], { encoding: 'utf8' });
  return r.stdout + r.stderr;
}
const box = { x: 10, y: 10, w: 100, h: 50 };
test('lint accepts valid aspects and none', () => {
  assert.doesNotMatch(lintMasks([{ ...box, aspects: ['9:16', '1:1'] }]), /aspects/);
  assert.doesNotMatch(lintMasks([box]), /aspects/);
});
test('lint rejects empty, non-array and unknown aspects', () => {
  for (const bad of [[], '9:16', ['4:3'], ['9:16', 'x']]) assert.match(lintMasks([{ ...box, aspects: bad }]), /masks\[0\]\.aspects must be a non-empty array/);
});
