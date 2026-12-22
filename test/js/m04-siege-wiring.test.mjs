// m04 story slice S1: siege wiring (globals, alert mappings, blackout, hidden hunter, Voltage on the floor,
// Dee window timer, locked dock, crew-lost texts).
// Run with: node --test test/js/m04-siege-wiring.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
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
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const SC = render(join(root, 'scenarios/m04_critical_failure/scenario.json.erb'));
const npc = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0];
const maps = (n, trig) => (n.eventMappings || []).filter(m => m.eventPattern === trig);
const words = s => s.trim().split(/\s+/).length;

test('S1-01 globals are declared false', () => {
    for (const g of ['cell_alert_1', 'blackout_on', 'relay_hunting', 'dee_window_over', 'crew_hurt', 'dee_freed', 'vance_number_given', 'vance_lied_escort', 'vance_told_on_phone', 'vance_lie_faced', 'voltage_ko', 'voltage_floor_seen', 'mercer_signature_found', 'marked_layout_read', 'relay_alerted_team']) {
        assert.strictEqual(SC.globalVariables[g], false, g);
    }
});

test('S1-02/03/04 alert, blackout and hunt mappings on HaX', () => {
    const hax = npc('agent_0x99');
    for (const trig of ['global_variable_changed:cell_alerted', 'global_variable_changed:relay_alerted_team', 'global_variable_changed:vance_lied_escort']) {
        const m = maps(hax, trig);
        assert.ok(m.length >= 1, trig);
        assert.ok(m.some(x => JSON.stringify(x.setGlobal || {}).includes('cell_alert_1')), trig);
    }
    const bl = (hax.eventMappings || []).filter(m => m.setGlobal && 'blackout_on' in m.setGlobal);
    assert.ok(bl.length >= 1);
    assert.ok(bl.every(m => /voltage_neutralised/.test(m.condition || '')));
    const hunt = (hax.eventMappings || []).filter(m => m.setGlobal && 'relay_hunting' in m.setGlobal);
    assert.ok(hunt.length >= 1);
});

test('S1-05 relay_hunter is hidden, hostile on reveal, walks a loop of Hall 1, carries a Level 2 card copy (PX X10)', () => {
    const h = npc('relay_hunter');
    assert.ok(h);
    assert.strictEqual(h.behavior.initiallyHidden, true);
    assert.strictEqual((h.hostile || h.behavior.hostile).startHostile, true);
    const P = h.patrol || h.behavior.patrol; assert.equal(P.startWhen, 'globalVars.relay_hunting === true');
    // PX X1: a record registers only when its room loads, and Hall 2 is locked and unloaded when the hunt starts.
    // She lives in Hall 1 (last in its npcs, so no index shifts) and her loop stays there: proof A saw her stand still while Hall 2 was unloaded.
    assert.ok(SC.rooms.battery_hall_1.npcs.some(n => n.id === 'relay_hunter'), 'defined in battery_hall_1');
    assert.ok(!SC.rooms.battery_hall_2.npcs.some(n => n.id === 'relay_hunter'), 'not in battery_hall_2');
    assert.equal(SC.rooms.battery_hall_1.npcs.at(-1).id, 'relay_hunter');
    // At the Hall 2 door, not (13,3) beside Cipher, where she appeared on top of a player talking to him.
    // (18,2) is a blocked cell and no path starts there; the browser proof found (17,3) clear.
    // The room map JSON cannot answer this without the browser grid, so the tile is pinned.
    assert.deepEqual(h.position, { x: 17, y: 3 });
    assert.deepEqual(h.behavior.patrol.waypoints[0], h.position);
    assert.equal(P.multiRoom, undefined);
    assert.equal(P.route, undefined);
    assert.equal(P.loop, true);
    assert.deepEqual(P.waypoints[0], h.position);
    assert.ok(P.waypoints.length >= 4);
    assert.ok(P.waypoints.some(w => w.x <= 2), 'reaches the SCADA door end');
    // PX X10: the hunt can start before anyone holds a Level 2 card, so her KO drops one (and the cloner reads her rfidCard).
    assert.equal(h.itemsHeld.length, 1);
    assert.equal(h.itemsHeld[0].opens_lock, 'server_room_keycard');
    assert.equal(h.rfidCard.card_id, 'server_room_keycard');
    assert.equal(h.globalVarOnKO, 'operative_relay_defeated');
    assert.equal(maps(h, 'npc_ko:relay_hunter').length, 3);
    const ko = maps(h, 'npc_ko:relay_hunter')[2];
    assert.deepEqual(ko.setGlobal, { relay_hunter_ko: true });
    assert.equal(SC.globalVariables.relay_hunter_ko, false);
});

test('S1-07 both halls carry the red blackout variant first', () => {
    for (const r of ['battery_hall_1', 'battery_hall_2']) {
        const lights = SC.rooms[r].lighting;
        assert.equal(lights.variants[0].when || lights.variants[0].condition, 'globalVars.blackout_on && !globalVars.attack_prevented', r);
    }
});

test('S1-08/10 voltage_floor is hidden and not hostile', () => {
    const v = npc('voltage_floor');
    assert.strictEqual(v.behavior.initiallyHidden, true);
    assert.ok(!v.hostile);
    assert.ok(maps(v, 'room_entered').some(m => /voltage_floor_seen/.test(m.condition || '')));
});

test('S1-11 dee_window timer', () => {
    const t = SC.timers.find(x => x.id === 'dee_window');
    assert.equal(t.startOnGlobal, 'relay_hunting');
    assert.equal(t.cancelOnGlobal, 'crew_warned');
    assert.equal(t.showCountdown, false);
    assert.deepEqual(t.setGlobal, { dee_window_over: true });
});

test('S1-12/13 the dock is locked and Voltage down unlocks it (server form)', () => {
    const d = SC.rooms.loading_dock;
    assert.strictEqual(d.locked, true);
    assert.equal(d.lockType, 'pin');
    const hax = npc('agent_0x99');
    assert.ok(hax.eventMappings.some(m => m.eventPattern === 'global_variable_changed:voltage_neutralised' && m.unlockDoor === 'loading_dock'));
    assert.equal(findAll(SC, n => n.type === 'unlock_door').length, 0, 'unlock_door action is client-only');
});

test('S1-14/15/16 Voltage KO sets voltage_ko; crew-lost texts; no "Nine" in HaX timers', () => {
    const hax = npc('agent_0x99');
    assert.ok(maps(hax, 'npc_ko:voltage').some(m => m.setGlobal && m.setGlobal.voltage_ko === true));
    const cl = maps(hax, 'global_variable_changed:crew_lost');
    assert.equal(cl.length, 2);
    assert.ok(cl.some(m => /crew_hurt === true/.test(m.condition)));
    assert.ok(cl.some(m => /crew_hurt !== true/.test(m.condition)));
    for (const m of hax.eventMappings) {
        const t = m.sendTimedMessage && m.sendTimedMessage.message;
        if (t) { assert.ok(words(t) <= 30, t); if (!/Nine of Vance/.test(t)) assert.doesNotMatch(t, /\bnine\b/i); }
    }
});

test("the card task ticks when the card is held, not at either Relay's knock-out", () => {
    const task = 'neutralize_operative_relay';
    for (const id of ['operative_relay', 'relay_hunter']) {
        const relay = findAll(SC.rooms, n => n.id === id && n.behavior)[0];
        assert.notEqual(relay.taskOnKO, task, id);
        const card = relay.itemsHeld.find(i => i.type === 'keycard' && !i.giveRequires);
        assert.deepEqual(card.onPickup.setVariable, { relay_card_received: true }, `${id}: dropped card latches`);
    }
    const hax = npc('agent_0x99');
    assert.ok(maps(hax, 'global_variable_changed:relay_card_received').some(m => m.setGlobal?.has_l2_card === true));
    const ticks = maps(hax, 'global_variable_changed:has_l2_card').filter(m => m.completeTask === task);
    assert.equal(ticks.length, 1);
    assert.equal(ticks[0].condition, 'value === true');
    assert.equal(ticks[0].onceOnly, true);
});

test('Bank B venting is felt in the room: each of the three vent timers dips the light, sounds the klaxon and shakes the view', () => {
    const vents = SC.timers.filter(t => t.setGlobal && t.setGlobal.racks_vented === true);
    assert.deepEqual(vents.map(t => t.id), ['trigger_race', 'racks_vent', 'racks_vent_alarm']);
    for (const t of vents) {
        const kinds = t.actions.map(a => a.type);
        for (const k of ['lighting_dip', 'play_sound', 'screen_shake']) assert.equal(kinds.filter(x => x === k).length, 1, `${t.id} ${k}`);
        const s = t.actions.find(a => a.type === 'screen_shake');
        assert.deepEqual([s.strength, s.durationMs, s.inRooms], [8, 900, undefined], t.id);
    }
});
