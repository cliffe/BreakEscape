// m01: "Search Derek's computer" is an optional task, so the ending check lists it while it is
// open and stops listing it once it is done. Renders the real scenario ERB.
// Run with: bin/test-js test/js/m01-ending-check-optional-derek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m01_first_contact/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

test('search_derek_computer is listed while active and dropped once completed', { skip }, async () => {
    const { openOptionalObjectives } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/ending-check.js')).href);
    const scenario = render();
    const aims = (scenario.objectives || []).map((a) => ({ ...a, tasks: (a.tasks || []).map((t) => ({ ...t })) }));
    const aim = aims.find((a) => a.tasks.some((t) => t.taskId === 'search_derek_computer'));
    assert.ok(aim, 'an aim holds search_derek_computer');
    aim.status = 'active';
    const task = aim.tasks.find((t) => t.taskId === 'search_derek_computer');
    const manager = { aims };

    task.status = 'active';
    assert.ok(openOptionalObjectives(manager).some((o) => o.taskId === 'search_derek_computer'), 'listed while active');

    task.status = 'completed';
    assert.ok(!openOptionalObjectives(manager).some((o) => o.taskId === 'search_derek_computer'), 'dropped once completed');
});
