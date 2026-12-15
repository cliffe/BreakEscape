// combat.koRespawn validator check (scripts/validate_scenario.rb check_ko_respawn).
// Run with: node --test test/js/ko-respawn-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function issues(scenario) {
  const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
    puts JSON.generate(check_ko_respawn(JSON.parse(STDIN.read)))`;
  const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('no combat block or no key: clean', { skip }, () => {
  assert.deepEqual(issues({ rooms: {} }), []);
  assert.deepEqual(issues({ combat: {} }), []);
});
test('nearby and start are clean', { skip }, () => {
  assert.deepEqual(issues({ combat: { koRespawn: 'nearby' } }), []);
  assert.deepEqual(issues({ combat: { koRespawn: 'start' } }), []);
});
test('anything else is an error', { skip }, () => {
  for (const v of ['near', '', true, 1, null, ['start']]) {
    assert.match(issues({ combat: { koRespawn: v } })[0], /ERROR.*combat\.koRespawn must be "nearby" or "start"/);
  }
});
test('the schema declares koRespawn', () => {
  const schema = JSON.parse(readSchema());
  assert.deepEqual(schema.properties?.combat?.properties?.koRespawn?.enum ?? findKo(schema), ['nearby', 'start']);
});
import { readFileSync } from 'node:fs';
function readSchema() { return readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'); }
function findKo(node) {
  if (node && typeof node === 'object') {
    if (node.koRespawn?.enum) return node.koRespawn.enum;
    for (const v of Object.values(node)) { const f = findKo(v); if (f) return f; }
  }
  return null;
}
