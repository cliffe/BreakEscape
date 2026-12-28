// eh_lodge: the 50 and 70 tide marks each do something every room sees (a dip of every room's lights) besides the toasts,
// once, never after the finale. Run with: node test/js/eh-lodge-tide-marks.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);

test('the doom marks stay at 50, 70 and 100', () => {
    assert.deepEqual(sc.doom.thresholds.map((t) => [t.id, t.at]), [['stirs', 50], ['robes', 70], ['rite', 100]]);
});

for (const id of ['stirs', 'robes']) {
    test(`${id}: one trigger, once, silent after the finale, dims every room and sends a text`, () => {
        const ts = sc.triggers.filter((t) => t.on === 'doom_threshold' && t.where && t.where.id === id);
        assert.equal(ts.length, 1);
        const [t] = ts;
        assert.equal(t.once, true);
        assert.match(t.condition, /pq_finale !== true/);
        const dip = t.actions.find((a) => a.type === 'lighting_dip');
        assert.ok(dip, 'a lighting_dip');
        assert.ok(dip.level >= 0.2 && dip.level <= 1 && dip.ms > 0);
        assert.ok(!('inRooms' in dip), 'every room');
        assert.ok(t.actions.some((a) => a.type === 'hint' && a.message));
    });
}
