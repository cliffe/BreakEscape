// m07 S6: Mercer's breaker sabotage. The feeder panel is armed by mercer_sabotage_started only, the 120 s clock
// always resolves once started, HaX mappings are appended last, the display variants lead with the loss.
// Run with: node --test test/js/m07-s6-mercer-sabotage.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const scada = () => scenario.rooms.scada_control;
const hax = () => npcsOf(scenario).find((n) => n.id === 'agent_0x99');

test('feeder panel is an esd button armed only by mercer_sabotage_started', { skip }, () => {
  const o = scada().objects.find((x) => x.id === 'feeder_reclose_panel');
  assert.equal(o.type, 'emergency-button');
  assert.equal(o.minigameData.interactionType, 'esd_button');
  assert.equal(o.minigameData.authVar, 'mercer_sabotage_started');
  assert.equal(o.minigameData.activatedVar, 'mercer_sabotage_reversed');
  assert.equal(scenario.globalVariables.mercer_sabotage_started, false, 'inert at the start');
  assert.equal(scenario.globalVariables.mercer_sabotage_reversed, false);
  const actions = o.minigameData.completionActions;
  assert.ok(actions.some((a) => a.type === 'set_global' && a.key === 'mercer_sabotage_reversed' && a.value === true));
  assert.ok(actions.some((a) => a.type === 'complete_task' && a.taskId === 'reverse_breakers'));
});

test('sabotage timers: start 3 s after cascade_armed; 120 s clock has no grid_saved term and cancels on reclose', { skip }, () => {
  const s = scenario.timers.find((t) => t.id === 'mercer_sabotage_start');
  assert.equal(s.startOnGlobal, 'cascade_armed');
  assert.equal(s.delayMs, 3000);
  assert.deepEqual(s.setGlobal, { mercer_sabotage_started: true });
  for (const term of ['!globalVars.grid_saved', '!globalVars.mercer_sabotage_started', '!globalVars.mercer_ko']) {
    assert.ok(s.condition.includes(term), term);
  }
  const c = scenario.timers.find((t) => t.id === 'mercer_breakers');
  assert.equal(c.startOnGlobal, 'mercer_sabotage_started');
  assert.equal(c.delayMs, 120000);
  const w = scenario.timers.find((t) => t.id === 'mercer_breakers_warn');
  assert.equal(c.delayMs - w.delayMs, 30000, 'warning fires with thirty seconds left');
  assert.equal(w.startOnGlobal, c.startOnGlobal);
  assert.equal(w.cancelOnGlobal, c.cancelOnGlobal);
  assert.equal(w.holdWhileForced, c.holdWhileForced);
  assert.deepEqual(w.setGlobal, { breakers_warned: true });
  assert.equal(c.cancelOnGlobal, 'mercer_sabotage_reversed');
  assert.deepEqual(c.setGlobal, { breakers_lost: true });
  assert.equal(c.showCountdown, true);
  assert.ok(!c.condition.includes('grid_saved'), 'the clock always resolves once started');
  // Chat open through zero: the loss waits 15 s of non-busy time, so it never lands on the close frame.
  assert.equal(c.waitUntilIdle, true);
  assert.equal(c.idleForMs, 15000, 'a 15 s grace after a chat closes past the deadline');
  assert.ok(c.idleMaxWaitMs > 0, 'capped so modal reopening cannot hold the loss off for good');
  assert.ok(w.condition.includes('!globalVars.breakers_lost'), 'the warning never fires after the loss');
});

test('breaker warning text names no number (it may fire on a chat close, not at 30 s left)', { skip }, () => {
  const row = hax().eventMappings.find((x) => x.eventPattern === 'global_variable_changed:breakers_warned');
  const msg = row.sendTimedMessage.message;
  assert.ok(!/thirty|30/i.test(msg), msg);
  assert.equal(msg, 'Root first. The feeders are a bonus if you have the seconds.');
});

test('HaX sabotage mappings are appended last, after the S5 Park mapping, all with globalVars. prefixes', { skip }, () => {
  const all = hax().eventMappings;
  // S7 appends its own mappings after these five, so anchor on the S5 Park mapping, not the end of the list.
  const parkIdx = all.map((x) => x.eventPattern).lastIndexOf('npc_ko:thomas_park');
  const m = all.slice(0, parkIdx + 6);
  const tail = m.slice(-5).map((x) => x.eventPattern);
  assert.deepEqual(tail, [
    'room_entered:scada_control',
    'global_variable_changed:mercer_sabotage_started',
    'global_variable_changed:breakers_lost',
    'global_variable_changed:mercer_sabotage_reversed',
    'global_variable_changed:mercer_sabotage_reversed',
  ]);
  assert.equal(m[m.length - 6].eventPattern, 'npc_ko:thomas_park', 'S5 mapping sits just before');
  assert.ok(m[m.length - 1].condition.includes('globalVars.breakers_lost') && !m[m.length - 1].condition.includes('!'));
  assert.ok(m[m.length - 2].condition.includes('!globalVars.breakers_lost'));
});

test('cascade display leads with the loss, then the running state; credits rows and aim exist', { skip }, () => {
  const d = scada().objects.find((x) => x.id === 'cascade_countdown_display');
  assert.equal(d.textVariants[0].condition, 'globalVars.breakers_lost && !globalVars.mercer_sabotage_reversed');
  assert.ok(d.textVariants[1].condition.includes('globalVars.mercer_sabotage_started'));
  const rows = JSON.stringify(scenario.endCredits || scenario);
  assert.ok(rows.includes('dark for two hours'));
  assert.ok(rows.includes('You reclosed the breakers Mercer opened.'));
  const aim = scenario.objectives.find((a) => a.aimId === 'reclose_the_feeders');
  assert.equal(aim.unlockCondition.globalVariable, 'mercer_sabotage_started');
  assert.equal(aim.tasks[0].taskId, 'reverse_breakers');
  assert.equal(aim.tasks[0].optional, true);
});
