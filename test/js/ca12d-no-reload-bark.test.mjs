// CA12D: Lorna's game_loaded barks must not re-fire on every reload while a verdict is pending.
// Each bark mapping (game_loaded with a targetKnot) is disabled with a "false && (...)" condition.
// The askCue partners (no targetKnot) are left alone.
// Run with: node --test test/js/ca12d-no-reload-bark.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario } from './helpers/mapping-sim.mjs';

const rendered = renderScenario('ca12_visitor_tailgater_defend');
assert.ok(rendered.scenario, rendered.error);

const lorna = Object.values(rendered.scenario.rooms)
  .flatMap((r) => r.npcs || [])
  .find((n) => n.id === 'lorna_easton');

test('ca12d: Lorna is present with game_loaded bark mappings', () => {
  assert.ok(lorna, 'lorna_easton exists in ca12_visitor_tailgater_defend');
  const barkMappings = (lorna.eventMappings || []).filter((m) => m.eventPattern === 'game_loaded' && m.targetKnot);
  assert.ok(barkMappings.length >= 6, `expected at least 6 game_loaded bark mappings, got ${barkMappings.length}`);
});

test('ca12d: every game_loaded bark on lorna_easton is disabled with a bare "false && ..." term', () => {
  const barkMappings = (lorna.eventMappings || []).filter((m) => m.eventPattern === 'game_loaded' && m.targetKnot);
  for (const m of barkMappings) {
    assert.ok(
      typeof m.condition === 'string' && m.condition.startsWith('false && globalVars.ca12d_v'),
      `bark "${m.bark}" (${m.targetKnot}) still re-fires on reload: condition ${JSON.stringify(m.condition)}`
    );
    assert.ok(
      !/[()]/.test(m.condition) && !m.condition.includes('||'),
      `bark "${m.targetKnot}" condition must have no parentheses or "||" (validator rejects them): ${JSON.stringify(m.condition)}`
    );
  }
});

test('ca12d: the askCue partners are untouched and still present', () => {
  const cues = (lorna.eventMappings || []).filter((m) => m.askCue === true);
  assert.ok(cues.length >= 6, `expected at least 6 askCue partners, got ${cues.length}`);
  for (const m of cues) {
    assert.ok(!m.condition.startsWith('false &&'), `askCue partner should keep its condition: ${m.askCueUntil}`);
  }
});
