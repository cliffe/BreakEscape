// m07 S7: endgame_clear. The debrief backstop timer starts on it, HaX's mappings set it per disjunct
// (appended last, no parentheses or ||), and the signoff texts split on it.
// Run with: node --test test/js/m07-s7-endgame.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const hax = () => npcsOf(scenario).find((n) => n.id === 'agent_0x99');
const setters = () => hax().eventMappings.filter((m) => m.setGlobal && m.setGlobal.endgame_clear === true);

test('debrief_fallback starts on endgame_clear, not grid_saved', { skip }, () => {
  const t = scenario.timers.find((x) => x.id === 'debrief_fallback');
  assert.equal(t.startOnGlobal, 'endgame_clear');
  assert.equal(t.cancelOnGlobal, 'debrief_requested');
});

test('endgame_clear setters cover every disjunct and every one is guarded by !endgame_clear', { skip }, () => {
  const ms = setters();
  const key = (m) => `${m.eventPattern}|${m.condition}`;
  assert.equal(ms.length, 9);
  for (const m of ms) {
    assert.ok(m.condition.includes('!globalVars.endgame_clear'), key(m));
    assert.ok(!/\(|\|\|/.test(m.condition), key(m));
  }
  const patterns = ms.map((m) => m.eventPattern);
  for (const v of ['mercer_sabotage_reversed', 'breakers_lost', 'mercer_ko', 'mercer_fate']) {
    assert.ok(patterns.includes(`global_variable_changed:${v}`), v);
  }
  assert.ok(ms.some((m) => m.eventPattern === 'global_variable_changed:grid_saved' && m.condition.includes('!globalVars.mercer_sabotage_started')));
});

test('endgame_clear mappings sit after the S6 mappings (appended last)', { skip }, () => {
  const maps = hax().eventMappings;
  const lastS6 = maps.map((m, i) => (m.eventPattern === 'global_variable_changed:mercer_sabotage_reversed' && m.sendTimedMessage ? i : -1)).reduce((a, b) => Math.max(a, b));
  const firstS7 = maps.findIndex((m) => m.setGlobal && m.setGlobal.endgame_clear === true);
  assert.ok(firstS7 > lastS6);
});

test('signoff texts: the plant pointer needs endgame_clear, the feeder pointer needs a running sabotage', { skip }, () => {
  const signoff = hax().eventMappings.filter((m) => m.eventPattern === 'global_variable_changed:architect_signoff_done');
  const plant = signoff.filter((m) => /plant's south/.test(m.sendTimedMessage?.message || '') || /nine minutes/.test(m.sendTimedMessage?.message || ''));
  // Two held rows and two breakers-lost variants, plus the four Mercer-unmet twins.
  assert.equal(plant.length, 8);
  for (const m of plant) assert.ok(m.condition.includes('globalVars.endgame_clear === true'));
  const feeder = signoff.find((m) => /feeder panel/.test(m.sendTimedMessage?.message || ''));
  assert.ok(feeder);
  for (const t of ['mercer_sabotage_started', '!globalVars.mercer_sabotage_reversed', '!globalVars.breakers_lost']) assert.ok(feeder.condition.includes(t), t);
});
