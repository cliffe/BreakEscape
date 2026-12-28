// scripts/validate_tray_pins.rb check_tray_pins: "trayPinned" is a boolean, does nothing on a kit
// item (it has its own place), and more than two pinned items get a warning (the bag keeps two).
// Run with: node test/js/validator-tray-pins.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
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

const model = await import(pathToFileURL(join(root, 'public/break_escape/js/ui/inventory-bag-model.js')).href);

test('the Ruby cap matches the bag', { skip }, () => {
    assert.equal(run('TRAY_MAX_ITEM_PINS'), model.MAX_PINS);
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

test('three pinned items warn; a non-boolean is an error; a phone is in the kit', { skip }, () => {
    const out = issues({ startItemsInInventory: [item('a'), item('b'), item('c'), item('p', { type: 'phone' }), item('d', { trayPinned: 'yes' })] });
    assert.ok(out.some(s => s.startsWith('⚠️') && s.includes('3 items have trayPinned')), out.join('\n'));
    assert.ok(out.some(s => s.startsWith('❌') && s.includes("'d': trayPinned must be true or false")), out.join('\n'));
    assert.ok(out.some(s => s.includes("'p': a phone already has a place in the kit")), out.join('\n'));
});

test('every kit item warns and takes none of the two pins, matching the bag', { skip }, () => {
    const kit = [
        { type: 'notepad' }, { type: 'phone' }, { type: 'key_ring' }, { type: 'revolver' },
        { type: 'laptop', laptopDesktop: true },
        { type: 'case-file', minigameData: { mode: 'deduction' } },
    ].map((d, i) => item(`kit${i}`, d));
    for (const d of kit) assert.notEqual(model.kitKind(d), null, d.type);
    // a key is not kit to the bag: it is put on the key ring as it is taken
    const out = issues({ startItemsInInventory: [...kit, item('k', { type: 'key' }), item('a'), item('b')] });
    assert.equal(out.length, kit.length + 1, out.join('\n'));
    assert.ok(out.every(s => s.includes('already has a place in the kit')), out.join('\n'));
});

test('a laptop without laptopDesktop and a plain case file can be pinned', { skip }, () => {
    const data = [item('l', { type: 'laptop' }), item('c', { type: 'case-file' })];
    for (const d of data) assert.equal(model.kitKind(d), null, d.type);
    assert.deepEqual(issues({ startItemsInInventory: data }), []);
});
