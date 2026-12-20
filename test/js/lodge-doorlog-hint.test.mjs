// The eh_lodge door log's RFID reader carries its own neutral lockedHint, so the engine's generic
// badge-copy cue (RFID_READER_CUE) is not shown there and the copy trick is not given away.
// Run with: bin/test-js test/js/lodge-doorlog-hint.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const rendered = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: erb, encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const scenario = JSON.parse(rendered.stdout);
const { getLockedHint, rfidReaderCue, RFID_READER_CUE } = await import(join(root, 'public/break_escape/js/utils/locked-hint.js'));

const door = Object.values(scenario.rooms).flatMap((r) => r.objects || []).filter((o) => o.id === 'lodge_door_log');

test('the door-log reader is one RFID lockable with its own plain lockedHint', () => {
    assert.equal(door.length, 1);
    assert.equal(door[0].lockType, 'rfid');
    const hint = door[0].lockedHint;
    assert.equal(typeof hint, 'string');
    assert.ok(hint.length > 0);
    assert.doesNotMatch(hint, /copy|clone|badge/i);
});

test('the engine uses it in place of the generic cue (sprite shape: scenarioData)', () => {
    const sprite = { scenarioData: door[0] };
    assert.equal(getLockedHint(sprite), door[0].lockedHint);
    assert.equal(rfidReaderCue(sprite), door[0].lockedHint);
    assert.notEqual(rfidReaderCue(sprite), RFID_READER_CUE);
});
