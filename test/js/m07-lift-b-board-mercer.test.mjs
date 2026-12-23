// m07 lift slice B: L1 the Architect's tally and backup line on the situation board (first-match
// textVariants), L8 Mercer's tell 30 s before he leaves. New mapping rows are appended last.
// Run with: node test/js/m07-lift-b-board-mercer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const ev = (c, g) => new Function('globalVars', 'data', `return !!(${c});`)(g, {});
const board = Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === 'situation_board');
const pick = (g) => (board.textVariants.find((v) => ev(v.condition, g)) || { value: board.text }).value;
const mercer = () => npcsOf(scenario).find((n) => n.id === 'james_mercer').eventMappings;

test('L1: contact shows the tally, one team answered', { skip }, () => {
  const c = { architect_contact: true };
  assert.match(pick({ ...c, team_assignment: 'fracture' }), /FRACTURE \/ WASHINGTON: ANSWERED[^\n]*\nTROJAN HORSE \/ AUSTIN: UNANSWERED\nMELTDOWN \/ SAN FRANCISCO: UNANSWERED/);
  assert.match(pick({ ...c, team_assignment: 'trojan_horse' }), /FRACTURE \/ WASHINGTON: UNANSWERED\nTROJAN HORSE \/ AUSTIN: ANSWERED/);
  assert.match(pick({ ...c, team_assignment: 'meltdown' }), /MELTDOWN \/ SAN FRANCISCO: ANSWERED/);
  assert.match(pick({ ...c, team_assignment: 'trojan_horse', team_redirected: true }), /AUSTIN: ANSWERED \(SAFETYNET, MOVED\)/);
  assert.match(pick({ ...c, team_assignment: '' }), /FRACTURE \/ WASHINGTON: UNANSWERED\nTROJAN HORSE \/ AUSTIN: UNANSWERED\nMELTDOWN \/ SAN FRANCISCO: UNANSWERED/);
  assert.match(pick({ ...c, team_assignment: 'something_else' }), /REMOTE SESSION NOTE/, 'an unexpected value still gets a tally');
  assert.doesNotMatch(pick({}), /REMOTE SESSION NOTE/, 'pre-contact view has no tally');
  for (const t of ['fracture', 'trojan_horse', 'meltdown', '']) assert.match(pick({ ...c, team_assignment: t }), /ONLINE, 72 HOUR RATING/);
});

test('L1: after the cut the board never says ONLINE', { skip }, () => {
  const cut = { architect_contact: true, backup_cut: true };
  for (const t of ['fracture', 'trojan_horse', 'meltdown', '']) {
    const v = pick({ ...cut, team_assignment: t });
    assert.match(v, /OFFLINE -- TRANSFER SWITCH FAULT/);
    assert.doesNotMatch(v, /ONLINE/);
    assert.match(v, /REMOTE SESSION NOTE/);
  }
  assert.match(pick({ ...cut, team_assignment: 'trojan_horse', team_redirected: true }), /MOVED/);
  const expired = pick({ ...cut, countdown_expired: true, team_assignment: 'fracture' });
  assert.match(expired, /OFFLINE/);
  assert.match(expired, /01 SEATTLE METRO\nopen critical breakers\nEXECUTED/);
  assert.doesNotMatch(expired, /ONLINE/);
  const saved = pick({ ...cut, grid_saved: true });
  assert.match(saved, /OFFLINE/);
  assert.doesNotMatch(saved, /REMOTE SESSION NOTE|DISPLAY STATE/, 'saved: the default text with the backup line offline');
  // Expired without a cut keeps the old text.
  assert.match(pick({ countdown_expired: true, architect_contact: true }), /ONLINE, 72 HOUR RATING/);
});

test('The board caption never goes back to amber after contact', { skip }, () => {
  const cap = (g) => (board.observationVariants.find((v) => ev(v.condition, g)) || { value: board.observations }).value;
  assert.match(cap({ architect_contact: true }), /Red alarm light covers it\. A remote session/);
  const out = cap({ architect_contact: true, countdown_expired: true });
  assert.match(out, /Red alarm light covers it\. Seattle's panel, top left, has gone red\./);
  assert.doesNotMatch(out, /amber/);
  assert.match(cap({ countdown_expired: true }), /One panel, top left/);
  assert.match(cap({ architect_contact: true, countdown_expired: true, grid_saved: true }), /amber/);
});

test('L7 is gone: no walk-in row on scada_control, and there is one tell', { skip }, () => {
  const m = mercer();
  assert.ok(!m.some((x) => x.bark === 'They told me you were in the building.'));
  assert.ok(!m.some((x) => x.eventPattern === 'room_entered:scada_control' && x.bark));
  assert.equal(m.filter((x) => x.bark === "I'm not waiting here to be arrested.").length, 1, 'one tell row');
  // New rows go last: only the sabotage row comes after the tell.
  const tell = m.findIndex((x) => x.bark === "I'm not waiting here to be arrested.");
  assert.deepEqual(m.slice(tell + 1).map((x) => x.eventPattern), ['global_variable_changed:mercer_sabotage_started']);
});

test('L8: the tell is 30 s ahead of the unchanged 90 s leave row', { skip }, () => {
  const m = mercer();
  const tell = m.find((x) => x.bark === "I'm not waiting here to be arrested.");
  const leave = m.find((x) => x.eventPattern === 'room_exited' && x.setVisible === false);
  assert.equal(leave.delayMs, 90000);
  assert.equal(tell.eventPattern, 'room_exited');
  assert.equal(tell.delayMs, 60000);
  assert.equal(tell.bark, "I'm not waiting here to be arrested.");
  assert.equal(tell.onceOnly, undefined);
  assert.equal(tell.applyOnShow, true, 'the latch lands at show time, or the bark would read its own latch and be dropped');
  assert.deepEqual(tell.setGlobal, { mercer_tell_told: true });
  assert.equal(tell.fireDuringMinigame, true, 'the tell does not wait for a VM console to close');
  assert.equal(tell.overMinigame, true, 'and it is shown over it');
  assert.ok(!leave.fireDuringMinigame, 'he still leaves only once the panel is closed');
  assert.equal(scenario.globalVariables.mercer_tell_told, false);
  assert.equal(tell.condition, `${leave.condition.replace(' && !globalVars.debrief_requested', '')} && !globalVars.mercer_tell_told && !globalVars.debrief_requested`);
  const g = { mercer_deferred: true, grid_saved: true, in_scada_control: false, mercer_fate: '' };
  const d = { roomId: 'scada_control' };
  const run = (c, gg) => new Function('globalVars', 'data', `return !!(${c});`)(gg, d);
  assert.ok(run(tell.condition, g));
  assert.ok(!run(tell.condition, { ...g, mercer_tell_told: true }));
  assert.ok(!run(tell.condition, { ...g, in_scada_control: true }));
  assert.match(leave.condition, /&& !globalVars\.debrief_requested$/);
  assert.match(tell.condition, /&& !globalVars\.debrief_requested$/);
  assert.ok(run(leave.condition, g));
  assert.ok(!run(leave.condition, { ...g, debrief_requested: true }), 'leave row is off once the debrief is requested');
  assert.ok(!run(tell.condition, { ...g, debrief_requested: true }), 'tell row is off once the debrief is requested');
});
