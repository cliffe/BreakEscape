// m09 PX lift, Slice B (R5 revised): Dillard's three relays, the stripped walk-in, Tran's latch and closet bark,
// the closet reader and the two new globals. Plain node, no engine imports.
// Run with: node test/js/m09-px-lift-r5.test.mjs

import { readFileSync } from 'node:fs';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const mission = join(root, 'scenarios/m09_digital_archaeology');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const rendered = execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
  join(mission, 'scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() });
const scenario = JSON.parse(rendered); // a stray comma after the walk-in edit would throw here
const G = scenario.globalVariables;
const npcOf = (room, id) => scenario.rooms[room].npcs.find(n => n.id === id);
const guard = npcOf('open_stacks', 'archive_guard');
const tran = npcOf('server_closet', 'jesse_tran');
const reader = scenario.rooms.open_stacks.objects.find(o => o.id === 'closet_reader');

// The engine's mapping evaluator is &&-only (npc-manager.js safeEvaluateCondition).
function holds(cond, globalVars) {
  assert.ok(!/[()]|\|\|/.test(cond), `condition must be &&-only: ${cond}`);
  return new Function('globalVars', `return (${cond});`)(globalVars);
}

test('Dillard: walk-in keeps its index, has no chat, and has no trailing comma', () => {
  const m = guard.eventMappings;
  assert.equal(m[0].eventPattern, 'global_variable_changed:tran_alerted');
  assert.deepEqual(m[0].walkIn, { from: 'loading_dock' });
  assert.equal(m[0].conversationMode, undefined);
  assert.equal(m[0].targetKnot, undefined);
  assert.equal(m[1].setVisible, true);
});

test('Dillard: the three relays keep their places, in order, same opener', () => {
  const m = guard.eventMappings;
  assert.equal(m.length, 15);
  const relays = m.slice(2, 5);
  for (const r of relays) {
    assert.equal(r.eventPattern, 'room_entered:open_stacks');
    // PX R5 N8: the knot ends in a choice; only the choice latches archive_guard_warned,
    // so the opener can't be closed and a reload before a choice asks again.
    assert.equal(r.onceOnly, undefined);
    assert.equal(r.disableClose, true);
    assert.equal(r.conversationMode, 'person-chat');
    assert.equal(r.targetKnot, 'start');
    assert.ok(r.condition.includes('globalVars.tran_alerted'));
    assert.ok(r.condition.includes('!globalVars.archive_guard_warned'));
    assert.ok(r.condition.includes('!globalVars.archive_guard_ko'));
  }
  assert.ok(relays[0].condition.includes('!globalVars.beta_wipe_started'));
  assert.ok(relays[1].condition.includes('globalVars.beta_uplink_cut'));
  assert.ok(relays[2].condition.includes('globalVars.beta_wiped'));
});

test('Dillard: no relay is true while the race is running, one is true before and after', () => {
  const relays = guard.eventMappings.slice(2, 5);
  const base = { tran_alerted: true, archive_guard_ko: false, archive_guard_warned: false };
  const race = { ...base, beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false };
  assert.deepEqual(relays.map(r => holds(r.condition, race)), [false, false, false]);
  const pre = { ...base, beta_wipe_started: false, beta_uplink_cut: false, beta_wiped: false };
  assert.deepEqual(relays.map(r => holds(r.condition, pre)), [true, false, false]);
  const cut = { ...base, beta_wipe_started: true, beta_uplink_cut: true, beta_wiped: false };
  assert.deepEqual(relays.map(r => holds(r.condition, cut)), [false, true, false]);
  const wiped = { ...base, beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: true };
  assert.deepEqual(relays.map(r => holds(r.condition, wiped)), [false, false, true]);
  // exhaustive: with the race running and neither end flag set, no combination of the other globals passes
  for (const a of [true, false]) for (const k of [true, false]) for (const w of [true, false]) {
    const g = { tran_alerted: a, archive_guard_ko: k, archive_guard_warned: w, beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false };
    for (const r of relays) assert.equal(holds(r.condition, g), false);
  }
});

test('Dillard: the ink asks first and latches archive_guard_warned only on a choice', () => {
  const ink = readFileSync(join(mission, 'ink/m09_archive_guard.ink'), 'utf8');
  assert.ok(ink.includes('VAR archive_guard_warned = false'));
  const start = ink.slice(ink.indexOf('=== start ==='), ink.indexOf('=== back_again ==='));
  const opener = start.slice(0, start.indexOf('\n+'));
  // nothing before the first choice latches or turns him hostile (PX R5 N8)
  assert.ok(!opener.includes('#set_global'));
  assert.ok(!opener.includes('#hostile'));
  // every choice latches the warning; the fight choice tags #hostile above his line
  const choices = start.split('\n+').slice(1);
  assert.equal(choices.length, 3);
  for (const c of choices) assert.ok(c.includes('#set_global:archive_guard_warned:true'));
  const fight = choices.find(c => c.includes("I'm not going anywhere"));
  assert.ok(fight.indexOf('#hostile:archive_guard') < fight.indexOf('Lyle Dillard:'));
});

test('Dillard: back-off and walk-out rows come last, && only', () => {
  const [b1, b2, b3, walk] = guard.eventMappings.slice(5);
  for (const r of [b1, b2, b3]) {
    assert.equal(r.eventPattern, 'room_entered:open_stacks');
    assert.equal(r.targetKnot, 'back_again');
    assert.ok(r.condition.includes('globalVars.archive_guard_backed_off'));
    assert.ok(r.condition.includes('!globalVars.archive_guard_ko'));
  }
  const race = { archive_guard_backed_off: true, archive_guard_ko: false, beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false };
  for (const r of [b1, b2, b3]) assert.equal(holds(r.condition, race), false);
  assert.equal(walk.eventPattern, 'global_variable_changed:archive_guard_walked');
  assert.equal(walk.walkOut.to, 'loading_dock');
  assert.ok(guard.eventMappings[1].condition.includes('!globalVars.archive_guard_walked'));
});

test('Dillard: ten-seconds rows and cut-off rows, last, && only, never during the race', () => {
  const tail = guard.eventMappings.slice(9);
  const ten = tail.slice(0, 3), cut = tail.slice(3);
  assert.equal(cut.length, 3);
  for (const r of ten) {
    assert.equal(r.eventPattern, 'global_variable_changed:archive_guard_backed_off');
    assert.equal(r.delayMs, 10000);
    assert.equal(r.whenInView, undefined);
    assert.equal(r.targetKnot, 'back_again');
  }
  for (const r of cut) {
    assert.equal(r.eventPattern, 'conversation_closed:archive_guard');
    assert.equal(r.delayMs, 1500);
    assert.equal(r.disableClose, true);
    assert.equal(r.targetKnot, 'start');
  }
  const holdsWith = (r, g) => new Function('value', 'globalVars', `return (${r.condition});`)(true, g);
  const base = { tran_alerted: true, archive_guard_ko: false, archive_guard_warned: false, archive_guard_backed_off: true,
    beta_wipe_started: false, beta_uplink_cut: false, beta_wiped: false, player_in_open_stacks: true };
  for (const rows of [ten, cut]) {
    assert.deepEqual(rows.map(r => holdsWith(r, base)), [true, false, false]);
    assert.deepEqual(rows.map(r => holdsWith(r, { ...base, beta_wipe_started: true })), [false, false, false]);
    assert.deepEqual(rows.map(r => holdsWith(r, { ...base, beta_wipe_started: true, beta_uplink_cut: true })), [false, true, false]);
    assert.deepEqual(rows.map(r => holdsWith(r, { ...base, archive_guard_ko: true })), [false, false, false]);
  }
  // back_again cleared the flag, or a choice was made: the pending row drops on its re-check
  assert.equal(holdsWith(ten[0], { ...base, archive_guard_backed_off: false }), false);
  assert.equal(holdsWith(cut[0], { ...base, archive_guard_warned: true }), false);
  // left the stacks before the ten-second mark
  assert.equal(holdsWith(ten[0], { ...base, player_in_open_stacks: false }), false);
});

test('room trackers have no cooldown, so quick doorway crossings never leave them stale', () => {
  const hax = scenario.rooms.loading_dock.npcs.find(n => n.id === 'agent_0x99');
  const rows = hax.eventMappings.filter(m => m.setGlobal && ('player_in_open_stacks' in m.setGlobal || 'player_in_server_closet' in m.setGlobal));
  assert.equal(rows.length, 7);
  for (const r of rows) assert.equal(r.cooldown, 0, `${r.eventPattern} needs "cooldown": 0`);
});

test('Dillard: tapped again after backing off, start goes straight to the fight', () => {
  const ink = readFileSync(join(mission, 'ink/m09_archive_guard.ink'), 'utf8');
  const start = ink.slice(ink.indexOf('=== start ==='), ink.indexOf('=== back_again ==='));
  const first = start.split('\n').slice(1).find(l => l.trim() && !l.trim().startsWith('//'));
  assert.equal(first, '{archive_guard_backed_off: -> back_again}');
});

test('Tran: the closet latch, then the retired rows, keep their places', () => {
  const [latch, oldBark, oldReact] = tran.eventMappings.slice(3, 6);
  assert.equal(latch.eventPattern, 'room_entered:server_closet');
  assert.equal(latch.onceOnly, true);
  assert.deepEqual(latch.setGlobal, { server_closet_entered: true });
  assert.equal(oldBark.eventPattern, 'room_entered:server_closet');
  assert.equal(oldBark.condition, 'false');
  assert.equal(oldReact.eventPattern, 'global_variable_changed:beta_uplink_cut');
  assert.equal(oldReact.condition, 'false');
});

test('Tran: the closet warning fires during the race only, once, and records that it was shown', () => {
  const bark = tran.eventMappings.find(m => m.eventPattern === 'room_entered:server_closet' && m.bark && m.condition !== 'false');
  assert.equal(bark.onceOnly, true);
  assert.equal(bark.applyOnShow, true);
  assert.deepEqual(bark.setGlobal, { tran_uplink_warned: true });
  assert.equal(bark.patrolOverride, undefined);
  assert.equal(bark.conversationMode, undefined);
  const race = { beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false, tran_outcome: 'left', tran_hostile: false, tran_uplink_warned: false };
  assert.equal(holds(bark.condition, race), true);
  for (const off of [{ beta_wipe_started: false }, { beta_uplink_cut: true }, { beta_wiped: true },
    { tran_outcome: 'talked' }, { tran_hostile: true }, { tran_uplink_warned: true }]) {
    assert.equal(holds(bark.condition, { ...race, ...off }), false, JSON.stringify(off));
  }
});

test('Tran: the old open-stacks bark is gone', () => {
  assert.ok(!tran.eventMappings.some(m => /open_stacks/.test(m.eventPattern || '')));
});

test('closet reader: last object in open_stacks, variants keyed on the latch, no lock', () => {
  const objs = scenario.rooms.open_stacks.objects;
  assert.equal(objs[objs.length - 1].id, 'closet_reader');
  assert.equal(reader.type, 'notes');
  assert.equal(reader.sprite, 'hq_badge_reader1');
  assert.equal(reader.takeable, false);
  assert.ok(reader.textVariants[0].condition.includes('!globalVars.server_closet_entered'));
  // fix R1 m1/m2: the fact is shown once (text only) and nothing gates it on the Recruiter's call
  assert.equal(reader.observationVariants, undefined);
  assert.ok(!reader.textVariants[0].condition.includes('deck_choice_made'));
  assert.ok(reader.textVariants[0].condition.includes("globalVars.tran_outcome === 'left'"));
  assert.ok(!/Authorised contractors only/.test(reader.textVariants[0].value));
  assert.ok(/Still in/.test(reader.textVariants[0].value));
});

test('globals: the two defaults exist and stay out of exportGlobals', () => {
  assert.equal(G.server_closet_entered, false);
  assert.equal(G.archive_guard_warned, false);
  assert.ok(!scenario.exportGlobals.includes('server_closet_entered'));
  assert.ok(!scenario.exportGlobals.includes('archive_guard_warned'));
});

test('no closet lock was added', () => {
  assert.ok(!rendered.includes('tran_closet_locked'));
  const c = scenario.rooms.server_closet;
  assert.equal(c.locked, undefined);
  assert.equal(c.lockType, undefined);
  assert.equal(c.requires, undefined);
});

test('the rack and lighting variants for the race are disjoint from the end states', () => {
  const rack = scenario.rooms.salvage_cage.objects.find(o => o.id === 'tomb_beta_rack');
  const states = [
    { beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: false },
    { beta_wipe_started: true, beta_uplink_cut: true, beta_wiped: false },
    { beta_wipe_started: true, beta_uplink_cut: false, beta_wiped: true },
  ];
  for (const g of states) {
    const hits = rack.observationVariants.filter(v => holds(v.condition, g));
    assert.ok(hits.length >= 1);
    // first match wins in the engine: the race text must show only in the running state
    const first = hits[0].value;
    assert.equal(/racing/.test(first), g.beta_wipe_started && !g.beta_uplink_cut && !g.beta_wiped);
  }
  // fix R1 m5: salvage rack lighting variants never overlap. The first two are conditional and must be
  // mutually exclusive; the third is the unconditional fallback, used only when neither holds.
  const rackLight = scenario.rooms.salvage_cage.lighting.emitters.server_rack;
  assert.equal(rackLight.length, 3);
  assert.equal(rackLight[2].condition, undefined);
  for (const s of [true, false]) for (const c of [true, false]) for (const w of [true, false]) {
    const g = { beta_wipe_started: s, beta_uplink_cut: c, beta_wiped: w };
    const holding = rackLight.slice(0, 2).filter(v => holds(v.condition, g));
    assert.ok(holding.length <= 1, `rack light variants overlap at ${JSON.stringify(g)}`);
  }
  const lead = scenario.rooms.server_closet.lighting.emitters.beta_uplink_lead[0].condition;
  assert.equal(holds(lead, states[0]), true);
  assert.equal(holds(lead, states[1]), false);
  assert.equal(holds(lead, states[2]), false);
});
