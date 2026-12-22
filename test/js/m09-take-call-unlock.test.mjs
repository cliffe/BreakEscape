// m09: "Take the call with HaX and Netherton" (hear_the_name) is unlocked before the identity call rings,
// so its New Task toast is seen first. Every trigger that rings identity_scene must have the task
// unlocked by then. Read from the rendered scenario.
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
const delayed = rings.filter(m => m.eventPattern !== 'room_entered');
const unlocks = maps.filter(m => [].concat(m.unlockTask || []).includes('hear_the_name'));

test('every delayed identity ring unlocks the task on the same event, before the ring', () => {
    assert.equal(delayed.length, 2);
    for (const ring of delayed) {
        assert.ok(Number(ring.delayMs) > 0, `${ring.eventPattern}: the ring waits`);
        const covering = unlocks.filter(u => u.eventPattern === ring.eventPattern
            && clauses(u).every(c => clauses(ring).includes(c))
            // the only extra gates a ring may have are its own "not already taken" latches
            && clauses(ring).filter(c => !clauses(u).includes(c)).every(c => /^!globalVars\.identity_/.test(c)));
        assert.equal(covering.length, 1, `${ring.eventPattern}: one unlock covers the ring`);
        assert.ok(!covering[0].delayMs, `${ring.eventPattern}: the unlock is immediate`);
    }
});

test('the room_entered ring only follows a file held at flag 3', () => {
    // It needs no unlock of its own: a file held at flag 3 is unlocked by the flag-3 mapping, and a
    // later pickup sets hand_before_name, which rules the ring out until the hand is matched. The
    // hand can only be matched with the file held, and that has its own unlock.
    const ring = rings.filter(m => m.eventPattern === 'room_entered');
    assert.equal(ring.length, 1);
    assert.ok(clauses(ring[0]).includes('!globalVars.hand_before_name'));
    const latch = maps.filter(m => m.eventPattern === 'global_variable_changed:nightshade_file_held' && m.setGlobal?.hand_before_name === true);
    assert.equal(latch.length, 1);
    assert.ok(clauses(latch[0]).includes('globalVars.flag3_submitted'));
});

test('no unlock is wider than the call: each needs the flag and the file', () => {
    assert.equal(unlocks.length, delayed.length);
    for (const u of unlocks) {
        const event = u.eventPattern.split(':')[1];
        for (const g of ['flag3_submitted', 'nightshade_file_held']) {
            assert.ok(event === g || clauses(u).includes(`globalVars.${g}`), `${u.eventPattern} needs ${g}`);
        }
    }
});

test('the task starts locked and the scene still unlocks and completes it', () => {
    const task = scenario.objectives.flatMap(a => a.tasks).find(t => t.taskId === 'hear_the_name');
    assert.equal(task.status, 'locked');
    const ink = readFileSync(join(root, 'scenarios/m09_digital_archaeology/ink/m09_phone_agent0x99.ink'), 'utf8');
    assert.ok(ink.includes('#unlock_task:hear_the_name'));
    assert.ok(ink.includes('#complete_task:hear_the_name'));
});
