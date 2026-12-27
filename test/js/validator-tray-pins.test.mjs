// scripts/validate_tray_pins.rb check_tray_pins: "trayPinned" is a boolean, does nothing on the
// Notepad or a phone (pinned anyway), and more than two pinned items get a warning (inventory.js caps it).
// Run with: node test/js/validator-tray-pins.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function run(expr, input = null) {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'scripts/validate_tray_pins.rb'))}
      puts JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { input: input == null ? '' : JSON.stringify(input), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const issues = (scenario) => run('check_tray_pins(JSON.parse(STDIN.read))', scenario);
const item = (id, extra = {}) => ({ id, type: 'notes', name: id, trayPinned: true, ...extra });

test('the Ruby cap matches inventory.js', { skip }, () => {
    const js = readFileSync(join(root, 'public/break_escape/js/systems/inventory.js'), 'utf8');
    assert.equal(run('TRAY_MAX_ITEM_PINS'), Number(js.match(/export const TRAY_MAX_ITEM_PINS = (\d+);/)[1]));
});

test('one or two pinned items, false, or none: no issues', { skip }, () => {
    assert.deepEqual(issues({ startItemsInInventory: [item('laptop', { type: 'laptop' })] }), []);
    assert.deepEqual(issues({ startItemsInInventory: [item('a'), item('b'), item('c', { trayPinned: false })] }), []);
    assert.deepEqual(issues({ startItemsInInventory: [{ id: 'x', type: 'notes' }] }), []);
});

test('the same item listed in each role counts once', { skip }, () => {
    const roles = [1, 2, 3].map(() => ({ items: [item('kit')] }));
    assert.deepEqual(issues({ playerRoles: roles, startItemsInInventory: [item('laptop')] }), []);
});

test('three pinned items warn; a non-boolean is an error; a phone is pinned anyway', { skip }, () => {
    const out = issues({ startItemsInInventory: [item('a'), item('b'), item('c'), item('p', { type: 'phone' }), item('d', { trayPinned: 'yes' })] });
    assert.ok(out.some(s => s.startsWith('⚠️') && s.includes('3 items have trayPinned')), out.join('\n'));
    assert.ok(out.some(s => s.startsWith('❌') && s.includes("'d': trayPinned must be true or false")), out.join('\n'));
    assert.ok(out.some(s => s.includes("'p': a phone is always pinned")), out.join('\n'));
});
