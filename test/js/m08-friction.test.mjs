// m08 friction fixes: USB decode feedback (decodeWatch + two HaX texts, appended last) and the
// fate choice's way back to the questions. Renders the real scenario ERB.
// Run with: bin/test-js test/js/m08-friction.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const scenario = skip ? null : render();
const objects = [];
const npcs = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
        if (o.type === 'workstation') objects.push(o);
        if (o.npcType && Array.isArray(o.eventMappings)) npcs.push(o);
        Object.values(o).forEach(walk);
    }
};
if (scenario) walk(scenario);

test('the CyberChef station is takeable and watches for the decoded drop sender', { skip }, () => {
    const ws = objects.filter((o) => o.id === 'cyberchef_workstation');
    assert.equal(ws.length, 1);
    assert.equal(ws[0].takeable, true, 'decodeWatch only reads workstations held in the inventory');
    assert.deepEqual(ws[0].decodeWatch, [{ contains: 'deep_state_drop', setVariable: 'usb_decoded' }]);
    assert.equal(scenario.globalVariables.usb_decoded, false);
});

// Offsets count from the end: the five m08 fixes v2 mappings and the seven v3 texts are appended after everything here.
test('HaX answers a decode once, with the next step, in the two mappings before the two blind-fix texts', { skip }, () => {
    const hax = npcs.find((n) => n.id === 'agent_0x99');
    const last = hax.eventMappings.slice(-47, -45);
    for (const m of last) {
        assert.equal(m.eventPattern, 'global_variable_changed:usb_decoded');
        assert.equal(m.onceOnly, true);
        assert.ok(m.sendTimedMessage && m.sendTimedMessage.message);
    }
    assert.match(last[0].condition, /nightshade_print_lifted !== true/);
    assert.match(last[1].condition, /nightshade_print_lifted === true/);
    assert.match(last[0].sendTimedMessage.message, /print on the casing/);
    assert.match(last[1].sendTimedMessage.message, /tell the Director/);
});

test('the analyst bark on entering operations_floor starts at least 2 s after Julian\'s bubble ends', { skip }, () => {
    const pick = (id, re) => npcs.find((n) => n.id === id).eventMappings
        .find((m) => m.eventPattern === 'room_entered:operations_floor' && re.test(m.bark || ''));
    const julian = pick('julian_sallow', /Relief watch/);
    const analyst = pick('background_analyst', /Nobody's said/);
    // bark-lifetime.js: 3000 ms notice + 300 ms per word, floor 5 s
    const words = julian.bark.trim().split(/\s+/).length;
    const julianEnds = julian.delayMs + Math.max(5000, 3000 + words * 300);
    assert.ok(analyst.delayMs >= julianEnds + 2000,
        `analyst ${analyst.delayMs} ms must be >= ${julianEnds + 2000} ms`);
});

test('the fate choice offers a way back to the questions until the coordinates are known', () => {
    const ink = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_nightshade_confrontation.ink'), 'utf8');
    assert.match(ink, /\+ \{ not tomb_gamma_location_known \} \[Wait\. There are things I haven't asked him yet\.\]/);
    const compiled = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_nightshade_confrontation.json'), 'utf8');
    assert.ok(compiled.includes("Wait. There are things I haven't asked him yet."));
    assert.ok(compiled.includes('goes into the cell with him'));
});
