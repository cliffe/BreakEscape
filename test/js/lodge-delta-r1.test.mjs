// eh_lodge delta review R1: the vestry reader log's places, and the favour warning against the declared globals.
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

test('vestry reader log: rows are located at the vestry door (not the log object), the source admits the vestry room', () => {
    const src = sc.logSources.vestry_reader;
    assert.deepEqual(src.where, { rooms: ['lodge_vestry'] });
    assert.ok(sc.rooms.lodge_vestry, 'the vestry room exists');
    assert.ok(src.seedRows.length >= 2);
    for (const row of src.seedRows) assert.deepEqual(row.where, { kind: 'door', id: 'lodge_vestry' }, row.id);
    // the anomaly the minigame asks for is still a row of this source
    const log = Object.values(sc.rooms).flatMap((rm) => rm.objects || []).find((o) => o.id === 'lodge_vestry_reader');
    assert.equal(log.minigameData.logSource, 'vestry_reader');
    assert.ok(src.seedRows.some((row) => row.id === log.minigameData.anomaly.rowId));
});

test('favour warning: shown at the first favour ask of the evening only (F2), identical in all five; the handler no longer says it after the fact', () => {
    const favours = Object.keys(sc.social.deduction.favours);
    assert.equal(favours.length, 5);
    assert.equal(sc.globalVariables.lodge_favour_warned, false, 'lodge_favour_warned declared false in the scenario');
    const warning = 'Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.';
    const bodies = [];
    for (const s of favours) {
        assert.equal(sc.globalVariables[`deduction_favour_${s}`], false, `${s} declared in the scenario`);
        const src = readFileSync(join(root, `scenarios/eh_lodge/ink/${s}.ink`), 'utf8');
        assert.match(src, /^VAR lodge_favour_warned = false\b/m, `${s} declares the shared global`);
        const short = s.replace(/^ded_l_/, '');
        const knot = src.match(new RegExp(`^=== ${short}_favour_ask ===\\n([\\s\\S]*?)^-> hub\\.topics$`, 'm'));
        assert.ok(knot, `${s} favour ask knot`);
        // F2: the warning reads the shared global before the write sets it, so only the first ask of the evening shows it
        const line = knot[1].match(/^\{ not lodge_favour_warned:\n    (Narrator: .*)\n\}\n~ lodge_favour_warned = true$/m);
        assert.ok(line, `${s}: the warning is gated on lodge_favour_warned, then the global is set`);
        bodies.push(line[1]);
        assert.ok(!/goes on your board/.test(src), `${s}: the tip goes in the notes, not the board`);
        const compiled = readFileSync(join(root, `scenarios/eh_lodge/ink/${s}.json`), 'utf8');
        assert.ok(compiled.includes('lodge_favour_warned'), `${s}.json was recompiled with the warning`);
    }
    assert.ok(bodies.every((b) => b === warning), 'the same warning in all five, naming nobody');
    assert.ok(!/one more robe waiting below|weighs below/.test(ink), 'the handler hub no longer repeats the warning after a favour');
    assert.ok(!/^VAR favour_warned\b/m.test(ink));
});

test('C8: the hub offers no plain reading, and the tips point at the key on the board, not the profiles', () => {
    const choices = ink.slice(ink.indexOf('= choices'), ink.indexOf('=== hub_wait ==='));
    assert.ok(!/plainly|plain_read|lodge_hint_taken/.test(choices), 'no plain-reading choice on the hub');
    const tips = ink.slice(ink.indexOf('=== tips ==='), ink.indexOf('=== kit_menu ==='));
    assert.match(tips, /Read the key on the board closely\./);
    assert.match(tips, /Hold each of them up against the key\./);
    assert.ok(!/profiles/.test(tips), 'the tips no longer send the player to profile prose');
});
