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

test('M1: PIN-text delivery latch is second to last on HaX (R4 n5 row is last), delay 9500, and the reader row waits on it', { skip }, () => {
  const maps = npc('agent_0x99').eventMappings;
  const latch = maps[maps.length - 2];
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
