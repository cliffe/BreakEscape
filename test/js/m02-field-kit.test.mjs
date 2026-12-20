// m02 story slice 5C and 5D: the SAFETYNET field kit, the spare network port, and the port 17 lead's globals.
// Run with: node --test test/js/m02-field-kit.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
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
const words = s => s.trim().split(/\s+/).length;

const SC = render(join(DIR, 'scenario.json.erb'));
const TS = render(join(root, 'scenarios/test_simple_vm_flag/scenario.json.erb'));
const npc = id => findAll(SC.rooms, n => n.id === id && n.eventMappings)[0];
const obj = (sc, id) => { const o = findAll(sc, n => n.id === id && n.type); assert.equal(o.length >= 1, true, id); return o[0]; };
const rd = f => readFileSync(join(root, f), 'utf8');

function portShape(port) {
    assert.ok(port.requiresItem, 'the port needs the kit');
    assert.ok(!('consumesItem' in port), 'the kit is not consumed');
    assert.strictEqual(port.affordance, false);
    const a = port.triggerOnInteract;
    assert.equal(a.length, 3);
    assert.equal(a[0].type, 'hint');
    assert.equal(a[0].condition, 'globalVars.field_kit_connected');
    assert.match(a[0].message, /already connected/);
    assert.equal(a[1].type, 'hint');
    assert.equal(a[1].condition, '!globalVars.field_kit_connected');
    assert.equal(a[2].type, 'set_global');
    assert.equal(a[2].key, 'field_kit_connected');
    assert.strictEqual(a[2].value, true);
    assert.strictEqual(a[2].syncSoon, true);
    assert.equal(a[2].condition, '!globalVars.field_kit_connected');
}

test('the kit starts in the inventory and is not used up by the port', () => {
    const kit = SC.startItemsInInventory.find(i => i.id === 'safetynet_field_kit');
    assert.ok(kit);
    assert.equal(kit.type, 'briefcase13');
    const port = obj(SC, 'server_network_port');
    assert.equal(port.requiresItem, 'safetynet_field_kit');
    portShape(port);
});

test('the console and the drop-site are hidden until field_kit_connected, and the recovery console is not', () => {
    const launcher = findAll(SC, n => n.type === 'vm-launcher')[0];
    const drop = obj(SC, 'flag_station_dropsite');
    assert.equal(launcher.name, 'Kali Console');
    for (const o of [launcher, drop]) {
        assert.equal(o.revealOnGlobal, 'field_kit_connected');
        assert.ok(!(o.minigameData && o.minigameData.requiresGlobal), 'no second gate');
    }
    assert.ok(!('revealOnGlobal' in obj(SC, 'hospital_recovery_console')));
    assert.ok('field_kit_connected' in SC.globalVariables);
    assert.strictEqual(SC.globalVariables.field_kit_connected, false);
    assert.ok('port17_lead_seen' in SC.globalVariables);
    assert.strictEqual(SC.globalVariables.port17_lead_seen, false);
});

test('the ink declares field_kit_connected; no ink says Kali terminal, Field Console or "before they used it"', () => {
    assert.match(rd('scenarios/m02_ransomed_trust/ink/m02_phone_agent0x99.ink'), /^VAR field_kit_connected = false$/m);
    const everything = JSON.stringify(SC) + readdirSync(join(DIR, 'ink')).filter(f => f.endsWith('.ink')).map(f => readFileSync(join(DIR, 'ink', f), 'utf8')).join('\n');
    assert.doesNotMatch(everything, /Kali terminal|Field Console/);
    for (const f of readdirSync(join(DIR, 'ink')).filter(x => x.endsWith('.ink'))) assert.doesNotMatch(readFileSync(join(DIR, 'ink', f), 'utf8'), /before they used it/, f);
});

test('the briefing tells the player about the kit and the pick kit in one line of the cover-line answer', () => {
    const src = rd('scenarios/m02_ransomed_trust/ink/m02_opening_briefing.ink');
    const cover = src.slice(src.indexOf('=== cover_line ==='), src.indexOf('=== first_step ==='));
    const line = cover.split('\n').find(l => l.includes('Your field kit only works plugged into their server network'));
    assert.ok(line && line.includes("Don't let staff see you picking locks"), 'one line names the kit and being seen picking');
    assert.ok(words(line.replace('Agent HaX: ', '')) <= 30, line);
});

test('HaX: the kit text is appended, once, with no setGlobal; the three texts this slice touches are 25 words or fewer', () => {
    const ms = npc('agent_0x99').eventMappings;
    const kit = ms.find(m => m.eventPattern === 'global_variable_changed:field_kit_connected');
    assert.ok(kit);
    assert.equal(kit.onceOnly, true);
    assert.equal(kit.condition, 'value === true');
    assert.ok(!kit.setGlobal);
    const arrival = ms.find(m => m.eventPattern === 'objective_task_completed:access_server_room' && /field kit/.test(m.sendTimedMessage?.message || ''));
    const first = ms.find(m => m.eventPattern === 'object_interacted' && /Kali console/.test(m.sendTimedMessage?.message || ''));
    assert.ok(arrival && first);
    for (const m of [kit, arrival, first]) assert.ok(words(m.sendTimedMessage.message) <= 25, m.sendTimedMessage.message);
    // appended after slice 3's two twins; mappings are append-only, so the index stays 116
    assert.equal(ms.indexOf(kit), 116);
});

test('test_simple_vm_flag has the same port, a kit, and two hidden terminals; its first two objects are untouched', () => {
    const port = obj(TS, 'server_network_port');
    portShape(port);
    assert.ok(findAll(TS, n => n.id === 'safetynet_field_kit').length >= 1, 'the kit is in the room');
    for (const id of ['vm_launcher_desktop', 'flag_station_desktop']) assert.ok(!('revealOnGlobal' in obj(TS, id)), id);
    for (const id of ['vm_launcher_kit_gated', 'flag_station_kit_gated']) assert.equal(obj(TS, id).revealOnGlobal, 'field_kit_connected', id);
    assert.ok('field_kit_connected' in TS.globalVariables && 'kit_gated_flag_submitted' in TS.globalVariables);
});

test('engine pins: the hide, the reach check and syncSoon are still where the kit relies on them', () => {
    assert.ok(rd('public/break_escape/js/core/rooms.js').includes('obj.revealOnGlobal && !isGlobalTrue(obj.revealOnGlobal)'));
    assert.ok(rd('public/break_escape/js/systems/interaction-reach.js').includes('!obj.interactable || !obj.visible'));
    assert.ok(rd('public/break_escape/js/systems/apply-actions.js').includes('action.syncSoon === true'));
});
