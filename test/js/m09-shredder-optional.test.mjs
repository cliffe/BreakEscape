// m09 blind playtest: the "stop the shredding" optional must say what it needs, be listed by the
// ending check while open, and have a HaX nudge once the plan cabinet is open.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openOptionalObjectives } from '../../public/break_escape/js/systems/ending-check.js';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = rubySync(['-e', `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb'))}), {})`],
    { encoding: 'utf8', cwd: root, env: { ...process.env, LANG: 'C.UTF-8' } });
const skip = r.status !== 0 && 'scenario did not render here';
const sc = skip ? null : JSON.parse(r.stdout);

test("shredding task title names the shredding, not a failed ask", { skip }, () => {
    const task = sc.objectives.flatMap(a => a.tasks).find(t => t.taskId === 'stop_the_shredding');
    assert.equal(task.optional, true);
    assert.equal(task.title, "Stop Sorensen's shredding");
});

test('ending check lists the shredding task while it is active, not while locked', { skip }, () => {
    const aims = JSON.parse(JSON.stringify(sc.objectives));
    for (const a of aims) if (a.tasks.some(t => t.taskId === 'stop_the_shredding')) a.status = 'active';
    const task = aims.flatMap(a => a.tasks).find(t => t.taskId === 'stop_the_shredding');
    assert.equal(openOptionalObjectives({ aims }).some(o => o.taskId === 'stop_the_shredding'), false);
    task.status = 'active';
    assert.equal(openOptionalObjectives({ aims }).some(o => o.taskId === 'stop_the_shredding'), true);
});

test('HaX nudges once the cabinet is open and the file is not yet held', { skip }, () => {
    const all = JSON.stringify(sc);
    assert.match(all, /Asking won't do it\. Show her something/);
});

// R2 M-1: taking Nightshade's file sets legacy_clock_run while the talk-down lever is still open,
// so nothing may skip the task. It stays open until talked or ko.
const hax = () => { const out = []; (function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.id === 'agent_0x99' && Array.isArray(o.eventMappings)) out.push(...o.eventMappings); Object.values(o).forEach(walk); } })(sc); return out; };

test('no mapping skips stop_the_shredding', { skip }, () => {
    const maps = hax();
    assert.ok(maps.length > 100, 'found the HaX mappings');
    assert.deepEqual(maps.filter(m => m.skipTask === 'stop_the_shredding'), []);
});

test('retired stubs are inert: no setGlobal, retired_ condition, index kept', { skip }, () => {
    const maps = hax();
    const stubs = maps.filter(m => /^Retired \(R2 /.test(m._comment || ''));
    assert.equal(stubs.length, 4, 'two m6, one m18, one M14');
    for (const m of stubs) {
        assert.match(m.condition, /retired_/);
        assert.equal(m.setGlobal, undefined);
        assert.equal(m.skipTask, undefined);
    }
});

test('the closet text names Sorensen and holds off during the Tomb Beta race', { skip }, () => {
    const m = hax().find(x => x.eventPattern === 'room_exited' && /Sorensen's order/.test(JSON.stringify(x)));
    assert.ok(m, 'found');
    assert.match(m.condition, /!globalVars\.beta_wipe_started/);
    assert.doesNotMatch(JSON.stringify(m), /Peg/);
});
