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
  assert.match(lost[0], /twelve on Mercer's feeders went dark/);
  assert.doesNotMatch(lost[0], /breakers are holding/);
  const kept = fires({ countdown_expired: false, breakers_lost: false });
  assert.deepEqual(kept, ['Abort accepted. The sequence is cancelled and the transformers are holding. You stopped it.']);
});

test('HaX abort rows: the old row is retired by condition and the new rows are appended last', { skip }, () => {
  const maps = hax().eventMappings;
  const retired = grid().find((m) => m.condition === 'false');
  assert.ok(retired);
  // C-2 and B-3 (2026-12-19) appended seven rows after the abort tail.
  // m16 appended the flag-2 "now's the time" row; m3 appended the text-free verdict latch last.
  // m07 R3 minors appended four rows after that; R1 M1 appended the PIN-text delivery latch last.
  // m07 lift then appended four HaX rows after that.
  // Row 11 appended the shut-window text and the flag-3 twin.
  // The release fixes (23 Dec) appended one more: the text for Hollis knocked out once a badge is held.
  // Game 40 (F) appended two flag-2 rows for a listener handed in after the login.
  const last = maps[maps.length - 63];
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
  const lost = obj.textVariants.find((v) => v.value.includes('135 OF 147'));
  assert.ok(lost);
  assert.doesNotMatch(lost.value, /BREAKER STATE\nHOLDING/);
  assert.match(lost.value, /12 SUBSTATIONS OPEN/);
  // Disjoint from the countdown variant, so order does not matter.
  assert.ok(evalCond(lost.condition, { breakers_lost: true, countdown_expired: false }));
  assert.ok(!evalCond(lost.condition, { breakers_lost: true, countdown_expired: true }));
  assert.ok(!evalCond(lost.condition, { breakers_lost: false, countdown_expired: false }));
});

test('abort console text: feeders open but not yet lost does not claim the breakers are holding', { skip }, () => {
  const obj = (function find(o) {
    if (o && typeof o === 'object') {
      if (o.name === 'Sequence Abort Confirmation') return o;
      for (const v of Object.values(o)) { const r = find(v); if (r) return r; }
    }
    return null;
  })(scenario);
  const open = obj.textVariants.find((v) => v.value.includes('TRANSFORMERS HOLDING'));
  assert.ok(open);
  assert.doesNotMatch(open.value, /BREAKER STATE\nHOLDING/);
  assert.match(open.value, /NOT RECLOSED/);
  const live = { mercer_sabotage_started: true, mercer_sabotage_reversed: false, breakers_lost: false, countdown_expired: false };
  assert.ok(evalCond(open.condition, live));
  assert.ok(!evalCond(open.condition, { ...live, mercer_sabotage_reversed: true }));
  assert.ok(!evalCond(open.condition, { ...live, breakers_lost: true }));
  assert.ok(!evalCond(open.condition, { ...live, countdown_expired: true }));
  // Only one variant matches in each state.
  const hits = (g) => obj.textVariants.filter((v) => evalCond(v.condition, g)).length;
  assert.equal(hits(live), 1);
  assert.equal(hits({ ...live, mercer_sabotage_started: false }), 0);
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
  assert.match(lost, /Twelve substations went dark all the same/);
  assert.match(lost, /hundred and thirty-five/);
  assert.doesNotMatch(lost, /eight point four million/);
  const ok = signoff(false);
  assert.match(ok, /You saved eight point four million people/);
  assert.doesNotMatch(ok, /went dark/);
});

test('breakers_lost is declared in every m07 ink file that reads it', () => {
  for (const f of ['m07_architect_comms', 'm07_closing_debrief', 'm07_npc_james_mercer']) {
    const src = readFileSync(join(dir, 'ink', f + '.ink'), 'utf8');
    assert.match(src, /^VAR breakers_lost\b/m, f);
  }
});

// Proof B5: a reclose after the loss is allowed, so nothing may say the twelve are still dark or that crews closed them.
test('reclosed late: console, display and credits follow the reclose, and no HaX text claims a lasting outage', { skip }, () => {
  const late = { grid_saved: true, mercer_sabotage_started: true, mercer_sabotage_reversed: true, breakers_lost: true, countdown_expired: false };
  const objs = [];
  (function walk(o) { if (o && typeof o === 'object') { if (o.textVariants) objs.push(o); Object.values(o).forEach(walk); } })(scenario);
  const first = (list, g) => (list.find((v) => evalCond(v.condition, g)) || {}).value;
  const abort = objs.find((o) => o.name === 'Sequence Abort Confirmation');
  assert.equal(abort.textVariants.filter((v) => evalCond(v.condition, late)).length, 1);
  assert.match(first(abort.textVariants, late), /FEEDERS RECLOSED FROM THE CONTROL ROOM/);
  assert.match(first(abort.textVariants, { ...late, mercer_sabotage_reversed: false }), /CREWS RECLOSING BY HAND/);
  const disp = objs.find((o) => o.id === 'cascade_countdown_display');
  for (const list of [disp.textVariants, disp.observationVariants]) {
    assert.doesNotMatch(first(list, late), /crews/i);
    assert.match(first(list, { ...late, mercer_sabotage_reversed: false }), /crews/i);
  }
  for (const m of hax().eventMappings) {
    const t = m.sendTimedMessage && m.sendTimedMessage.message;
    if (t) assert.doesNotMatch(t, /substations are still (dark|down)|stay dark/);
  }
  const rows = [];
  (function walk(o) { if (o && typeof o === 'object') { if (Array.isArray(o.credits)) rows.push(...o.credits); Object.values(o).forEach(walk); } })(scenario);
  const feeders = (g) => rows.filter((r) => /^FEEDERS:/.test(r.text) && evalCond(r.condition, g)).map((r) => r.text);
  assert.deepEqual(feeders(late), ['FEEDERS: A dozen substations south of the city went dark before you reclosed them.']);
  assert.match(feeders({ ...late, mercer_sabotage_reversed: false }).join(), /before crews reclosed them/);
  assert.deepEqual(feeders({ ...late, breakers_lost: false }), ['FEEDERS: You reclosed the breakers Mercer opened.']);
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

test('HaX texts that said the grid held: with the feeders lost a lost variant fires and no held line does, and the reverse', { skip }, () => {
  const msgs = (pattern, g) => hax().eventMappings
    .filter((m) => m.eventPattern === pattern && m.sendTimedMessage && evalCond(m.condition, g))
    .map((m) => m.sendTimedMessage.message);
  const all = { flag1_submitted: true, flag2_submitted: true, flag3_submitted: true, flag4_submitted: true, endgame_clear: true, grid_saved: true, mercer_fate: 'arrested' };
  // Mercer knocked out after the abort.
  assert.deepEqual(msgs('npc_ko:james_mercer', { grid_saved: true, breakers_lost: true }), ["Mercer's on the floor. He can't undo the abort from there. The police can carry him down."]);
  assert.match(msgs('npc_ko:james_mercer', { grid_saved: true, breakers_lost: false }).join(), /He can't undo the abort from there/);
  // Missing-flag nag.
  const nagLost = msgs('global_variable_changed:grid_saved', { flag1_submitted: false, flag2_submitted: true, flag3_submitted: true, breakers_lost: true });
  assert.equal(nagLost.filter((t) => /Submit the rest/.test(t)).length, 1);
  assert.ok(nagLost.every((t) => !/Grid's held/.test(t)));
  assert.ok(nagLost.some((t) => /twelve substations went dark/.test(t)));
  assert.equal(msgs('global_variable_changed:grid_saved', { flag1_submitted: false, flag2_submitted: true, flag3_submitted: true, breakers_lost: false }).filter((t) => /^The abort's in\. Some of what/.test(t)).length, 1);
  // Abort after step one ran.
  const seattleLost = msgs('global_variable_changed:grid_saved', { countdown_expired: true, breakers_lost: true }).filter((t) => /Abort accepted/.test(t));
  assert.deepEqual(seattleLost, ["Abort accepted. Steps two to four are cancelled. Seattle is dark, and Mercer's feeders cost twelve more substations. The rest of the grid is lit."]);
  assert.match(msgs('global_variable_changed:grid_saved', { countdown_expired: true, breakers_lost: false }).filter((t) => /Abort accepted/.test(t)).join(), /the rest of the grid is safe/);
  // Sign-off nudges, with and without the intercept.
  for (const mole of [false, true]) {
    const lost = msgs('global_variable_changed:architect_signoff_done', { ...all, found_mole_evidence: mole, breakers_lost: true });
    assert.equal(lost.length, 1);
    assert.match(lost[0], /^Netherton wants you/);
    const held = msgs('global_variable_changed:architect_signoff_done', { ...all, found_mole_evidence: mole, breakers_lost: false });
    assert.equal(held.length, 1);
    assert.match(held[0], /^Netherton wants you/);
  }
});

test('abort console text after Seattle: the first matching variant keeps Seattle and admits the feeders', { skip }, () => {
  const obj = (function find(o) {
    if (o && typeof o === 'object') {
      if (o.name === 'Sequence Abort Confirmation') return o;
      for (const v of Object.values(o)) { const r = find(v); if (r) return r; }
    }
    return null;
  })(scenario);
  const base = { countdown_expired: true, breakers_lost: false, mercer_sabotage_started: false, mercer_sabotage_reversed: false };
  const states = [
    { ...base, breakers_lost: true, mercer_sabotage_started: true, mercer_sabotage_reversed: true },
    { ...base, breakers_lost: true, mercer_sabotage_started: true },
    { ...base, mercer_sabotage_started: true },
    base,
  ];
  for (const g of states) {
    const shown = obj.textVariants.find((v) => evalCond(v.condition, g)).value;
    assert.match(shown, /SEATTLE/);
    assert.equal(/12 SUBSTATIONS/.test(shown), g.breakers_lost, JSON.stringify(g));
    assert.doesNotMatch(shown, /135 OF 147|HOLDING/);
  }
});
