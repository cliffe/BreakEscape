// Per-cue caption_top on announcer (vo) cues: lint accepts {aspect: 0.4..0.78} and rejects anything else.
// Run: npm test   (from tools/video/remotion; no render, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const base = () => {
  const e = JSON.parse(fs.readFileSync(path.join(here, 'fixtures/ca_theme_demo.json'), 'utf8'));
  e.vo = [{ id: 'VO1', start: 0.5, end: 3.0, text: 'First the hospitals.' }];
  return e;
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vo-caption-top-'));
let n = 0;
function lint(edit) {
  const f = path.join(tmp, `e${n++}.json`); fs.writeFileSync(f, JSON.stringify(edit));
  const r = spawnSync('node', [path.join(root, 'scripts/lint-edit.mjs'), f, '--takes-dir', path.join(tmp, 'none')], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}

test('a vo cue without caption_top lints as before', () => {
  const r = lint(base()); assert.doesNotMatch(r.out, /caption_top/, r.out);
});
test('a vo cue may set caption_top per aspect', () => {
  const e = base(); e.vo[0].caption_top = { '9:16': 0.58, '1:1': 0.45 };
  const r = lint(e); assert.doesNotMatch(r.out, /caption_top must be/, r.out);
});
test('caption_top outside 0.4..0.78, an unknown aspect or a bare number is an error', () => {
  for (const bad of [{ '9:16': 0.3 }, { '1:1': 0.9 }, { '4:3': 0.5 }, 0.5, {}, { '9:16': '0.5' }]) {
    const e = base(); e.vo[0].caption_top = bad;
    const r = lint(e); assert.equal(r.code, 1, JSON.stringify(bad)); assert.match(r.out, /caption_top must be/);
  }
});
test('caption_top without the SAFETYNET announcer skin is a warning that it is ignored', () => {
  const e = base(); e.vo[0].caption_top = { '9:16': 0.6 };
  assert.match(lint(e).out, /only moves the SAFETYNET announcer plate/);
  e.vo_skin = 'safetynet';
  assert.doesNotMatch(lint(e).out, /only moves the SAFETYNET announcer plate/);
});
