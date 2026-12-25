// m07 office-life delta (office_life/DELTA_PLAN.md): leashes, Elena's cower block, the elena_struck
// record and its HaX rows, pool and exchange gates, room tone, and the Elena credits lines.
// Run with: node --test test/js/m07-office-delta.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const npc = (id) => npcsOf(scenario).find((n) => n.id === id);

test('Hollis, Park, Mercer and Elena are leashed; Elena is a cowering fighter', { skip }, () => {
  for (const id of ['ray_hollis', 'thomas_park', 'james_mercer', 'elena_rodriguez']) {
    assert.equal(npc(id).behavior.hostile.leash, true, id);
  }
  assert.deepEqual(npc('elena_rodriguez').behavior.hostile, { leash: true, fightStyle: 'cower', attackDamage: 2, fleeSpeed: 120 });
  assert.equal(npc('ray_hollis').behavior.hostile.chaseSpeed, 100);
  assert.equal(npc('james_mercer').behavior.hostile.chaseSpeed, 70);
  assert.equal(npc('thomas_park').behavior.hostile.chaseSpeed, 80);
});

test('both cooler pools are gated objects; both exchanges carry the cascade gate', { skip }, () => {
  for (const id of ['adaeze_okafor', 'gwen_pritchard']) {
    const c = npc(id).chatter.cooler;
    assert.equal(Array.isArray(c.lines), true, id);
    assert.equal(c.lines.length, 4, id);
    assert.deepEqual(c.requireGlobal, { ops_staff_upset: false, cascade_armed: false }, id);
  }
  for (const ex of npc('adaeze_okafor').exchanges) assert.equal(ex.requireGlobal.cascade_armed, false);
  assert.equal(scenario.globalVariables.cascade_armed, false);
  assert.equal(scenario.globalVariables.ops_staff_upset, false);
});

test('Adaeze pool lines read true with or without the red floor and do not echo Gwen', { skip }, () => {
  const lines = npc('adaeze_okafor').chatter.cooler.lines;
  assert.deepEqual(lines, ['Cold water again. Great.', "I'm not touching anything on this floor.", 'Somebody fix that coffee machine.', "I'm only saving my work now."]);
});

test('room tone is on for the four mapped rooms', { skip }, () => {
  assert.equal(scenario.roomTone, true);
  assert.deepEqual(scenario.roomToneTypes, { room_pnw_ops: 'quiet_office', room_pnw_servers: 'server', room_pnw_scada: 'server', room_pnw_genhall: 'server' });
});

test('HaX\'s last four mappings are the delta rows, in order', { skip }, () => {
  const maps = npc('agent_0x99').eventMappings;
  // m07 code hints appended three door-hint rows after the delta rows, then the breaker warning row and two abort-text rows (breakers lost or kept).
  // Seven breakers-lost variants of grid-held lines follow the two abort rows.
  // C-2 and B-3 (2026-12-19) appended seven rows after that tail: five held Hollis fight-tip rows, then two vault-occupancy rows.
  // m16 appended the flag-2 "now's the time" row; m3 appended the text-free verdict latch last.
  // m07 R3 minors appended four rows after that: the in_server_room set and clear, the m8 sheet-reader RFID text and the m3 staff-free red-screen text.
  // R1 M1 appended the PIN-text delivery latch; R4 n5 appended the server-hall plant-door offer after it.
  // m07 lift then appended four HaX rows after that.
  // The release fixes (23 Dec) appended one more: the text for Hollis knocked out once a badge is held.
  const [set, textE, textO, clear] = maps.slice(-77, -73);
  assert.equal(maps[maps.length - 68].eventPattern, 'global_variable_changed:grid_saved');
  assert.equal(maps[maps.length - 69].eventPattern, 'global_variable_changed:grid_saved');
  assert.equal(maps[maps.length - 70].eventPattern, 'global_variable_changed:breakers_warned');
  assert.equal(maps[maps.length - 71].eventPattern, 'door_unlock_attempt');
  assert.equal(maps[maps.length - 72].eventPattern, 'door_unlock_attempt');
  assert.equal(maps[maps.length - 73].eventPattern, 'door_unlock_attempt');
  assert.equal(set.eventPattern, 'npc_attacked:elena_rodriguez');
  assert.equal(set.condition, 'globalVars.elena_struck !== true');
  assert.equal(set.cooldown, 0);
  assert.deepEqual(set.setGlobal, { elena_struck: true });
  assert.equal(textE.eventPattern, 'global_variable_changed:elena_struck');
  assert.equal(textE.condition, 'value === true');
  assert.equal(textE.onceOnly, true);
  assert.ok(textE.sendTimedMessage.message.includes('Elena'));
  assert.equal(textO.eventPattern, 'global_variable_changed:ops_staff_upset');
  assert.equal(textO.onceOnly, true);
  assert.equal(clear.eventPattern, 'npc_hostile_state_changed');
  assert.deepEqual(clear.setGlobal, { elena_struck: false });
  const ok = (data) => new Function('data', `return (${clear.condition});`)(data);
  assert.equal(ok({ npcId: 'elena_rodriguez', isHostile: false, reset: true }), true);
  assert.equal(ok({ npcId: 'elena_rodriguez', isHostile: false, reset: false }), false);
  assert.equal(ok({ npcId: 'elena_rodriguez', isHostile: true, reset: true }), false);
  assert.equal(ok({ npcId: 'ray_hollis', isHostile: false, reset: true }), false);
  assert.equal(scenario.globalVariables.elena_struck, false);
});

test('exactly one Elena credits line prints in each of the eight states', { skip }, () => {
  const find = (o, acc = []) => {
    if (Array.isArray(o)) { if (o.some((x) => x && typeof x.text === 'string' && x.text.startsWith('ELENA RODRIGUEZ:'))) acc.push(o); o.forEach((x) => find(x, acc)); }
    else if (o && typeof o === 'object') Object.values(o).forEach((x) => find(x, acc));
    return acc;
  };
  const arrays = find(scenario);
  assert.ok(arrays.length >= 1);
  const rows = arrays[0].filter((x) => x.text.startsWith('ELENA RODRIGUEZ:'));
  const states = {
    untouched: {},
    met: { elena_met: true },
    struck: { elena_struck: true },
    struckThenKo: { elena_struck: true, elena_ko: true },
    turned: { elena_outcome: 'turned' },
    turnedThenStruck: { elena_outcome: 'turned', elena_struck: true },
    turnedThenKo: { elena_outcome: 'turned', elena_ko: true },
    fled: { elena_outcome: 'fled' },
  };
  for (const [name, g] of Object.entries(states)) {
    const hits = rows.filter((r) => new Function('globalVars', `return !!(${r.condition});`)(g));
    assert.equal(hits.length, 1, `${name}: ${hits.map((h) => h.text).join(' | ')}`);
  }
  const struck = rows.filter((r) => new Function('globalVars', `return !!(${r.condition});`)({ elena_struck: true }));
  assert.equal(struck[0].text, 'ELENA RODRIGUEZ: Struck at the rack');
});
