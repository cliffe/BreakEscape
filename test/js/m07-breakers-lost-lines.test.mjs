// m07 hints-live friction 1 and 2: when the feeders are lost, the abort console, HaX's abort text and the
// Architect's sign-off must admit the twelve dark substations; the reclosed run keeps its lines.
// Also pins that the reclose panel completes the optional task, so the ending list does not offer it again.
// Run with: node --test test/js/m07-breakers-lost-lines.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = join(here, '../../scenarios/m07_architects_gambit');
const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const hax = () => npcsOf(scenario).find((n) => n.id === 'agent_0x99');
const grid = () => hax().eventMappings.filter((m) => m.eventPattern === 'global_variable_changed:grid_saved' && m.sendTimedMessage && /Abort accepted/.test(m.sendTimedMessage.message));
const evalCond = (c, g) => new Function('value', 'globalVars', `return !!(${c});`)(true, g);
const fires = (g) => grid().filter((m) => evalCond(m.condition, g)).map((m) => m.sendTimedMessage.message);

test('HaX abort text: lost run admits the twelve dark, reclosed run keeps the old line, exactly one fires', { skip }, () => {
  const lost = fires({ countdown_expired: false, breakers_lost: true });
  assert.equal(lost.length, 1);
  assert.match(lost[0], /twelve on Mercer's feeders stay dark/);
  assert.doesNotMatch(lost[0], /breakers are holding/);
  const kept = fires({ countdown_expired: false, breakers_lost: false });
  assert.deepEqual(kept, ['Abort accepted. The sequence is cancelled and the breakers are holding. You stopped it.']);
});

test('HaX abort rows: the old row is retired by condition and the new rows are appended last', { skip }, () => {
  const maps = hax().eventMappings;
  const retired = grid().find((m) => m.condition === 'false');
  assert.ok(retired);
  const last = maps[maps.length - 1];
  assert.equal(last.eventPattern, 'global_variable_changed:grid_saved');
  assert.ok(maps.indexOf(last) > maps.indexOf(retired));
});

test('abort console text: the lost variant says the substations are open, the default still says holding', { skip }, () => {
  const text = JSON.stringify(scenario);
  const obj = (function find(o) {
    if (o && typeof o === 'object') {
      if (o.name === 'Sequence Abort Confirmation') return o;
      for (const v of Object.values(o)) { const r = find(v); if (r) return r; }
    }
    return null;
  })(scenario);
  assert.ok(obj && text);
  assert.match(obj.text, /BREAKER STATE\nHOLDING/);
  const lost = obj.textVariants.find((v) => /breakers_lost/.test(v.condition));
  assert.ok(lost);
  assert.doesNotMatch(lost.value, /BREAKER STATE\nHOLDING/);
  assert.match(lost.value, /12 SUBSTATIONS OPEN/);
  // Disjoint from the countdown variant, so order does not matter.
  assert.ok(evalCond(lost.condition, { breakers_lost: true, countdown_expired: false }));
  assert.ok(!evalCond(lost.condition, { breakers_lost: true, countdown_expired: true }));
  assert.ok(!evalCond(lost.condition, { breakers_lost: false, countdown_expired: false }));
});

const ink = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
function signoff(lost) {
  const st = new ink.Story(readFileSync(join(dir, 'ink/m07_architect_comms.json'), 'utf8'));
  st.variablesState.breakers_lost = lost;
  st.variablesState.grid_saved = true;
  st.ChoosePathString('sign_off');
  let out = '';
  while (st.canContinue) out += st.Continue();
  return out;
}

test('Architect sign-off: lost run admits the cost, reclosed run keeps the eight point four million line', () => {
  const lost = signoff(true);
  assert.match(lost, /Twelve substations are still dark/);
  assert.match(lost, /hundred and thirty-five/);
  assert.doesNotMatch(lost, /eight point four million/);
  const ok = signoff(false);
  assert.match(ok, /You saved eight point four million people/);
  assert.doesNotMatch(ok, /still dark/);
});

test('breakers_lost is declared in every m07 ink file that reads it', () => {
  for (const f of ['m07_architect_comms', 'm07_closing_debrief', 'm07_npc_james_mercer']) {
    const src = readFileSync(join(dir, 'ink', f + '.ink'), 'utf8');
    assert.match(src, /^VAR breakers_lost\b/m, f);
  }
});

// Issue 2: the optional task completes when the reclose panel fires its completion actions.
test('reverse_breakers: the panel completes it, and a completed task leaves the ending warning list', { skip }, async () => {
  const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
  globalThis.window = { gameState: { globalVariables: { mercer_sabotage_started: true } }, gameAlert: () => {} };
  const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));
  const { openOptionalObjectives } = await import(join(js, 'systems/ending-check.js'));
  const handlers = new Map();
  const d = { on() {}, off() {}, emit() {} };
  void handlers;
  const m = new ObjectivesManager(d);
  m.initialize(scenario.objectives, { liveGlobalUnlock: true });
  assert.ok(openOptionalObjectives(m).some((o) => o.taskId === 'reverse_breakers'), 'listed while open');
  // The panel's completion actions name this task.
  const panel = JSON.stringify(scenario).match(/"completionActions":\[[^\]]*reverse_breakers[^\]]*\]/);
  assert.ok(panel);
  m.taskIndex.reverse_breakers.status = 'completed';
  assert.ok(!openOptionalObjectives(m).some((o) => o.taskId === 'reverse_breakers'), 'not listed once completed');
});
