// m04 story slice S2: crew records (Gareth, Dee, Sam), the Dee swap, crew walk-outs and the unwarned vent.
// Run with: node --test test/js/m04-crew-records.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const render = erb => {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(erb)})
  STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const SC = render(join(root, 'scenarios/m04_critical_failure/scenario.json.erb'));
const roomOf = id => Object.entries(SC.rooms).find(([, r]) => (r.npcs || []).some(n => n.id === id))?.[0];
const npc = id => Object.values(SC.rooms).flatMap(r => r.npcs || []).find(n => n.id === id);
const maps = (n, trig) => (n.eventMappings || []).filter(m => m.eventPattern === trig);
const allMappings = () => Object.values(SC.rooms).flatMap(r => r.npcs || []).flatMap(n => (n.eventMappings || []).map(m => [n.id, m]));
const words = s => s.trim().split(/\s+/).length;

test('S2-01..04 the four records exist in the stated rooms with the stated visibility', () => {
    assert.strictEqual(roomOf('gareth_price'), 'battery_hall_2');
    assert.strictEqual(roomOf('dee_bay'), 'battery_hall_2');
    assert.strictEqual(roomOf('sam_whitlock'), 'battery_hall_2');
    assert.strictEqual(roomOf('dee_tied'), 'scada_control_room');
    assert.strictEqual(npc('gareth_price').displayName, 'Gareth Price');
    assert.strictEqual(npc('dee_tied').behavior.initiallyHidden, true);
    assert.ok(!npc('dee_bay').behavior?.initiallyHidden);
    assert.strictEqual(npc('dee_tied').spriteSheet, npc('dee_bay').spriteSheet, 'same person, same sprite');
    assert.strictEqual(npc('dee_tied').seated, true);
    for (const id of ['gareth_price', 'dee_bay', 'dee_tied', 'sam_whitlock']) {
        assert.ok(!npc(id).behavior?.hostile, `${id} is not hostile`);
    }
});

test('S2-01/03 talkable records point at ink stubs that exist and are compiled', () => {
    for (const [id, f] of [['gareth_price', 'm04_npc_gareth_price'], ['dee_tied', 'm04_npc_dee_okafor']]) {
        assert.strictEqual(npc(id).storyPath, `scenarios/m04_critical_failure/ink/${f}.json`);
        assert.ok(existsSync(join(root, npc(id).storyPath)));
        assert.ok(existsSync(join(root, `scenarios/m04_critical_failure/ink/${f}.ink`)));
        JSON.parse(readFileSync(join(root, npc(id).storyPath), 'utf8'));
    }
    assert.ok(!npc('dee_bay').storyPath, 'Dee at the bay has no ink');
});

test('S2-02/04 the voiced barks are the stated lines and within 30 words', () => {
    const barks = id => (npc(id).eventMappings || []).filter(m => m.bark).map(m => m.bark);
    assert.deepStrictEqual(barks('dee_bay'), ['Mind the cables.']);
    assert.deepStrictEqual(barks('sam_whitlock'), ["Foreman says the hall's been sour all night.", 'Not my job to ask.', "Board says all green. So we're fine, yeah?"]);
    for (const id of ['dee_bay', 'sam_whitlock']) barks(id).forEach(b => assert.ok(words(b) <= 30));
});

test('S2-05a the Dee swap hides dee_bay on a bare room_entered with all seven conditions, and is the only setGlobal of crew_hurt', () => {
    const swap = maps(npc('dee_bay'), 'room_entered').filter(m => m.setGlobal && 'crew_hurt' in m.setGlobal);
    assert.strictEqual(swap.length, 1);
    const m = swap[0];
    assert.strictEqual(m.setVisible, false);
    assert.strictEqual(m.setGlobal.crew_hurt, true);
    for (const t of ["data.roomId !== 'battery_hall_2'", "data.roomId !== 'scada_control_room'", 'globalVars.dee_window_over === true', 'globalVars.relay_hunting === true', 'globalVars.crew_warned !== true', 'globalVars.crew_hurt !== true', 'globalVars.operative_relay_defeated !== true', 'globalVars.voltage_neutralised !== true']) {
        assert.ok(m.condition.includes(t), t);
    }
    assert.ok(!/[()]/.test(m.condition), 'no parentheses');
    const setters = allMappings().filter(([, x]) => x.setGlobal && 'crew_hurt' in x.setGlobal);
    assert.strictEqual(setters.length, 1, 'exactly one setGlobal of crew_hurt in the scenario');
    assert.ok(!m.delayMs, 'no delay on the swap');
});

test('S2-05b/c dee_tied shows on crew_hurt (own mapping, no reveal_hostiles); HaX text is appended last and short', () => {
    const show = maps(npc('dee_tied'), 'global_variable_changed:crew_hurt');
    assert.strictEqual(show.length, 1);
    assert.strictEqual(show[0].condition, 'value === true');
    assert.strictEqual(show[0].setVisible, true);
    assert.ok(!JSON.stringify(show[0]).includes('reveal_hostiles'));
    const hax = npc('agent_0x99');
    // later slices (S3-46) append after this one, so find it by trigger and check it is not before the S1 mappings
    const lastIdx = hax.eventMappings.map(m => m.eventPattern).lastIndexOf('global_variable_changed:crew_hurt');
    const last = hax.eventMappings[lastIdx];
    assert.ok(last, 'HaX crew_hurt text exists');
    assert.ok(words(last.sendTimedMessage.message) <= 25);
    assert.ok(last.sendTimedMessage.message.includes('Dee'));
    const s1 = hax.eventMappings.findIndex(m => m.eventPattern === 'global_variable_changed:crew_lost');
    assert.ok(s1 >= 0 && s1 < lastIdx, 'after the S1 mappings');
});

test('S2-06 crew warned: each of the three walks out on its own mapping', () => {
    for (const id of ['gareth_price', 'sam_whitlock', 'dee_bay']) {
        const m = maps(npc(id), 'global_variable_changed:crew_warned');
        assert.strictEqual(m.length, 1, id);
        assert.strictEqual(m[0].condition, 'value === true');
        assert.ok(m[0].walkOut, id);
    }
    assert.ok(!maps(npc('dee_tied'), 'global_variable_changed:crew_warned').length, 'dee_tied stays when the crew is warned');
});

test('S2-07 unwarned vent hides the crew; Dee only if not taken; dee_tied untouched', () => {
    for (const id of ['gareth_price', 'sam_whitlock', 'dee_bay']) {
        const m = maps(npc(id), 'global_variable_changed:racks_vented');
        assert.strictEqual(m.length, 1, id);
        assert.strictEqual(m[0].setVisible, false);
        assert.ok(m[0].condition.includes('globalVars.crew_warned !== true'));
    }
    assert.ok(maps(npc('dee_bay'), 'global_variable_changed:racks_vented')[0].condition.includes('globalVars.crew_hurt !== true'));
    assert.ok(!maps(npc('dee_tied'), 'global_variable_changed:racks_vented').length);
});

test('S2-08 dee_freed walks Dee out to the ops office on her own mapping', () => {
    const m = maps(npc('dee_tied'), 'global_variable_changed:dee_freed');
    assert.strictEqual(m.length, 1);
    assert.strictEqual(m[0].walkOut.to, 'operations_office');
});

test('no multi-NPC mapping, no delayMs on dee_window_over, nothing hostile among the four', () => {
    for (const id of ['gareth_price', 'dee_bay', 'dee_tied', 'sam_whitlock']) {
        for (const m of npc(id).eventMappings) {
            assert.ok(!m.npcs && !m.targets && !m.npcIds, `${id} mapping is single-NPC`);
            assert.ok(!(m.delayMs && /dee_window_over/.test(m.condition || '')));
            assert.ok(!JSON.stringify(m).includes('reveal_hostiles'));
        }
    }
    assert.ok(!allMappings().some(([, m]) => m.delayMs && /dee_window_over/.test(m.condition || '')));
});

test('S2 catch-ups: each hide or show mapping has a room_entered twin that reads the global (room may load late)', () => {
    assert.ok(maps(npc('dee_tied'), 'room_entered:scada_control_room').some(m => m.setVisible === true && /crew_hurt === true/.test(m.condition)));
    for (const id of ['gareth_price', 'sam_whitlock', 'dee_bay']) {
        const tw = maps(npc(id), 'room_entered:battery_hall_2');
        assert.ok(tw.some(m => m.setVisible === false && m.condition === 'globalVars.crew_warned === true'), id);
        assert.ok(tw.some(m => m.setVisible === false && /racks_vented === true/.test(m.condition || '')), id);
    }
});
