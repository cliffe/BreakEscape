// m08 M8-1: the server-room breach tips the mole off after a delay, through the existing
// tip-off and tidy machinery. Renders the real scenario ERB and pins the wiring.
// Run with: bin/test-js test/js/m08-breach-tipoff.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
const npcs = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') { if (o.npcType && Array.isArray(o.eventMappings)) npcs.push(o); Object.values(o).forEach(walk); }
};
if (scenario) walk(scenario);
const owner = () => npcs.filter((n) => n.eventMappings.some((m) => (m.setGlobal && m.setGlobal.tipoff_source === 'breach')));

// The office-life delta (office_life/DELTA_PLAN.md 4.1, 4.2) appended fourteen mappings after the
// locker-breach timer (new mappings go last, so no index shifts). "The tail" below means the list without them.
const DELTA_TAIL = 61; // seven m08 fixes v3 texts (six chain texts, one print result), five m08 fixes v2 mappings (two locker, three name_the_mole backstops), three audit-read texts, fourteen delta mappings, the two usb_decoded texts (m08-friction), the two blind-fix HaX texts (flag4 pointer, go-bag note), five PX fix 1 mappings (M3 tidy text, M4 route-log text, three M5 KO texts), two PX R1 n4 next-step texts, three PX R2 mappings (45 s tell latch, clean-route clock-out text, same-clock locker text), one PX R3 mapping (same-clock server-room text), four R2 slice 2 texts (m5 way-in x2, m23 safe x2), twelve PX lift texts
const tailless = (m) => m.slice(0, m.length - DELTA_TAIL);

test('exactly one NPC holds the breach tip-off mapping, and the warning and the timer sit just before the locker-breach timer (the last pre-delta mapping)', { skip }, () => {
    const hosts = owner();
    assert.equal(hosts.length, 1);
    const list = tailless(hosts[0].eventMappings);
    const last = list[list.length - 2];
    assert.equal(list[list.length - 1].setGlobal.tipoff_source, 'locker');
    assert.equal(last.setGlobal.tipoff_source, 'breach');
    assert.equal(list.filter((m) => m.setGlobal?.tipoff_source === 'breach').length, 1);
    const warn = list[list.length - 3];
    assert.equal(warn.eventPattern, 'global_variable_changed:server_room_entered');
    assert.equal(warn.setGlobal.breach_logged, true);
    assert.ok(!warn.delayMs, 'the warning comes on entry, not after the window');
    assert.equal(last.eventPattern, 'global_variable_changed:breach_logged');
});

test('the warning names no locker and points at no evidence', { skip }, () => {
    const warn = tailless(owner()[0].eventMappings).at(-3);
    const text = warn.sendTimedMessage.message;
    assert.ok(text.includes('ATHENA'));
    assert.ok(!/locker|holdall|go-bag|bag|stick|evidence/i.test(text), text);
    assert.ok(warn.sendTimedMessage.delay > 2500, 'lands after the recon-guide text');
});

test('the timer fires from the breach latch, after a window a player can beat, and only on the quiet path', { skip }, () => {
    const m = tailless(owner()[0].eventMappings).at(-2);
    assert.equal(m.delayMs, 240000);
    assert.equal(m.onceOnly, true);
    assert.equal(m.setGlobal.nightshade_tipped_off, true);
    for (const term of ['mole_identified !== true', 'nightshade_tipped_off !== true', 'found_go_bag !== true',
        'found_architect_comms_local !== true', 'found_deep_state_manual !== true', 'nightshade_ko !== true']) {
        assert.ok(m.condition.includes(term), term);
    }
    assert.equal(scenario.globalVariables.breach_logged, false);
});

test('a locker pick seen by the witness follows the same rule: warning now, tip-off after the window, source stays locker', { skip }, () => {
    const list = owner()[0].eventMappings;
    const warn = list.find((m) => m.eventPattern === 'global_variable_changed:locker_seen_picked');
    assert.equal(warn.setGlobal.locker_breach_logged, true);
    assert.ok(!warn.setGlobal.nightshade_tipped_off, 'no instant tip-off');
    assert.ok(!warn.delayMs);
    const timer = tailless(list).at(-1);
    assert.equal(timer.eventPattern, 'global_variable_changed:locker_breach_logged');
    assert.equal(timer.delayMs, 240000);
    assert.equal(timer.onceOnly, true);
    assert.equal(timer.setGlobal.nightshade_tipped_off, true);
    assert.equal(timer.setGlobal.tipoff_source, 'locker');
    for (const term of ['mole_identified !== true', 'nightshade_tipped_off !== true', 'found_go_bag !== true', 'nightshade_ko !== true']) {
        assert.ok(timer.condition.includes(term), term);
    }
    assert.equal(scenario.globalVariables.locker_breach_logged, false);
});

test('asked_recruit is a declared synced global', { skip }, () => {
    assert.equal(scenario.globalVariables.asked_recruit, false);
});

test('the tidy the breach feeds is still wired: every tidy room latch needs nightshade_tipped_off', { skip }, () => {
    const athena = npcs.find((n) => n.id === 'receptionist_ai');
    const tidy = athena.eventMappings.filter((x) => x.setGlobal?.nightshade_tidied === true);
    // Seven latch on a tip-off; seven more are the 15 s tidy once he is at the locker (PX lift), which needs none.
    const tipped = tidy.filter((t) => t.condition.includes('nightshade_tipped_off === true'));
    const atLocker = tidy.filter((t) => t.condition.includes("ns_move === 'locker' && globalVars.clearout_met !== true"));
    assert.equal(tipped.length, 7);
    assert.equal(atLocker.length, 7);
    assert.equal(tidy.length, 14);
});

test('PX R3 m1: locker first, then the server room, keeps one clock', { skip }, () => {
    const list = owner()[0].eventMappings;
    const warn = tailless(list).at(-3);
    assert.ok(warn.condition.includes('locker_breach_logged !== true'), 'no second four-minute warning after a locker breach');
    const same = list.at(-33); // the seven m08 fixes v3 texts, the five m08 fixes v2 mappings, three audit-read texts, the four R2 slice 2 texts, twelve PX lift texts and the locker text follow it
    assert.equal(same.eventPattern, 'global_variable_changed:server_room_entered');
    assert.ok(same.condition.includes('locker_breach_logged === true'));
    assert.ok(!same.setGlobal, 'no latch, so no second clock');
    assert.match(same.sendTimedMessage.message, /Same clock/);
    const locker = list.find((m) => m.eventPattern === 'global_variable_changed:locker_seen_picked');
    assert.match(locker.sendTimedMessage.message, /mole/, 'PX R3 m34: "he" is the mole');
});
