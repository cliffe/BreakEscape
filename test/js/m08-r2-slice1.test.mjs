// m08 R2 slice 1: ATHENA tell wording and gates, four-minute texts, KO skip, 45 s latch.
// Run with: node test/js/m08-r2-slice1.test.mjs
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
const npc = (id) => npcs.find((n) => n.id === id);
const words = (s) => s.trim().split(/\s+/).length;

test('ATHENA tell names a planning-access account, not a terminal or a person', { skip }, () => {
    const bark = npc('receptionist_ai').eventMappings.find((m) => m.bark && /courtesy notice/.test(m.bark));
    assert.ok(bark, 'ATHENA tell mapping');
    assert.equal(bark.bark, 'Agent, a courtesy notice. Your server-room entry has been read from a planning-access account.');
    assert.doesNotMatch(bark.bark, /terminal 03|Nightshade|Vector|Phantom/i);
    for (const term of ['route_log_requested === true', 'mole_identified !== true', 'route_log_pulled !== true', 'nightshade_tipped_off !== true']) {
        assert.ok(bark.condition.includes(term), term);
    }
});

test('four-minute texts say he acts, locker text is under 30 words', { skip }, () => {
    const hax = npc('agent_0x99');
    const server = hax.eventMappings.find((m) => m.setGlobal?.breach_logged === true && m.sendTimedMessage);
    const locker = hax.eventMappings.find((m) => m.eventPattern === 'global_variable_changed:locker_seen_picked' && /four minutes/.test(m.sendTimedMessage?.message || ''));
    assert.match(server.sendTimedMessage.message, /before he acts on it/);
    // m08 fixes v2: the text names the picking; the warning gives no other wording
    assert.equal(locker.sendTimedMessage.message, "He saw you picking the lockers. He'll talk, and then the mole starts clearing up. You've about four minutes.");
    assert.doesNotMatch(server.sendTimedMessage.message, /before he notices/);
    assert.doesNotMatch(locker.sendTimedMessage.message, /hears|notices/);
    assert.ok(words(locker.sendTimedMessage.message) < 30, locker.sendTimedMessage.message);
    assert.ok(words(server.sendTimedMessage.message) <= 30, server.sendTimedMessage.message);
});

test('KO-before-he-spoke text skips once the debrief starts', { skip }, () => {
    const m = npc('agent_0x99').eventMappings.find((x) => x.sendTimedMessage?.message?.includes("before he'd say his piece"));
    assert.equal(m.sendTimedMessage.skipIfGlobal, 'start_debrief_cutscene');
});

test('45 s tell latch fires during a minigame', { skip }, () => {
    const m = npc('agent_0x99').eventMappings.find((x) => x.setGlobal?.route_log_requested === true);
    assert.equal(m.delayMs, 45000);
    assert.equal(m.fireDuringMinigame, true);
});
