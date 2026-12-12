// m08 M8-1: the server-room breach tips the mole off after a delay, through the existing
// tip-off and tidy machinery. Renders the real scenario ERB and pins the wiring.
// Run with: bin/test-js test/js/m08-breach-tipoff.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const scenario = skip ? null : render();
const npcs = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') { if (o.npcType && Array.isArray(o.eventMappings)) npcs.push(o); Object.values(o).forEach(walk); }
};
if (scenario) walk(scenario);
const owner = () => npcs.filter((n) => n.eventMappings.some((m) => (m.setGlobal && m.setGlobal.tipoff_source === 'breach')));

test('exactly one NPC holds the breach tip-off mapping, and it is last in its list', { skip }, () => {
    const hosts = owner();
    assert.equal(hosts.length, 1);
    const list = hosts[0].eventMappings;
    const last = list[list.length - 1];
    assert.equal(last.setGlobal.tipoff_source, 'breach');
    assert.equal(list.filter((m) => m.setGlobal?.tipoff_source === 'breach').length, 1);
});

test('the breach mapping fires on the server-room entry latch, after a delay, and only on the quiet path', { skip }, () => {
    const m = owner()[0].eventMappings.at(-1);
    assert.equal(m.eventPattern, 'global_variable_changed:server_room_entered');
    assert.ok(m.delayMs >= 60000, 'a visible delay, long enough to reach the locker');
    assert.equal(m.onceOnly, true);
    assert.equal(m.setGlobal.nightshade_tipped_off, true);
    for (const term of ['mole_identified !== true', 'nightshade_tipped_off !== true', 'found_go_bag !== true',
        'found_architect_comms_local !== true', 'found_deep_state_manual !== true', 'nightshade_ko !== true']) {
        assert.ok(m.condition.includes(term), term);
    }
    assert.ok(m.sendTimedMessage.message.includes('ATHENA'));
});

test('the tidy the breach feeds is still wired: every tidy room latch needs nightshade_tipped_off', { skip }, () => {
    const athena = npcs.find((n) => n.id === 'receptionist_ai');
    const tidy = athena.eventMappings.filter((x) => x.setGlobal?.nightshade_tidied === true);
    assert.ok(tidy.length >= 7);
    for (const t of tidy) assert.ok(t.condition.includes('nightshade_tipped_off === true'));
});
