// m09: "Take the call with HaX and Netherton" (hear_the_name) is unlocked before the identity call rings,
// so its New Task toast is seen first. Every trigger that rings identity_scene must unlock the task at
// once, under a condition at least as wide as the ring's. Read from the rendered scenario.
// Run with: node test/js/m09-take-call-unlock.test.mjs

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
    join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() }));
const npcs = [];
const walk = (n) => {
    if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === 'object') { if (n.npcType && n.eventMappings) npcs.push(n); Object.values(n).forEach(walk); }
};
walk(scenario);
const maps = npcs.find(n => n.id === 'agent_0x99').eventMappings;
const clauses = (m) => String(m.condition || '').split('&&').map(c => c.trim()).filter(Boolean);
const rings = maps.filter(m => m.targetKnot === 'identity_scene');
const unlocks = maps.filter(m => [].concat(m.unlockTask || []).includes('hear_the_name'));

test('every identity ring unlocks the task on the same event, before the ring', () => {
    assert.ok(rings.length >= 3, `rings ${rings.length}`);
    for (const ring of rings) {
        assert.ok(Number(ring.delayMs) > 0, `${ring.eventPattern}: the ring waits, so the unlock is first`);
        const covering = unlocks.filter(u => u.eventPattern === ring.eventPattern
            && clauses(u).every(c => clauses(ring).includes(c))
            // the only extra gates a ring may have are its own "not already taken" latches
            && clauses(ring).filter(c => !clauses(u).includes(c)).every(c => /^!globalVars\.identity_/.test(c)));
        assert.equal(covering.length, 1, `${ring.eventPattern}: one unlock covers the ring (ring gates: ${clauses(ring).join(' && ')})`);
        assert.ok(!covering[0].delayMs, `${ring.eventPattern}: the unlock is immediate`);
    }
});

test('no unlock without a ring behind it', () => {
    assert.equal(unlocks.length, rings.length);
    for (const u of unlocks) assert.ok(rings.some(r => r.eventPattern === u.eventPattern), u.eventPattern);
});

test('the task starts locked and the scene still unlocks and completes it', () => {
    const task = scenario.objectives.flatMap(a => a.tasks).find(t => t.taskId === 'hear_the_name');
    assert.equal(task.status, 'locked');
    const ink = readFileSync(join(root, 'scenarios/m09_digital_archaeology/ink/m09_phone_agent0x99.ink'), 'utf8');
    assert.ok(ink.includes('#unlock_task:hear_the_name'));
    assert.ok(ink.includes('#complete_task:hear_the_name'));
});
