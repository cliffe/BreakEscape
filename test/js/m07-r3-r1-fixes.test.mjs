// m07 R3 R1 fixes: RFID PIN-text delivery latch (M1), plant-door Elena-close retirement (m1),
// Elena red-screen latch (m3), HaX staff-free red text without the Okafor KO guard (m4).
// Run with: node --test test/js/m07-r3-r1-fixes.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const npc = (id) => npcsOf(scenario).find((n) => n.id === id);
const evalCond = (c, g, value = true) => new Function('value', 'globalVars', `return !!(${c});`)(value, g);

test('M1: PIN-text delivery latch is twenty-first from last on HaX (R4 n5 row, four m07 lift rows and eleven row 11 rows and one release-fix row and two flag-2 rows follow), delay 9500, and the reader row waits on it', { skip }, () => {
  const maps = npc('agent_0x99').eventMappings;
  const latch = maps[maps.length - 21];
  assert.equal(latch.eventPattern, 'room_entered:operations_floor');
  assert.equal(latch.delayMs, 9500);
  assert.equal(latch.onceOnly, true);
  assert.equal(latch.fireDuringMinigame, true);
  assert.deepEqual(latch.setGlobal, { rfid_pin_text_sent: true });
  assert.equal(scenario.globalVariables.rfid_pin_text_sent, false);

  const reader = maps.find((m) => m.eventPattern === 'global_variable_changed:renewal_signoff_read' && m.sendTimedMessage);
  assert.ok(reader);
  assert.match(reader.condition, /!globalVars\.rfid_pin_text_sent/);

  // Read before 9.5 s: latch condition fails, reader can fire.
  assert.equal(evalCond(latch.condition, { badge_obtained: false, renewal_signoff_read: true, rfid_pin_text_sent: false }), false);
  assert.equal(evalCond(reader.condition, { badge_obtained: false, rfid_guide_offered: true, rfid_pin_text_sent: false }), true);

  // Read after delivery: latch holds at fire, reader is blocked.
  assert.equal(evalCond(latch.condition, { badge_obtained: false, renewal_signoff_read: false, rfid_pin_text_sent: false }), true);
  assert.equal(evalCond(reader.condition, { badge_obtained: false, rfid_guide_offered: true, rfid_pin_text_sent: true }), false);
});

test('m1: the redirect_settled plant-door row is retired; control-room entry still releases it', { skip }, () => {
  const maps = npc('agent_0x99').eventMappings;
  const retired = maps.find((m) => m.eventPattern === 'global_variable_changed:redirect_settled' && m.sendTimedMessage && /Plant door/.test(m.sendTimedMessage.message));
  assert.ok(retired);
  assert.equal(retired.condition, 'false');
  const room = maps.find((m) => m.eventPattern === 'room_entered:scada_control' && m.sendTimedMessage && /Plant door/.test(m.sendTimedMessage.message));
  assert.ok(room);
  assert.notEqual(room.condition, 'false');
});

test('m3/m4: Elena latches red_screen_barked; HaX staff-free text does not need Adaeze standing', { skip }, () => {
  const elena = npc('elena_rodriguez').eventMappings.find((m) => m.bark === 'Every screen out there just went red.');
  assert.deepEqual(elena.setGlobal, { red_screen_barked: true });
  const hax = npc('agent_0x99').eventMappings.find((m) => m.sendTimedMessage && /Nobody is at the desks/.test(m.sendTimedMessage.message));
  assert.doesNotMatch(hax.condition, /adaeze_ko/);
  assert.equal(evalCond(hax.condition, { architect_contact: true, red_screen_barked: false, ops_staff_gone: true, adaeze_ko: true }), true);
});

// V3b: the show-time recheck (npc-manager.js _barkStillValid) re-reads a bark's condition after its
// setGlobal has run, so a bark that latches a global its own condition reads is always dropped.
test('V3b: no ops-floor re-entry bark latches a global its own condition reads', { skip }, () => {
  for (const id of ['adaeze_okafor', 'gwen_pritchard']) {
    const maps = (npc(id)?.eventMappings || []).filter((m) => m.bark && m.setGlobal && m.condition);
    for (const m of maps) {
      for (const g of Object.keys(m.setGlobal)) {
        assert.doesNotMatch(m.condition, new RegExp(`globalVars\\.${g}\\b`), `${id}: "${m.bark}" latches ${g}, which its condition reads`);
      }
    }
  }
});

test('V3b: Okafor re-entry bark fires once, and the HaX staff-free text does not repeat it', { skip }, () => {
  const adaeze = npc('adaeze_okafor').eventMappings.find((m) => m.eventPattern === 'room_entered:operations_floor' && m.bark === 'Every screen just went red.');
  assert.deepEqual(adaeze.setGlobal, { red_screen_reentry_barked: true });
  assert.equal(scenario.globalVariables.red_screen_reentry_barked, false);
  const g = { architect_contact: true, red_screen_barked: false, ops_staff_gone: false, adaeze_ko: false };
  assert.equal(evalCond(adaeze.condition, g), true, 'fires on re-entry after a missed contact');
  assert.equal(evalCond(adaeze.condition, { ...g, red_screen_reentry_barked: true }), true, 'still valid at show time');
  const hax = npc('agent_0x99').eventMappings.find((m) => m.sendTimedMessage && /Nobody is at the desks/.test(m.sendTimedMessage.message));
  assert.equal(evalCond(hax.condition, { ...g, ops_staff_gone: true, red_screen_reentry_barked: true }), false, 'heard the bark already');
  const gwen = npc('gwen_pritchard').eventMappings.find((m) => m.eventPattern === 'room_entered:operations_floor' && /isn't ours/.test(m.bark || ''));
  assert.equal(gwen.setGlobal, undefined, 'onceOnly covers it');
  assert.equal(evalCond(gwen.condition, { architect_contact: true, pritchard_red_barked: true, ops_staff_gone: false, gwen_ko: false }), false, 'not after the first-contact bark');
});

test('apply on show: the four red-screen latches are set when the line is heard, so a line dropped unheard leaves the re-entry fallback free', { skip }, () => {
  const rows = [
    ['adaeze_okafor', 'global_variable_changed:architect_contact', 'red_screen_barked'],
    ['adaeze_okafor', 'room_entered:operations_floor', 'red_screen_reentry_barked'],
    ['gwen_pritchard', 'global_variable_changed:architect_contact', 'pritchard_red_barked'],
  ];
  for (const [id, ev, latch] of rows) {
    const m = npc(id).eventMappings.find((x) => x.eventPattern === ev && x.setGlobal?.[latch] === true && x.bark);
    assert.ok(m, `${id} ${ev} sets ${latch}`);
    assert.equal(m.applyOnShow, true, `${id} ${ev} applies on show`);
  }
  const elena = npcsOf(scenario).flatMap((n) => n.eventMappings || [])
    .find((x) => x.eventPattern === 'global_variable_changed:architect_contact' && /in_server_room/.test(x.condition || '') && x.bark);
  assert.equal(elena?.applyOnShow, true, 'Elena server-room line applies on show');
});
