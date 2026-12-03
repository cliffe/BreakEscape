// eh_lodge delta review R1: the vestry reader log's places, and the handler's favour line against the declared globals.
// Run with: bin/test-js test/js/lodge-delta-r1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8' });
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

test('handler favour line: every VAR it reads is a declared false global, one per favour suspect, and the compile is current', () => {
    const favours = Object.keys(sc.social.deduction.favours);
    assert.equal(favours.length, 5);
    for (const s of favours) {
        assert.equal(sc.globalVariables[`deduction_favour_${s}`], false, `${s} declared in the scenario`);
        assert.match(ink, new RegExp(`^VAR deduction_favour_${s} = false$`, 'm'), `${s} declared in the ink`);
    }
    const cond = ink.match(/^\{ not favour_warned and \(([^)]*)\):$/m);
    assert.ok(cond, 'the favour line condition');
    assert.deepEqual(cond[1].split(' or ').sort(), favours.map((s) => `deduction_favour_${s}`).sort());
    assert.match(ink, /^VAR favour_warned = false$/m);
    const compiled = readFileSync(`${inkPath}.json`, 'utf8');
    assert.ok(compiled.includes('favour_warned'), 'ded_l_handler.json was recompiled with the favour line');
    for (const s of favours) assert.ok(compiled.includes(`deduction_favour_${s}`), s);
});
