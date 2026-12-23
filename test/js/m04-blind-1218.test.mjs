// m04 blind-playtest fixes (18 Dec): leashed hunter, distinct menus, hydrogen clock, kit location,
// task starts, one crew count, debrief repeats, ending overlay.
// Run with: node --test test/js/m04-blind-1218.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostileMayChase } from '../../public/break_escape/js/systems/npc-chase-leash.js';
import { resolveObjectField } from '../../public/break_escape/js/utils/conditional-text.js';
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
const ink = f => readFileSync(join(root, 'scenarios/m04_critical_failure/ink', f), 'utf8');
const allMaps = () => findAll(SC.rooms, n => Array.isArray(n.eventMappings)).flatMap(n => n.eventMappings);

test('1 relay_hunter is leashed, so she does not follow the player into the plant room', () => {
    const relay = findAll(SC.rooms, n => n.id === 'relay_hunter' && n.behavior)[0];
    assert.strictEqual(relay.behavior.hostile.leash, true);
    // PX X1: no calm timer. The player is not in her room when the hunt starts, so the timer calmed her about 8 s in.
    assert.strictEqual(relay.behavior.hostile.calmAfterLeashMs, undefined);
    assert.ok(!relay.behavior.hostile.chaseAcrossRooms);
    const anchor = { x: 100, y: 100, roomId: 'battery_hall_2' };
    assert.equal(hostileMayChase({ playerPos: { x: 110, y: 100 }, playerRoomId: 'battery_hall_2', anchor, chaseRange: 0 }), true);
    assert.equal(hostileMayChase({ playerPos: { x: 110, y: 100 }, playerRoomId: 'plant_room', anchor, chaseRange: 0 }), false);
});

test('1b every Relay record that can chase carries the leash (bay "hard way" turns operative_relay hostile)', () => {
    const relays = findAll(SC.rooms, n => (n.id === 'operative_relay' || n.id === 'relay_hunter') && n.behavior);
    assert.equal(relays.length, 2);
    for (const r of relays) {
        assert.strictEqual(r.behavior.hostile.leash, true, r.id);
        assert.ok(!r.behavior.hostile.chaseAcrossRooms, r.id);
        // PX X1: the bay record keeps the calm timer; the hunter has none.
        if (r.id === 'operative_relay') assert.ok(r.behavior.hostile.calmAfterLeashMs > 0, r.id);
        else assert.strictEqual(r.behavior.hostile.calmAfterLeashMs, undefined, r.id);
    }
});

test('2 Static: no duplicate shove option; Stall leads to a menu with a non-fight choice', () => {
    const s = ink('m04_npc_operative_static.ink');
    assert.ok(!s.includes('(Shove past.)'));
    assert.ok(s.includes('=== static_standoff_after_stall ==='));
    assert.ok(s.includes('(Back off.)'));
    const compiled = readFileSync(join(root, 'scenarios/m04_critical_failure/ink/m04_npc_operative_static.json'), 'utf8');
    assert.ok(compiled.includes('static_standoff_after_stall'));
});

test('2 Relay: Walk away and Say nothing no longer both fall into one refuse line', () => {
    const r = ink('m04_npc_operative_relay.ink');
    assert.ok(!r.includes('=== relay_refuses ==='));
    assert.ok(!r.includes('[Say nothing.]'));
    assert.ok(!r.includes('-> relay_refuses'));
});

test('3 the hydrogen and vent timers wait for a quiet spell and the HaX text announces the clock', () => {
    for (const id of ['h2_advisory', 'h2_advisory_alarm', 'racks_vent', 'racks_vent_alarm']) {
        const t = SC.timers.find(x => x.id === id);
        assert.ok(t, id);
        assert.strictEqual(t.waitUntilIdle, true, id);
        assert.ok(t.idleForMs > 0, id);
    }
    const texts = allMaps().filter(m => m.sendTimedMessage && /global_variable_changed:attack_mechanism_known/.test(m.eventPattern || ''));
    assert.equal(texts.length >= 3, true);
    for (const m of texts) {
        const msg = m.sendTimedMessage.message;
        if (!/Lights are gone/.test(msg)) continue;
        assert.ok(/hydrogen alarm/.test(msg), msg);
        assert.ok(/At zero it sounds, six minutes on it vents/.test(msg), msg);
        assert.ok(/won't sound mid-chat/.test(msg), msg);
        assert.ok(!/Nightshade says/.test(msg), msg);
    }
});

test('4 the Duty Round Panel says where the kit is', () => {
    const panel = findAll(SC.rooms, n => n.name === 'Duty Round Panel')[0];
    assert.ok(/smudged with prints/.test(panel.observations));
    const line = kitHeld => resolveObjectField(panel, 'observations', '', { plant_reader_tried: true, fingerprint_kit_found: kitHeld });
    const seen = { value: line(false) };
    // With the kit in hand the panel no longer says where to find one.
    assert.ok(!/only kit on site|tool case/.test(line(true)));
    assert.ok(/With your fingerprint kit, choose "Dust for prints"/.test(line(true)));
    assert.ok(/plant-room reader opens to Vance's print/.test(line(true)));
    assert.ok(/tool case in the workshop/.test(seen.value));
    // Vance's print is the only way into the plant room, so the panel must not call it optional.
    assert.ok(/plant-room reader opens to Vance's print/.test(seen.value));
    assert.ok(!/optional|one way/.test(seen.value));
});

test('5 the two unclear tasks name where to go', () => {
    const tasks = findAll(SC.objectives || SC.aims || SC, n => n.taskId === 'neutralize_operative_relay' || n.taskId === 'locate_compromised_systems');
    const byId = Object.fromEntries(tasks.map(t => [t.taskId, t.title]));
    assert.match(byId.neutralize_operative_relay, /Battery Hall 2/);
    assert.match(byId.locate_compromised_systems, /south of Battery Hall 1/);
});

test('6 the first call ends on the Hall 1 reading; the task names the place', () => {
    const src = ink('m04_phone_agent0x99.ink');
    assert.match(src, /First, prove the screens are lying\. Something in Battery Hall 1 that isn't on their feed\./);
    assert.ok(!/objectives list/.test(src), 'M5/m1 cut the objectives-list closer');
    const t = findAll(SC.objectives || SC.aims || SC, n => n.taskId === 'identify_scada_anomalies')[0];
    assert.match(t.title, /Battery Hall 1/);
});

test('7 crew counts follow crew_hurt in Voltage, Relay and Cipher', () => {
    assert.match(ink('m04_npc_voltage.ink'), /Nine on the night crew\{crew_hurt:, eight of them in Hall 2\|\{crew_warned:, in Hall 2 till your klaxon\|, all in Hall 2\}\}/);
    assert.match(ink('m04_npc_operative_cipher.ink'), /\{crew_hurt:Eight\|Nine\} people just walked out/);
    assert.match(ink('m04_npc_operative_cipher.ink'), /VAR crew_hurt/);
    assert.ok(!/You watched nine people/.test(ink('m04_npc_operative_relay.ink')));
    assert.match(readFileSync(join(root, 'scenarios/m04_critical_failure/STORY_FACTS.md'), 'utf8'), /Crew count, one set/);
});

test('8 the debrief no longer re-tells the phone-thread card and remote-access lessons', () => {
    const d = ink('m04_closing_debrief.ink');
    assert.ok(!/Old prox hands its number/.test(d));
    assert.ok(!/hand their number to anything that asks/.test(d));
    assert.ok(!/ran commands before it asked who was calling/.test(d));
});

test('9 the m04 ending fires the standard ending-check overlay on mission_complete', () => {
    const hit = allMaps().filter(m => m.endingCheck === true);
    assert.equal(hit.length, 1);
    assert.equal(hit[0].eventPattern, 'global_variable_changed:mission_complete');
    assert.equal(hit[0].disableClose, true);
});
