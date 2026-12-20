// m08 credits: Montana is only named when the player learned the location (the knocked-out-before-
// the-fate route ends without tomb_gamma_location_known). Renders the real scenario ERB.
// Run with: node --test test/js/m08-credits-tomb-gamma.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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

test('ticker never names Montana; summary rows name it only on the location-known condition', { skip }, () => {
    const s = render();
    assert.ok(s.creditsOverlay.ticker.some((t) => /TOMB GAMMA/.test(t)));
    assert.ok(!s.creditsOverlay.ticker.some((t) => /MONTANA/i.test(t)), 'ticker has no Montana');
    const all = [];
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.text === 'string' && /Montana/.test(o.text) && /^(THE ARCHITECT|TOMB GAMMA)/.test(o.text)) all.push(o); Object.values(o).forEach(walk); } };
    walk(s);
    assert.ok(all.length >= 2, `rows naming Montana: ${all.length}`);
    for (const r of all) assert.equal(r.condition, 'globalVars.tomb_gamma_location_known', r.text);
});

test('M8-4 (a): lock_in gives the location only to the leash; an unasked arrest hears the withheld lines', () => {
    const ink = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_nightshade_confrontation.ink'), 'utf8');
    const lockIn = ink.split('=== lock_in ===')[1].split('===')[0];
    assert.match(lockIn, /nightshade_triple_agent and not tomb_gamma_location_known/);
    const after = ink.split('=== aftermath ===')[1].split('===')[0];
    assert.match(after, /nightshade_arrested and not tomb_gamma_location_known:\s*-> gamma_withheld ->/);
    // the only place the arrest route learns the location is the asked hub question
    assert.equal((ink.match(/~ tomb_gamma_location_known = true/g) || []).length, 2);
    // m09 reads both values
    const m09 = readFileSync(join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb'), 'utf8');
    assert.match(m09, /!globalVars\.m08_tomb_gamma_location_known/);
    assert.match(m09, /&& globalVars\.m08_tomb_gamma_location_known/);
});
