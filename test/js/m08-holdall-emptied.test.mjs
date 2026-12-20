// m08 M8-1 (a): after the tidy the holdall stays in locker 0x47 but reads as emptied, and the
// board says so. Containers cannot drop an item on a global, so the pin is on the text.
// Run with: bin/test-js test/js/m08-holdall-emptied.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
const found = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') { if (o.id === 'nightshade_go_bag') found.push(o); Object.values(o).forEach(walk); }
};
if (scenario) walk(scenario);

test('holdall reads as emptied after the tidy', { skip }, () => {
    assert.equal(found.length, 1);
    const bag = found[0];
    const text = bag.textVariants.find((v) => v.condition === 'globalVars.nightshade_tidied').value;
    assert.match(text, /unzipped and empty/);
    assert.doesNotMatch(text, /stood until tonight|somewhere you will not find/);
    const early = bag.textVariants.find((v) => v.condition === 'globalVars.nightshade_tidied && !globalVars.mole_identified').value;
    assert.match(early, /unzipped and empty/);
    assert.doesNotMatch(early, /passport|ticket|clothes/i);
    assert.ok(bag.textVariants.indexOf(bag.textVariants.find((v) => v.value === early)) < bag.textVariants.findIndex((v) => v.condition === 'globalVars.nightshade_tidied'));
    const obs = bag.observationVariants.find((v) => v.condition === 'globalVars.nightshade_tidied').value;
    assert.match(obs, /empty/);
    assert.deepEqual(bag.onRead, { setVariable: { found_go_bag: true } });
});

test('the board line for the emptied bag keys off found_go_bag with the tidy', { skip }, () => {
    const lines = JSON.stringify(scenario).match(/\{[^{}]*GO-BAG: Emptied[^{}]*\}/);
    assert.ok(lines, 'board line present');
    assert.match(lines[0], /found_go_bag && globalVars\.nightshade_tidied/);
    assert.ok(!JSON.stringify(scenario).includes('Gone from his locker'));
});

test('the tidy never latches once the bag is read, so found_go_bag with the tidy means the emptied read', { skip }, () => {
    const maps = [];
    const w = (o) => { if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === 'object') { if (o.setGlobal && o.setGlobal.nightshade_tidied === true) maps.push(o); Object.values(o).forEach(w); } };
    w(scenario);
    assert.ok(maps.length >= 7);
    for (const m of maps) assert.match(m.condition, /found_go_bag !== true/);
});
