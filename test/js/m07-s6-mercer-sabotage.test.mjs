// m07 S6: Mercer's breaker sabotage. The feeder panel is armed by mercer_sabotage_started only, the 120 s clock
// always resolves once started, HaX mappings are appended last, the display variants lead with the loss.
// Run with: node --test test/js/m07-s6-mercer-sabotage.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

// A visit made before the cascade leaves the chat parked at its hub, and a reload brings it back there, so the
// scenes that `start` routes to must be reachable from the hub too (docs/IDEAS_BACKLOG.md, "scenes a reopen misses").
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const firstLines = (file, knot, vars) => {
  const json = readFileSync(join(root, 'scenarios/m07_architects_gambit/ink', file), 'utf8').replace(/^\uFEFF/, '');
  const s = new Story(json);
  s.onError = () => {};
  for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
  s.ChoosePathString(knot);
  const out = [];
  while (s.canContinue) out.push(s.Continue().trim());
  return out.filter(Boolean).join('\n');
};

test('Mercer parked at his hub still plays the sabotage scene while the breakers are going', () => {
  const f = 'm07_npc_james_mercer.json';
  const on = { mercer_sabotage_started: true };
  const scene = firstLines(f, 'sabotage_running', on);
  assert.ok(scene.length > 0);
  assert.equal(firstLines(f, 'hub', on), scene);
  assert.notEqual(firstLines(f, 'hub', {}), scene, 'not before the cascade');
  assert.notEqual(firstLines(f, 'hub', { ...on, mercer_sabotage_reversed: true }), scene, 'not once reclosed');
  assert.notEqual(firstLines(f, 'hub', { ...on, breakers_lost: true }), scene, 'not once lost');
});

test('Park parked at his hub still plays the scene after the backup is cut', () => {
  const f = 'm07_npc_thomas_park.json';
  const scene = firstLines(f, 'after_cut', { backup_cut: true });
  assert.ok(scene.length > 0);
  for (const knot of ['hub', 'back_at_it', 'projection', 'last_chance']) {
    assert.equal(firstLines(f, knot, { backup_cut: true }), scene, `${knot} after the cut`);
    assert.notEqual(firstLines(f, knot, {}), scene, `${knot} before the cut`);
    assert.notEqual(firstLines(f, knot, { backup_cut: true, park_ko: true }), scene, `${knot} once he is down`);
  }
});

test('an X-closed Mercer chat reopens on the sabotage scene (last mapping, its own bark)', { skip }, () => {
  const m = npcsOf(scenario).find((n) => n.id === 'james_mercer').eventMappings;
  const row = m[m.length - 1];
  assert.equal(row.eventPattern, 'global_variable_changed:mercer_sabotage_started');
  assert.equal(row.targetKnot, 'sabotage_running');
  // With no bark of its own the row would shout the scene's first line, which the scene then repeats.
  assert.ok(row.bark && row.bark.trim().length > 0, 'an explicit bark');
  assert.ok(!firstLines('m07_npc_james_mercer.json', 'sabotage_running', { mercer_sabotage_started: true }).includes(row.bark));
  const run = (gg, value = true) => new Function('globalVars', 'value', `return !!(${row.condition});`)(gg, value);
  assert.ok(run({ mercer_ko: false, mercer_fate: '' }));
  assert.ok(!run({ mercer_ko: true, mercer_fate: '' }));
  assert.ok(!run({ mercer_ko: false, mercer_fate: 'x' }));
});
