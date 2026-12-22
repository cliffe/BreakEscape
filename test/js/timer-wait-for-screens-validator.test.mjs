// scripts/validate_scenario.rb check_engine_limits: the timer keys waitForScreens (boolean, only with
// waitUntilIdle: true) and settleMs (0-10000, only with waitForScreens: true).
// Run with: node test/js/timer-wait-for-screens-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function limits(timer) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_engine_limits(JSON.parse(STDIN.read)))`;
    const sc = { startRoom: 'hall', rooms: { hall: { type: 'room_office', connections: {} } }, timers: [{ id: 't', delayMs: 1000, setGlobal: { a: true }, ...timer }] };
    const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('waitForScreens') || s.includes('settleMs'));
}

test('no key and the right shapes raise nothing', { skip }, () => {
    assert.deepEqual(limits({ waitUntilIdle: true }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 600 }), []);
    assert.deepEqual(limits({ waitUntilIdle: true, waitForScreens: true, settleMs: 0 }), []);
});

test('wrong types and missing companions are errors', { skip }, () => {
    const err = (t, frag) => assert.ok(limits(t).some((s) => s.startsWith('❌') && s.includes(frag)), `${JSON.stringify(t)} -> ${frag}`);
    err({ waitUntilIdle: true, waitForScreens: 'yes' }, 'waitForScreens must be true or false');
    err({ waitForScreens: true }, 'waitForScreens without waitUntilIdle');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: '600' }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: 20000 }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, waitForScreens: true, settleMs: -1 }, 'settleMs must be a whole number');
    err({ waitUntilIdle: true, settleMs: 600 }, 'settleMs without waitForScreens');
});
