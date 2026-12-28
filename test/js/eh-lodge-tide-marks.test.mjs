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

// The heard cue at 70: the sea music from outside comes indoors and stays until the finale's own music.
const rows = sc.music.events;
function plays(trigger, g, playing = null) {
    const window = { MusicController: { getState: () => ({ playlist: playing }) }, currentPlayerRoom: 'lodge_bar' };
    return rows.filter((e) => e.trigger === trigger && e.playlist)
        .filter((e) => !e.condition || new Function('globalVars', 'window', 'value', `return (${e.condition});`)(g, window, true))
        .map((e) => e.playlist);
}
const FINALE = ['doom_threshold_rite', 'pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale'];

test('robes: the indoor music gives way to the sea music, but the finale\'s music and a closed case are left alone', () => {
    const g = { lodge_inside: true, doom_threshold_robes: true };
    assert.deepEqual(plays('doom_threshold:robes', g, 'eh'), ['eh_sea']);
    assert.deepEqual(plays('doom_threshold:robes', g, 'eh_threat'), []);
    assert.deepEqual(plays('doom_threshold:robes', { ...g, lodge_gone_below: true }, 'eh'), []);
    assert.deepEqual(plays('doom_threshold:robes', { ...g, deduction_closed: true }, 'eh'), []);
    assert.deepEqual(plays('doom_threshold:rite', g, 'eh_sea'), ['eh_threat']);
});

test('a reload plays exactly one list at every point of the evening', () => {
    const flags = ['lodge_inside', 'doom_threshold_robes', ...FINALE, 'deduction_closed', 'lodge_gone_below', 'lodge_dreamer_down'];
    for (let n = 0; n < 2 ** flags.length; n++) {
        const g = Object.fromEntries(flags.map((f, i) => [f, !!(n >> i & 1)]));
        if (!g.lodge_inside && (g.lodge_gone_below || g.lodge_dreamer_down)) continue;
        if (g.lodge_dreamer_down && !g.lodge_gone_below) continue;
        assert.equal(plays('game_loaded', g).length, 1, JSON.stringify(g));
    }
    const at70 = { lodge_inside: true, doom_threshold_robes: true };
    assert.deepEqual(plays('game_loaded', at70), ['eh_sea']);
    for (const f of FINALE) assert.deepEqual(plays('game_loaded', { ...at70, [f]: true }), ['eh_threat']);
});
