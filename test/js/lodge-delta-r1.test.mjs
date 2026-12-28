// eh_lodge delta review R1: the vestry reader's log, and (PQ 7e) that the favour warning is gone.
// Run with: bin/test-js test/js/lodge-delta-r1.test.mjs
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
const inkPath = join(root, 'scenarios/eh_lodge/ink/ded_l_handler');
const ink = readFileSync(`${inkPath}.ink`, 'utf8');

test('vestry reader: it opens the one door log, which admits the vestry room', () => {
    assert.ok(sc.rooms.lodge_vestry, 'the vestry room exists');
    const reader = Object.values(sc.rooms).flatMap((rm) => rm.objects || []).find((o) => o.id === 'lodge_vestry_reader');
    assert.equal(reader.minigameData.logSource, 'lodge_door_log');
    assert.ok(sc.logSources.lodge_door_log.where.rooms.includes('lodge_vestry'));
    assert.ok(sc.logSources.lodge_door_log.events.length >= 1, 'it has something to list');
});

test('favours are gone (PQ 7e): no favours config, no warning global, no favour knot or warning line in any member ink', () => {
    assert.equal(sc.social.deduction.favours, undefined);
    assert.equal(sc.globalVariables.lodge_favour_warned, undefined);
    for (const s of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        assert.equal(sc.globalVariables[`deduction_favour_ded_l_${s}`], undefined, s);
        const src = readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.ink`), 'utf8');
        assert.ok(!new RegExp(`^=== ${s}_favour_`, 'm').test(src), `${s}: no favour knot`);
        assert.ok(!/lodge_favour_warned|A warning, before you handed it over/.test(src), `${s}: no favour warning`);
    }
    assert.ok(!/one more robe waiting below|weighs below/.test(ink), 'the handler hub no longer repeats a warning after a favour');
});

test('C8: the hub offers no plain reading, and the tips point at the key on the board, not the profiles', () => {
    const choices = ink.slice(ink.indexOf('= choices'), ink.indexOf('=== hub_wait ==='));
    assert.ok(!/plainly|plain_read|lodge_hint_taken/.test(choices), 'no plain-reading choice on the hub');
    const tips = ink.slice(ink.indexOf('=== tips ==='), ink.indexOf('=== kit_menu ==='));
    assert.match(tips, /Read the key on the board closely\./);
    assert.match(tips, /Hold each of them up against the key\./);
    assert.ok(!/profiles/.test(tips), 'the tips no longer send the player to profile prose');
});
