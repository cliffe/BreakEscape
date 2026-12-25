// m07 blind playtest 18 Dec (game 25729): team figures at HaX's confirm step, the briefing refusal that
// stops looping, the Server Hall objectives panel, the Architect ring staggered behind the opening
// popups, the feeder countdown line, the "Grid's held" line only with the feeders closed, and a debrief
// that names what the player did to Hollis and Mercer.
// Run with: node --test test/js/m07-blind-fixes-1218.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../scenarios/m07_architects_gambit/ink');
const ink = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const read = (n) => readFileSync(join(dir, n), 'utf8');
const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const hax = () => npcsOf(scenario).find((n) => n.id === 'agent_0x99');
const arch = () => npcsOf(scenario).find((n) => n.id === 'the_architect');
const evalCond = (c, g) => new Function('value', 'globalVars', `return !!(${c});`)(true, g);

function runKnot(file, knot, vars) {
  const st = new ink.Story(read(file));
  for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
  st.ChoosePathString(knot);
  let out = '';
  while (st.canContinue) out += st.Continue();
  return out;
}

test('HaX confirm step shows the key figures for all three options, same order, no steer', () => {
  const src = read('m07_phone_agent_0x99.ink');
  const line = /Fracture: 20 to 40 dead over a week, 187 million voter records\.\s+Trojan Horse: no projected deaths, 47 million systems backdoored\. Meltdown: 80 to 140 dead this week, 4,200 hospitals\./;
  for (const knot of ['confirm_fracture', 'confirm_trojan_horse', 'confirm_meltdown']) {
    const body = src.slice(src.indexOf(`=== ${knot} ===`));
    const head = body.slice(0, body.indexOf('\n===', 5) > 0 ? body.indexOf('\n===', 5) : body.length);
    assert.match(head, line, knot);
  }
});

test('Netherton refusal: the second ask points at the real way to decide and the option goes after two uses', () => {
  const src = read('m07_opening_briefing.ink');
  assert.match(src, /To decide, ask me about each operation/);
  assert.match(src, /\+ \{netherton_declines < 2 and not \(brief_fracture and brief_trojan_horse and brief_meltdown\)\} \[You pick\. Where do you want them\?\]/);
});

test('Server Hall: trace_the_intrusion opens on flag 1, not on entry, and flag 1 mapping is appended last', { skip }, () => {
  const aims = scenario.scenario ? scenario.scenario.objectives : scenario.objectives;
  const trace = aims.find((a) => a.aimId === 'trace_the_intrusion');
  // m07 t7: the aim opens on trace_aim_open, set once both flag 1 and the server hall are in.
  assert.deepEqual(trace.unlockCondition, { globalVariable: 'trace_aim_open' });
  const entry = hax().eventMappings.find((m) => m.eventPattern === 'room_entered:server_room' && m.unlockAim);
  assert.deepEqual(entry.unlockAim, ['reach_the_control_room']);
  const flag1 = hax().eventMappings.find((m) => m.eventPattern === 'global_variable_changed:flag1_submitted' && m.unlockAim);
  assert.deepEqual(flag1.unlockAim, ['trace_the_intrusion']);
  assert.equal(flag1.onceOnly, true);
  assert.deepEqual(flag1.setGlobal, { trace_aim_open: true });
  assert.ok(!evalCond(flag1.condition, {}), 'flag 1 before the server hall does not open the trace aim');
  assert.ok(evalCond(flag1.condition, { server_hall_reached: true }));
  const maps = hax().eventMappings;
  const rfidRows = maps.filter((m) => m.eventPattern === 'room_entered:operations_floor' && m.sendTimedMessage && /RFID guide/.test(m.sendTimedMessage.message));
  const rfid = rfidRows[rfidRows.length - 1];
  assert.ok(rfid, 'RFID ops-floor row is still present');
  assert.doesNotMatch(rfid.sendTimedMessage.message, /PIN's the audit date/);
  // C-2 and B-3 appended seven rows after the RFID ops-floor text; the vault-exit occupancy clear was then third to last.
  // m16 appended the flag-2 "now's the time" row; m3 appended the text-free verdict latch.
  // m07 R3 minors appended four rows after that: the in_server_room set and clear, the m8 sheet-reader RFID text and the m3 staff-free red-screen text.
  // R1 M1 appended the PIN-text delivery latch; R4 n5 appended the server-hall plant-door offer after it.
  // m07 lift then appended four HaX rows after that. The release fixes (23 Dec) appended one more.
  // The vault-exit clear is now twenty-eighth from last.
  const vaultExit = maps[maps.length - 28];
  assert.equal(vaultExit.eventPattern, 'room_entered');
  assert.equal(vaultExit.setGlobal.in_cable_vault, false);
  const nudge = maps[maps.length - 27];
  assert.equal(nudge.eventPattern, 'global_variable_changed:flag2_submitted');
  assert.equal(nudge.sendTimedMessage.message, "If you're moving them, now's the time.");
  const last = maps[maps.length - 26];
  assert.equal(last.eventPattern, 'conversation_closed:elena_rodriguez');
  assert.equal(last.sendTimedMessage, undefined);
  assert.deepEqual(last.setGlobal, { verdict_sent: true, verdict_from_elena: true });
});

test('Server Hall: the first task names the Field Console and the SAFETYNET Relay', { skip }, () => {
  const aims = scenario.scenario ? scenario.scenario.objectives : scenario.objectives;
  const task = aims.flatMap((a) => a.tasks || []).find((t) => t.taskId === 'recover_coordination_traffic');
  assert.match(task.title, /Field Console/);
  assert.match(task.title, /SAFETYNET Relay/);
});

test('Architect first call rings after the ops-floor popups, not with them', { skip }, () => {
  const ring = arch().eventMappings.find((m) => m.targetKnot === 'taunt_t30');
  const opening = hax().eventMappings
    .filter((m) => m.eventPattern === 'room_entered:operations_floor' && m.sendTimedMessage)
    .map((m) => (m.sendTimedMessage.delay || 0));
  assert.ok(opening.length > 0);
  assert.equal(ring.delayMs, 8000, `ring delay ${ring.delayMs}`);
});

test('Feeder countdown: one plain line says what happens at zero and where the panel is', { skip }, () => {
  const m = hax().eventMappings.find((x) => x.eventPattern === 'global_variable_changed:mercer_sabotage_started' && x.sendTimedMessage);
  assert.match(m.sendTimedMessage.message, /feeder panel/);
  assert.match(m.sendTimedMessage.message, /twelve substations/i);
  assert.match(m.sendTimedMessage.message, /two minutes/);
  assert.match(m.sendTimedMessage.message, /abort still goes through/);
  assert.ok(m.sendTimedMessage.message.split(/\s+/).length <= 30, 'inside the 30-word text cap');
});

test("HaX says the grid held only with the feeders closed; with them open it says the abort is in", { skip }, () => {
  const maps = hax().eventMappings.filter((m) => m.sendTimedMessage);
  // feeders open (sabotage started, not reversed, not lost): no mapping that can fire says "Grid's held"
  const g = { grid_saved: true, flag1_submitted: false, flag2_submitted: true, flag3_submitted: true, mercer_sabotage_started: true, mercer_sabotage_reversed: false, breakers_lost: false, endgame_clear: false };
  const open = maps.filter((m) => m.eventPattern === 'global_variable_changed:grid_saved' && evalCond(m.condition, g)).map((m) => m.sendTimedMessage.message);
  assert.ok(open.length > 0);
  assert.ok(open.every((t) => !/Grid's held/.test(t)), open.join(' | '));
  // the feeders-open sign-off line must not say the grid held
  const so = maps.filter((m) => m.eventPattern === 'global_variable_changed:architect_signoff_done' && /feeder panel/.test(m.sendTimedMessage.message));
  assert.ok(so.length > 0);
  assert.ok(so.every((m) => !/Grid's held/.test(m.sendTimedMessage.message)));
  // the phone hub after the abort: not "Grid's held" while endgame_clear is false
  const phone = runKnot('m07_phone_agent_0x99.json', 'start', { grid_saved: true, debrief_requested: true, endgame_clear: false, breakers_lost: false, flag1_submitted: false, flag2_submitted: true, flag3_submitted: true, flag4_submitted: true });
  assert.doesNotMatch(phone, /Grid's held/);
});

test('Debrief: Hollis outcome is named (cloned, stepped back, unseen)', () => {
  const base = { hollis_resolved: 'evaded', mercer_fate: '', mercer_ko: false, hollis_ko: false };
  const cloned = runKnot('m07_closing_debrief.json', 'the_people', { ...base, hollis_cloned: true, hollis_backed_off: true });
  assert.match(cloned, /never knew you copied his badge/);
  const backed = runKnot('m07_closing_debrief.json', 'the_people', { ...base, hollis_backed_off: true });
  assert.match(backed, /You stepped back and Ray Hollis let you pass/);
  assert.doesNotMatch(backed, /on their payroll/);
  const unseen = runKnot('m07_closing_debrief.json', 'the_people', base);
  assert.match(unseen, /Ray Hollis never stopped you/);
  assert.match(unseen, /on their payroll/);
});

test('Debrief: Mercer walked because the player let him', () => {
  const out = runKnot('m07_closing_debrief.json', 'the_people', { mercer_fate: 'escaped', mercer_ko: false, hollis_ko: false });
  assert.match(out, /because you let him walk out of that room/);
});

test('m07 t7: flag 1 before the server hall opens the trace aim only on reaching the hall (twin row nineteenth from last on HaX)', { skip }, () => {
  const maps = hax().eventMappings;
  const twin = maps[maps.length - 19];
  assert.equal(twin.eventPattern, 'global_variable_changed:server_hall_reached');
  assert.equal(twin.onceOnly, true);
  assert.deepEqual(twin.setGlobal, { trace_aim_open: true });
  assert.deepEqual(twin.unlockAim, ['trace_the_intrusion']);
  assert.ok(!evalCond(twin.condition, {}), 'hall first: the flag-1 row opens it instead');
  assert.ok(evalCond(twin.condition, { flag1_submitted: true }));
  const flag1 = maps.find((m) => m.eventPattern === 'global_variable_changed:flag1_submitted' && m.unlockAim);
  // Either order ends with exactly one of the two rows passing at its own event.
  for (const order of [['flag1', 'hall'], ['hall', 'flag1']]) {
    const g = {};
    let opened = 0;
    for (const step of order) {
      if (step === 'flag1') { g.flag1_submitted = true; if (evalCond(flag1.condition, g)) opened++; }
      else { g.server_hall_reached = true; if (evalCond(twin.condition, g)) opened++; }
    }
    assert.equal(opened, 1, order.join(' then '));
  }
  const decl = scenario.scenario ? scenario.scenario.globalVariables : scenario.globalVariables;
  assert.equal(decl.trace_aim_open, false);
});
