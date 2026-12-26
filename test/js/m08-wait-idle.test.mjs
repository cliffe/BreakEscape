// m08: story texts that can land mid-puzzle carry waitUntilIdle; every text in a
// flagged sequence is flagged so delivery order cannot invert. Renders the real
// scenario ERB the way the other test/js/m08-*.test.mjs files do.
// Run with: node --test test/js/m08-wait-idle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const scenario = skip ? null : render();
const npcs = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
        if (o.npcType && Array.isArray(o.eventMappings)) npcs.push(o);
        Object.values(o).forEach(walk);
    }
};
if (scenario) walk(scenario);
const hax = () => npcs.find((n) => n.id === 'agent_0x99' && n.npcType === 'phone');

// Mapping indices on HaX's phone NPC. The server keys mappings by index, so
// these stay put unless a mapping is inserted (which this mission forbids).
const FLAGGED = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 59, 60, 61, 62, 63, 64, 65,
    70, 74, 78, 79, 80, 81, 83, 84, 85, 86, 87, 88, 89, 96, 97, 115, 116, 117,
    118, 119, 121, 122, 123, 124, 130, 131, 132, 133, 138, 139, 144, 145, 147, 148, 149,
    151, // m08 fixes v2: the locker-source tidy text
    155, 156, 157, 158, 159, 160, 161 // m08 fixes v3: the chain texts and the print result
];

// Bursts that can co-fire or follow within a few seconds of the same step.
const SEQUENCES = [
    [4, 5, 6, 7, 8, 9, 10, 11, 117],
    [17, 130],
    [19, 131],
    [18, 132],
    [20, 133],
    [62, 124],
    [115, 116]
];

test('each flagged m08 story text has waitUntilIdle: true', { skip }, () => {
    const maps = hax().eventMappings;
    assert.equal(maps.length, 162, 'HaX mapping count (index key)');
    // m08 fixes v2: 150 and 152-154 are state-only mappings, with no text to flag
    for (const i of [150, 152, 153, 154]) assert.equal(maps[i].sendTimedMessage, undefined, `mapping ${i}`);
    for (const i of FLAGGED) {
        const stm = maps[i] && maps[i].sendTimedMessage;
        assert.ok(stm, `mapping ${i} has sendTimedMessage`);
        assert.equal(stm.waitUntilIdle, true, `mapping ${i}: ${stm.message.slice(0, 48)}`);
    }
});

test('every text in each flagged sequence is flagged', { skip }, () => {
    const maps = hax().eventMappings;
    for (const seq of SEQUENCES) {
        const flags = seq.map((i) => maps[i].sendTimedMessage.waitUntilIdle === true);
        assert.ok(flags.every(Boolean), `sequence ${seq.join(',')} flags=${flags.join(',')}`);
        assert.ok(seq.every((i) => FLAGGED.includes(i)), `sequence ${seq.join(',')} listed as flagged`);
    }
});

test('countdown warnings, combat barks and the withdrawn mapping stay unflagged', { skip }, () => {
    const maps = hax().eventMappings;
    const unflagged = [34, 35, 36, 39, 40, 43, 44, 47, 48, 49, 50, 51, 52, 55, 56, 57, 58,
        82, 98, 111, 112, 120, 125, 127, 128, 129, 136, 137, 142, 143];
    for (const i of unflagged) {
        const stm = maps[i] && maps[i].sendTimedMessage;
        assert.ok(stm, `mapping ${i} has sendTimedMessage`);
        assert.notEqual(stm.waitUntilIdle, true, `mapping ${i} stays on time`);
    }
});
