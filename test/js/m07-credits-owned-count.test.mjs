// The debrief's "owned" credits row counts the unanswered operations: two when a
// tactical team was sent, three when none was.
// Run with: node test/js/m07-credits-owned-count.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario } from './helpers/mapping-sim.mjs';

// The music modules read window and build an AudioContext as they load.
globalThis.window = {};
const node = () => new Proxy(function () {}, { get: (t, k) => (k === 'value' ? 0 : node()), apply: () => node() });
globalThis.AudioContext = class { constructor() { return new Proxy(this, { get: () => node() }); } };
const { endingReplayOptions } = await import('../../public/break_escape/js/music/scenario-music-events.js');

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;

test('exactly one "owned" credits row, with the right count', { skip }, () => {
  assert.equal(scenario.globalVariables.team_assignment, '');
  const entry = scenario.music.events.find((e) => e.credits?.some((r) => r.text === 'MISSION COMPLETE'));
  const ended = { ...scenario.globalVariables, [entry.trigger.split(':')[1]]: true, debrief_stance: 'owned' };
  const owned = (team) => {
    const globals = { ...ended, team_assignment: team };
    window.gameState = { globalVariables: globals };
    return endingReplayOptions(scenario, globals, null).credits
      .map((r) => r.text).filter((t) => /^AGENT 0x00: Owned/.test(t));
  };

  for (const team of ['fracture', 'trojan_horse', 'meltdown']) {
    assert.deepEqual(owned(team), ['AGENT 0x00: Owned the two that went unanswered'], team);
  }
  assert.deepEqual(owned(''), ['AGENT 0x00: Owned the three that went unanswered']);
});
