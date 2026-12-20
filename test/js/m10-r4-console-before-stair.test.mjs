// m10 PX R4 M2: the optional release-console task stays on the tracker ahead of "Climb the gallery stair".
// "Find The Release" closes on the flags, which used to drop the console task with it (HaX still said
// "Console first"). The task now sits first in "Reach The Core", optional, and its completion waits for
// flag 3 so the locked aim is not revealed early; a kill made before flag 3 is caught up on flag 3.
// Run with: node test/js/m10-r4-console-before-stair.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const script = `require 'json'; require 'erb'
require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
b = BreakEscape::ScenarioBinding.new({}).get_binding
puts ERB.new(File.read(${JSON.stringify(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'))})).result(b)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 28 });
const ruby = r.status === 0;
const scenario = ruby ? JSON.parse(r.stdout) : null;
const opts = { skip: !ruby && r.stderr };

const aim = (id) => scenario.objectives.find((a) => a.aimId === id);
const mappings = () => {
    const out = [];
    (function walk(n) {
        if (Array.isArray(n)) n.forEach(walk);
        else if (n && typeof n === 'object') {
            if (Array.isArray(n.eventMappings) && n.id === 'agent_0x99') out.push(...n.eventMappings);
            Object.values(n).forEach(walk);
        }
    })(scenario);
    return out;
};

test('the console task is the first, optional task of Reach The Core, ahead of the stair', opts, () => {
    const tasks = aim('reach_the_core').tasks;
    assert.equal(tasks[0].taskId, 'use_the_console');
    assert.equal(tasks[0].optional, true);
    assert.equal(tasks[0].status, 'active');
    assert.ok(tasks.findIndex((t) => t.taskId === 'cross_the_gallery') > 0);
});

test('Find The Release no longer holds the console task', opts, () => {
    assert.ok(!aim('find_the_release').tasks.some((t) => t.taskId === 'use_the_console'));
    assert.equal(scenario.objectives.flatMap((a) => a.tasks).filter((t) => t.taskId === 'use_the_console').length, 1);
});

test('a kill before flag 3 does not complete the task (that would reveal the locked aim); flag 3 catches it up', opts, () => {
    const list = mappings();
    const kill = list.find((m) => m.eventPattern === 'global_variable_changed:head_start_killed' && m.completeTask === 'use_the_console');
    assert.match(kill.condition, /flag3_submitted/);
    const catchUp = list.find((m) => m.eventPattern === 'global_variable_changed:flag3_submitted' && m.completeTask === 'use_the_console');
    assert.ok(catchUp, 'flag 3 catch-up mapping');
    assert.match(catchUp.condition, /head_start_killed !== ''/);
    // Appended, not reordered: the R5 shutter-isolator rows (found by pattern and condition) all come after it.
    const isolator = list.filter((m) => m.eventPattern === 'object_interacted' && /Shutter Isolator/.test(m.condition) && /cut_step/.test(m.condition));
    assert.ok(isolator.length >= 3, 'R5 isolator rows found');
    for (const m of isolator) assert.ok(list.indexOf(catchUp) < list.indexOf(m), 'catch-up row comes before the R5 isolator rows');
});
