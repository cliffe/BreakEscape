// DL53: every social.deduction.quests `item` must be obtainable by the player (the hand-in checks the inventory).
// Runs the validator on the eh_lodge scenario as it is, with one quest item renamed to something nothing provides,
// with the item key dropped (a talk quest), and on the commit before the lodge items existed (8146d5b575).
// Run with: node test/js/validator-quest-items.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';

function validate(erbText, inkAppend = null) {
    const dir = mkdtempSync(join(tmpdir(), 'dl53-'));
    cpSync(join(root, 'scenarios/eh_lodge'), join(dir, 'eh_lodge'), { recursive: true });
    const file = join(dir, 'eh_lodge', 'scenario.json.erb');
    if (inkAppend) {
        // The validator reads ink from the repo root, so the probe copy lives in gitignored tmp/ and Wrona's storyPath points at it.
        mkdirSync(join(root, 'tmp', 'dl53_probe'), { recursive: true });
        writeFileSync(join(root, 'tmp', 'dl53_probe', 'wrona_probe.ink'), readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_wrona.ink'), 'utf8') + inkAppend);
        erbText = erbText.replace('scenarios/eh_lodge/ink/ded_l_wrona.json', 'tmp/dl53_probe/wrona_probe.json');
    }
    writeFileSync(file, erbText);
    const r = spawnSync('ruby', [join(root, 'scripts/validate_scenario.rb'), file], { encoding: 'utf8', cwd: root, env: { ...process.env, LANG: 'C.UTF-8' } });
    return (r.stdout + r.stderr).split('\n').filter((l) => l.includes('DL53'));
}
const current = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');

test('eh_lodge: every quest item has a source (no DL53)', { skip }, () => {
    assert.deepEqual(validate(current), []);
});

test('a quest item nothing provides raises DL53', { skip }, () => {
    assert.ok(current.includes('"item": "lodge_q_tide"'));
    const hits = validate(current.replace('"item": "lodge_q_tide"', '"item": "lodge_q_nowhere"'));
    assert.equal(hits.length, 1);
    assert.match(hits[0], /ded_l_wrona.*lodge_q_nowhere/);
});

test('a quest with no item is a talk quest (no DL53)', { skip }, () => {
    assert.deepEqual(validate(current.replace(/\n\s*"item": "lodge_q_tide",/, '')), []);
});

test('the commit before the fix (8146d5b575) is caught: five member items had no source', { skip }, () => {
    const g = spawnSync('git', ['show', '8146d5b575:scenarios/eh_lodge/scenario.json.erb'], { encoding: 'utf8', cwd: root, maxBuffer: 1 << 26 });
    if (g.status !== 0) return; // a clone without that commit
    const hits = validate(g.stdout);
    for (const item of ['lodge_q_slides', 'lodge_q_stick', 'lodge_q_trace', 'lodge_q_tide', 'lodge_q_phone']) {
        assert.ok(hits.some((h) => h.includes(item)), `no DL53 for ${item}`);
    }
});

// PQ S8 m5: ink comments grant nothing, and a `dispenses` container's contents count as a source.
test('a #give_item inside an ink comment is not a source (DL53 still fires)', { skip }, () => {
    const swapped = current.replace('"item": "lodge_q_tide"', '"item": "lodge_q_inkonly"');
    assert.equal(validate(swapped, '\n// #give_item:lamp:lodge_q_inkonly\n/* #give_item:lamp:lodge_q_inkonly */\n').length, 1);
    assert.deepEqual(validate(swapped, '\n=== s8_probe ===\nA line. #give_item:lamp:lodge_q_inkonly\n-> DONE\n'), []);
});

test('a dispenses container makes its contents a source', { skip }, () => {
    const marker = '"requires": "1951",';
    const tideItem = '"id": "lodge_q_tide",\n              "name": "Tide table",\n              "takeable": true,';
    assert.ok(current.includes(marker) && current.includes(tideItem));
    const notTakeable = current.replace(tideItem, tideItem.replace('"takeable": true', '"takeable": false'));
    assert.equal(validate(notTakeable).length, 1, 'untakeable and not dispensed: no source');
    assert.deepEqual(validate(notTakeable.replace(marker, `${marker} "dispenses": true,`)), []);
});

// PQ S8 R1 m5: a trailing `// ...` on a code line and an ink `TODO:` line are comments too.
test('a #give_item after a trailing // or on a TODO: line is not a source (DL53 still fires)', { skip }, () => {
    const swapped = current.replace('"item": "lodge_q_tide"', '"item": "lodge_q_inkonly"');
    assert.equal(validate(swapped, '\n=== s8_probe ===\nA line. // #give_item:lamp:lodge_q_inkonly\n-> DONE\n').length, 1);
    assert.equal(validate(swapped, '\n=== s8_probe2 ===\nTODO: #give_item:lamp:lodge_q_inkonly\nA line.\n-> DONE\n').length, 1);
});
