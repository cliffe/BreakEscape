// scripts/validate_scenario.rb: a carried item whose type has only numbered pictures (bag1.png, no bag.png) shows a broken
// inventory slot unless it names a sprite that exists; the validator warns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function spriteErrors(objects) {
    const dir = mkdtempSync(join(tmpdir(), 'validator-tray-sprite-'));
    try {
        const file = join(dir, 'scenario.json');
        writeFileSync(file, JSON.stringify({
            scenario_brief: 'x', startRoom: 'office',
            rooms: { office: { type: 'room_office', connections: {}, objects } }
        }));
        const r = rubySync([join(root, 'scripts/validate_scenario.rb'), file, '--skip-ink', '--no-graph'],
            { encoding: 'utf8', cwd: root, env: { ...process.env, LANG: 'C.UTF-8' } });
        return `${r.stdout}\n${r.stderr}`.split('\n').filter(l => l.includes('inventory slot'));
    } finally { rmSync(dir, { recursive: true, force: true }); }
}
const bag = { type: 'bag', id: 'b1', name: 'Bag', takeable: true };

test('validator: a takeable bag with no sprite warns about its inventory slot', { skip }, () => {
    const w = spriteErrors([bag]);
    assert.equal(w.length, 1, w.join('\n'));
    assert.match(w[0], /assets\/objects\/bag\.png/);
});

test('validator: a takeable bag with an existing sprite does not warn', { skip }, () => {
    assert.deepEqual(spriteErrors([{ ...bag, sprite: 'bag2' }]), []);
});

test('validator: a bag that is not takeable does not warn', { skip }, () => {
    assert.deepEqual(spriteErrors([{ ...bag, takeable: false }]), []);
});
