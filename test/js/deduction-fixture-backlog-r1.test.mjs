// Backlog items R1-F5, R1-F8 and R1-F10 from the whole-feature review (final_R1.md): fixture wording.
// Run with: bin/test-js test/js/deduction-fixture-backlog-r1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render(name) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    j, = render_erb_to_json(${JSON.stringify(join(root, 'scenarios', name, 'scenario.json.erb'))}, {}, include_rendered: true)
    puts JSON.generate(j)`;
  const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, cwd: root, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}
const collect = (o, pred, out = []) => {
  if (Array.isArray(o)) o.forEach((v) => collect(v, pred, out));
  else if (o && typeof o === 'object') { if (pred(o)) out.push(o); Object.values(o).forEach((v) => collect(v, pred, out)); }
  return out;
};

test('R1-F5: D\'s stop warning says what happens, and each fade names its carriage', { skip }, () => {
  const d = render('test_social_deduction_d');
  const warns = collect(d, (o) => typeof o.text === 'string' && o.text.includes('Wait for the stop?') && /^(At each stop|The cult uses)/.test(o.text));
  assert.equal(warns.length, 3);
  for (const w of warns) {
    assert.match(w.text, /searches one carriage\. Take what matters first\./);
    assert.doesNotMatch(w.text, /may be gone/);
  }
  const tampers = collect(d, (o) => o.type === 'deduction_tamper');
  assert.equal(tampers.length, 3);
  tampers.forEach((t, i) => {
    assert.match(t.text || '', new RegExp(`carriage ${i + 1}\\b`), `stop ${i + 1} tamper text names its carriage`);
  });
});

test('R1-F8: A\'s altar confirm does not claim unnamed guests are still to go free', { skip }, () => {
  const a = render('test_social_deduction_a');
  const c = collect(a, (o) => o.type === 'confirm_action' && /End the evening/.test(o.text || ''));
  assert.equal(c.length, 1);
  assert.equal(c[0].text, 'End the evening here?');
});

test('R1-F10: D\'s brief states the three-sign rule without naming any suspect\'s clues', { skip }, () => {
  const d = render('test_social_deduction_d');
  assert.match(d.scenario_brief, /Devotee: Has three or more marked clues\. Any three cult signs make a cultist, whichever three they are\./);
  assert.doesNotMatch(d.scenario_brief, /sigil ring, a burner SIM and a promotion/);
});

test('R1-BL1: A\'s closeRoute does not claim unnamed guests stay free', { skip }, () => {
  const a = render('test_social_deduction_a');
  const hits = collect(a, (o) => typeof o.closeRoute === 'string');
  assert.ok(hits.length >= 1);
  for (const h of hits) assert.doesNotMatch(h.closeRoute, /stays free/);
});
