// tools/ink_deploy_check.js: names the knots an ink change removes, and fails only when the
// deployed scenario names one. Runs on a throwaway git repo built from fixtures/missing_knot.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const TOOL = join(here, '../../tools/ink_deploy_check.js');
const fixture = (name) => join(here, 'fixtures/missing_knot', name);
const repo = mkdtempSync(join(tmpdir(), 'ink-deploy-test-'));
const childTmp = join(repo, '.tmp');
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a],
  { cwd: repo, encoding: 'utf8' }).trim();
const run = (...a) => spawnSync('node', [TOOL, ...a], { cwd: repo, encoding: 'utf8', env: { ...process.env, TMPDIR: childTmp } });
const commit = (scenario, story) => {
  writeFileSync(join(repo, 'scenarios/demo/scenario.json.erb'), scenario);
  copyFileSync(fixture(story), join(repo, 'scenarios/demo/ink/pat.json'));
  git('add', 'scenarios'); git('commit', '-qm', story);
  return git('rev-parse', 'HEAD');
};

try {
  mkdirSync(join(repo, 'scenarios/demo/ink'), { recursive: true });
  mkdirSync(childTmp);
  git('init', '-q');
  const quiet = commit('{ "startRoom": "a" }\n', 'v1.json');
  const naming = commit('{ "startRoom": "a", "targetKnot": "call_knot" }\n', 'v1.json');
  const after = commit('{ "startRoom": "a" }\n', 'v2.json');

  assert.equal(run().status, 2, 'no ref is a usage error');

  const same = run(quiet, naming);
  assert.equal(same.status, 0);
  assert.match(same.stdout, /changed stories: 0 of 1/);

  const unnamed = run(quiet, after);
  assert.equal(unnamed.status, 0, 'a lost knot no scenario names does not fail');
  assert.match(unnamed.stdout, /LOST-KNOT scenarios\/demo\/ink\/pat\.json: .*call_knot/);
  assert.match(unnamed.stdout, /briefing\.detail/);

  const named = run(naming, after);
  assert.equal(named.status, 1, 'a lost knot the deployed scenario names fails');
  assert.match(named.stdout, /NAMED-BY-SCENARIO call_knot/);

  // Names scenario_grep would mask (capitals, digits, a line full of other values) still count,
  // and the scenario's own text is never printed.
  for (const line of ['"targetKnot": "Call_Knot2", "password": "hush-hush"', '"secret": "hush-hush", "storyPath": "pat.Call_Knot2"']) {
    const story = JSON.parse(readFileSync(fixture('v1.json'), 'utf8').replace(/^\uFEFF/, '').replaceAll('call_knot', 'Call_Knot2'));
    writeFileSync(join(repo, 'scenarios/demo/scenario.json.erb'), `{ ${line} }\n`);
    writeFileSync(join(repo, 'scenarios/demo/ink/pat.json'), JSON.stringify(story));
    git('add', 'scenarios'); git('commit', '-qm', 'masked name');
    const masked = run(git('rev-parse', 'HEAD'), after);
    assert.equal(masked.status, 1, 'a name scenario_grep masks still fails');
    assert.match(masked.stdout, /NAMED-BY-SCENARIO Call_Knot2/);
    assert.doesNotMatch(masked.stdout + masked.stderr, /hush-hush/);
  }

  assert.deepEqual(readdirSync(childTmp), [], 'no temp copies are left');
  console.log('ink-deploy-check: all passed');
} finally {
  rmSync(repo, { recursive: true, force: true });
}
