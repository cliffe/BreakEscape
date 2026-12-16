// m07 F3 (VM tester's run): the optional aim reclose_the_feeders stayed locked in play.
// Its unlockCondition is the global mercer_sabotage_started, nothing calls unlockAim for it,
// and the objectives manager only watched the global in lab games (a `social` block). m07 now
// sets "liveGlobalUnlock": true at the top of its scenario and game.js passes it through.
// This runs the real ObjectivesManager on m07's own aims: it fails on the old wiring
// (scenario flag missing, or the manager not live) and covers the two orders: the global
// turning true in play, and already true when the objectives load.
// Run with: node --test test/js/m07-feeder-aim-live-unlock.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario } from './helpers/mapping-sim.mjs';
import { shimAim } from './helpers/aim-shim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = { gameState: { globalVariables: {} }, gameAlert: () => {} };
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));

function dispatcher() {
  const handlers = new Map();
  return {
    on(n, f) { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); },
    off(n, f) { handlers.set(n, (handlers.get(n) || []).filter((x) => x !== f)); },
    emit(n, d) { (handlers.get(n) || []).slice().forEach((f) => f(d)); },
  };
}

// The same expression game.js passes to initialize(); the gate test pins the source itself.
const live = (s) => !!s.social || s.liveGlobalUnlock === true;

test('m07 opts in to live global unlocks at the top of its scenario', { skip }, () => {
  assert.equal(scenario.liveGlobalUnlock, true);
  assert.equal(live(scenario), true);
});

test('the feeder aim opens when mercer_sabotage_started turns true in play', { skip }, () => {
  window.gameState.globalVariables = { mercer_sabotage_started: false };
  window.gameState.objectives = null;
  const d = dispatcher();
  const m = new ObjectivesManager(d);
  m.initialize(scenario.objectives, { liveGlobalUnlock: live(scenario) });
  assert.equal(m.aimIndex.reclose_the_feeders.status, 'locked');
  window.gameState.globalVariables.mercer_sabotage_started = true;
  d.emit('global_variable_changed:mercer_sabotage_started', { name: 'mercer_sabotage_started', value: true });
  assert.equal(m.aimIndex.reclose_the_feeders.status, 'active');
  assert.equal(m.taskIndex.reverse_breakers.status, 'active');
});

test('the feeder aim opens at once when the global was already true before the objectives loaded', { skip }, () => {
  window.gameState.globalVariables = { mercer_sabotage_started: true };
  window.gameState.objectives = null;
  const m = new ObjectivesManager(dispatcher());
  m.initialize(scenario.objectives, { liveGlobalUnlock: live(scenario) });
  assert.equal(m.aimIndex.reclose_the_feeders.status, 'active');
});

test('old wiring (not live) leaves the aim locked after the global turns true', { skip }, () => {
  window.gameState.globalVariables = { mercer_sabotage_started: false };
  window.gameState.objectives = null;
  const d = dispatcher();
  const m = new ObjectivesManager(d);
  m.initialize(scenario.objectives, { liveGlobalUnlock: false });
  window.gameState.globalVariables.mercer_sabotage_started = true;
  d.emit('global_variable_changed:mercer_sabotage_started', { name: 'mercer_sabotage_started', value: true });
  assert.equal(m.aimIndex.reclose_the_feeders.status, 'locked');
});
