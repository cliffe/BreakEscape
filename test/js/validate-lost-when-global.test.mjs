// lostWhenGlobal through the Ruby validator (check_objectives_wiring) and the schema: optional tasks
// only, every named global declared, a phrase that is a string. The demo scenario is clean.
// Run with: node test/js/validate-lost-when-global.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

function wiring(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      json = JSON.parse($stdin.read)
      puts JSON.generate(check_objectives_wiring(json, '.').grep(/lostWhenGlobal/))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(json), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
function schemaErrors(json) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      JSON::Validator.use_multi_json = false
      puts JSON.generate(validate_json(JSON.parse($stdin.read), ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}).map(&:to_s).grep(/lostWhenGlobal/))`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(json), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const scenario = (taskOver = {}, aimOver = {}) => ({
    scenarioName: 'lost', startRoom: 'office',
    globalVariables: { guard_gone: false },
    rooms: { office: { type: 'room_office', connections: {}, objects: [] } },
    objectives: [{ aimId: 'a', title: 'A', status: 'active', order: 0, ...aimOver, tasks: [
        { taskId: 't', title: 'Warn the guard', type: 'custom', status: 'active', optional: true,
          lostWhenGlobal: { guard_gone: '' }, ...taskOver },
        { taskId: 'plain', title: 'Lock up', type: 'custom', status: 'active' }] }],
});

test('an optional task with a declared global and a phrase is clean', { skip }, () => {
    assert.deepEqual(wiring(scenario()), []);
    assert.deepEqual(wiring(scenario({ lostWhenGlobal: { guard_gone: 'Gone home' } })), []);
    assert.deepEqual(schemaErrors(scenario()), []);
});

test('a task of an optional aim counts as optional', { skip }, () => {
    assert.deepEqual(wiring(scenario({ optional: undefined }, { optional: true })), []);
});

test('a required task is an error', { skip }, () => {
    const out = wiring(scenario({ optional: false }));
    assert.ok(out.some((s) => /^❌ ERROR: .*lostWhenGlobal is on a required task/.test(s)), out.join('\n'));
});

test('an undeclared global is an error', { skip }, () => {
    const out = wiring(scenario({ lostWhenGlobal: { guard_gnoe: '' } }));
    assert.ok(out.some((s) => /^❌ ERROR: .*lostWhenGlobal 'guard_gnoe' is not in globalVariables/.test(s)), out.join('\n'));
});

test('a malformed value is an error', { skip }, () => {
    assert.ok(wiring(scenario({ lostWhenGlobal: 'guard_gone' })).some((s) => /must be an object/.test(s)));
    assert.ok(wiring(scenario({ lostWhenGlobal: {} })).some((s) => /must be an object/.test(s)));
    assert.ok(wiring(scenario({ lostWhenGlobal: { guard_gone: true } })).some((s) => /phrase must be a string/.test(s)));
});

test('an aim whose every task is optional and can be lost gets a warning', { skip }, () => {
    const warned = (json) => wiring(json).some((s) => /^⚠️ WARNING: objectives\/a: every task .*can never complete/.test(s));
    const tasks = (taskOver, aimOver, second) => {
        const json = scenario(taskOver, aimOver);
        json.objectives[0].tasks.splice(1, 1, ...(second ? [{ taskId: 'u', title: 'U', type: 'custom', status: 'active', ...second }] : []));
        return json;
    };
    assert.ok(warned(tasks()));
    assert.ok(warned(tasks({ optional: undefined }, { optional: true })));
    assert.ok(warned(tasks({}, {}, { optional: true, lostWhenGlobal: { guard_gone: '' } })));
    assert.ok(!warned(tasks({}, {}, { optional: true })), 'one task that cannot be lost');
    assert.ok(!warned(tasks({}, {}, {})), 'one required task');
});
