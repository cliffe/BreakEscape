// m04 fold 2: the Security Guard's sight challenge stays quiet once the mission is complete,
// so a player who slipped past him does not meet him again behind the credits.
// Run with: node --test test/js/m04-guard-quiet.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const render = erb => {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(erb)})
  STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const SC = render(join(root, 'scenarios/m04_critical_failure/scenario.json.erb'));
const guard = findAll(SC.rooms, n => n.id === 'security_guard' && n.los)[0];

test('the guard is in the scenario with a sight challenge', () => {
    assert.ok(guard, 'security_guard with los not found');
    assert.ok(guard.los.challengeOnSight, 'challengeOnSight missing');
});

test('the guard skip list holds the old set plus mission_complete', () => {
    const skip = guard.los.challengeOnSight.skipIfGlobal;
    assert.deepEqual(skip, ['guard_admitted', 'guard_hostile', 'security_guard_ko', 'mission_complete']);
});

test('mission_complete is a declared global, false at start', () => {
    assert.strictEqual(SC.globalVariables.mission_complete, false);
});
