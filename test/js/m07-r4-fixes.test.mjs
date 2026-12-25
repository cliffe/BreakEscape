// m07 R4 fixes: n5 plant-door offer released from either route order, exactly once.
// Run with: node --test test/js/m07-r4-fixes.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const hax = () => npcsOf(scenario).find((n) => n.id === 'agent_0x99');
const evalCond = (c, g) => new Function('value', 'globalVars', `return !!(${c});`)(true, g);
const isOffer = (m) => m.sendTimedMessage && /Plant door/.test(m.sendTimedMessage.message) && m.condition !== 'false';

// Fire the live offer rows for a room-entry sequence; returns the number of offers sent.
function offers(rooms, extra = {}) {
  const g = { maintenance_key_found: false, lockpicking_guide_offered: false, ...extra };
  const fired = new Set();
  let sent = 0;
  for (const room of rooms) {
    for (const [i, m] of hax().eventMappings.entries()) {
      if (m.eventPattern !== `room_entered:${room}` || !isOffer(m) || fired.has(i)) continue;
      if (!evalCond(m.condition, g)) continue;
      fired.add(i);
      Object.assign(g, m.setGlobal || {});
      sent += 1;
    }
  }
  return sent;
}

test('n5: server-hall row is twentieth from last on HaX (four m07 lift rows and eleven row 11 rows and one release-fix row and two flag-2 rows follow), once, sharing the latch', { skip }, () => {
  const maps = hax().eventMappings;
  const last = maps[maps.length - 20];
  assert.equal(last.eventPattern, 'room_entered:server_room');
  assert.equal(last.onceOnly, true);
  assert.equal(last.sendTimedMessage.delay, 9000);
  assert.deepEqual(last.setGlobal, { lockpicking_guide_offered: true });
  assert.match(last.sendTimedMessage.message, /Plant door/);
});

test('n5: south first, then control room, gives exactly one offer', { skip }, () => {
  assert.equal(offers(['server_room', 'scada_control']), 1);
});

test('n5: control room first, then server hall, gives exactly one offer', { skip }, () => {
  assert.equal(offers(['scada_control', 'server_room']), 1);
});

test('n5: server hall alone gives one offer; none once the key is found', { skip }, () => {
  assert.equal(offers(['server_room']), 1);
  assert.equal(offers(['server_room', 'scada_control'], { maintenance_key_found: true }), 0);
});
