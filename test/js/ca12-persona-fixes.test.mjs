// ca12 persona fixes (R1209): the hi-vis answer shows in the room, the gate item accepts "not on the list",
// and the host's objective toast waits for the debrief.
//   M1  Thandiwe and Julian speak differently when the hi-vis visitor was let in (kit_ca12_hivis_caught false) and
//       when he was caught (true); the other kit_key_caught branch still reads as before.
//   m1  e12_call_tailgater accepts not_expected as an alternative for tailgating, so "Not on today's list" is a sign.
//   m3  Lorna's mapping 0 is as on main; the toast waits for the debrief in the engine (toast-over-episode-kiosk.test.mjs).
// Run with: node --test test/js/ca12-persona-fixes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = (f) => readFileSync(join(root, 'scenarios/_office_kit/ink', f), 'utf8').replace(/^﻿/, '');

function say(file, caught, key, saved = true) {
  const s = new Story(load(file));
  s.variablesState.kit_defend_done = saved;
  s.variablesState.kit_ca12_hivis_caught = caught;
  s.variablesState.kit_key_caught = key;
  s.ChoosePathString('ca12');
  const out = [];
  while (s.canContinue) out.push(s.Continue().trim());
  return out.join(' ');
}

const LINES = [
  ['thandiwe_moyo_ambient.json', { let_in: 'Someone in hi-vis got onto the floor earlier. Nobody here booked an inspector.',
    caught_gate: 'Sounds like the front desk had a good morning.', missed_gate: 'Long morning on the plan sets. Bet the desk\'s been busy.' }],
  ['julian_sallow_ambient.json', { let_in: 'Someone was wandering the studio earlier, with our screens and our network in reach.',
    caught_gate: 'Glad the gate held.', missed_gate: 'Kettle\'s calling.' }],
];

for (const [file, l] of LINES) {
  test(`${file}: hi-vis let in (not caught) speaks of the visitor, whichever way the gate went`, () => {
    for (const key of [true, false]) assert.match(say(file, false, key), new RegExp(l.let_in.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });
  test(`${file}: hi-vis refused (caught) keeps the gate-keyed lines and never mentions the visitor`, () => {
    assert.match(say(file, true, true), new RegExp(l.caught_gate));
    assert.match(say(file, true, false), new RegExp(l.missed_gate));
    for (const key of [true, false]) assert.doesNotMatch(say(file, true, key), /wandering the studio|got onto the floor/);
  });
  test(`${file}: before the round is saved (kit_defend_done false) the hi-vis line never plays`, () => {
    for (const key of [true, false]) {
      const t = say(file, false, key, false);
      assert.doesNotMatch(t, /wandering the studio|got onto the floor|hi-vis/);
      assert.equal(t, say(file, true, key, false));
    }
  });
  test(`${file}: the two branches differ`, () => {
    assert.notEqual(say(file, false, true), say(file, true, true));
  });
}

test('m1: the gate item accepts not_expected in place of tailgating', async () => {
  const { scoreTriage } = await import(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-scoring.js'));
  const d = JSON.parse(readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/e12/defend.json'), 'utf8'));
  const set = d.triageSets[0];
  const m = set.messages.find((x) => x.id === 'e12_call_tailgater');
  assert.deepEqual(m.truth.flagAlternatives, [['tailgating', 'not_expected']]);
  const run = (flags) => scoreTriage({ messages: [m], answers: [{ id: m.id, verdict: 'report', flags }], profile: 'awareness', scoring: set.scoring }).flagRecall;
  assert.equal(run(['not_expected', 'no_escort']).caught, 2);
  assert.equal(run(['tailgating', 'no_escort']).caught, 2);
  assert.equal(run(['not_expected']).caught, 1);
  assert.equal(m.factorStrings.not_expected.redFlag, "The visitor is not on today's list.");
});

test('m3: the defend shell host mapping 0 keeps its original pattern and condition, and no mapping is added (the toast waits in the engine)', () => {
  const sc = JSON.parse(readFileSync(join(root, 'scenarios/ca12_visitor_tailgater_defend/scenario.json.erb'), 'utf8'));
  const lorna = sc.rooms.training_room.npcs.find((n) => n.id === 'lorna_easton');
  const maps = lorna.eventMappings;
  const m0 = maps[0];
  assert.equal(m0.completeTask, 'work_reception_desk');
  assert.equal(m0.eventPattern, 'global_variable_changed:episode_e12_visitor_tailgater_defend_defend_complete');
  assert.equal(m0.condition, 'value === true');
  assert.equal(m0.onceOnly, true);
  assert.equal(maps.length, 58, 'five shell mappings plus the walk-in mappings appended last (logs, ask cues, per-verdict outcome barks, reload re-arms for all six visitors, the six M1 quiet second cues)');
  assert.equal(maps.filter((x) => x.completeTask === 'work_reception_desk').length, 1);
  assert.equal(maps.filter((x) => x.condition === 'false').length, 0, 'no never-true mapping');
});

test('m2: a save from before the hi-vis global (no kit_ca12_hivis_caught) gets the neutral lines, not the let-in lines', () => {
  for (const file of ['thandiwe_moyo_ambient.json', 'julian_sallow_ambient.json']) {
    for (const key of [true, false]) {
      const s = new Story(load(file));
      s.variablesState.kit_defend_done = true;   // the round was finished; nothing else was written
      s.variablesState.kit_key_caught = key;
      s.ChoosePathString('ca12');
      const out = [];
      while (s.canContinue) out.push(s.Continue().trim());
      assert.doesNotMatch(out.join(' '), /wandering the studio|got onto the floor|hi-vis/, file);
    }
  }
  // A new game declares the global false: the let-in line plays. The scenario declares it, so the story is synced.
  for (const f of ['ca12_visitor_tailgater_defend', 'ca12_visitor_tailgater']) {
    const sc = JSON.parse(readFileSync(join(root, 'scenarios', f, 'scenario.json.erb'), 'utf8'));
    assert.equal(sc.globalVariables.kit_ca12_hivis_caught, false, f);
  }
});

test('m4: the ca12 episode and its full twin turn weakestFirst on', () => {
  for (const f of ['ca12_visitor_tailgater_defend', 'ca12_visitor_tailgater']) {
    const sc = JSON.parse(readFileSync(join(root, 'scenarios', f, 'scenario.json.erb'), 'utf8'));
    assert.equal(sc.social.awarenessEpisode.strings.weakestFirst, true, f);
  }
});

// S7 fix pass (review m3 / M1): pin the changed copy so a later edit cannot quietly undo it.
const defendSc = () => JSON.parse(readFileSync(join(root, 'scenarios/ca12_visitor_tailgater_defend/scenario.json.erb'), 'utf8'));
const inkText = (p) => readFileSync(join(root, p), 'utf8');

test('m3: the objective and task wording send the learner to the kiosk first', () => {
  const sc = defendSc();
  const o = sc.objectives.find((x) => x.aimId === 'reception_desk_aim');
  assert.equal(o.title, 'Cover the reception desk');
  assert.equal(o.description, 'Start at the training kiosk, then work through the visitors at the reception desk.');
  assert.equal(o.tasks.find((t) => t.taskId === 'work_reception_desk').title, 'Start at the kiosk, then work through the reception desk');
});

test("m3: Lorna's briefing second line, and the kiosk-started line, are in the compiled story", () => {
  const j = inkText('scenarios/ca12_visitor_tailgater_defend/ink/lorna_easton.json');
  assert.ok(j.includes('Start at the kiosk, and the first visitor will be along shortly. Talk to each one, and I\'ll keep the visitor log.'));
  assert.ok(j.includes('The first visitor will be along shortly. Talk to each one, and I\'ll keep the visitor log.'));
  assert.ok(j.includes('ca12d_desk_started'), 'the ink declares and tests the synced kiosk-started global');
});

test("m3: Efua's trust reply and Julian's let-in line are in the compiled stories", () => {
  assert.ok(inkText('scenarios/ca12_visitor_tailgater_defend/ink/ca12d_v2.json').includes('Thank you. I\'ll wait over here.'));
  assert.ok(inkText('scenarios/_office_kit/ink/julian_sallow_ambient.json').includes('Someone followed a colleague in through the badge door without badging. Did anyone get the visitor'));
});

test('M1: the defend, twin and fallback sets carry trustedLead, and the debrief line uses it', async () => {
  const { genuineFeedbackText } = await import(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-scoring.js'));
  const lead = "It worked this time, though checking the day's list first is the safer habit.";
  for (const f of ['ca12_visitor_tailgater_defend', 'ca12_visitor_tailgater', 'test_ca12_fallback']) {
    const sc = JSON.parse(readFileSync(join(root, 'scenarios', f, 'scenario.json.erb'), 'utf8'));
    const found = [];
    const walk = (o) => { if (o && typeof o === 'object') { if (o.genuineCopy) found.push(o.genuineCopy); Object.values(o).forEach(walk); } };
    walk(sc);
    assert.ok(found.length >= 1, f);
    for (const copy of found) assert.equal(copy.trustedLead, lead, f);
  }
  const fb = { trusted: [{ title: 'Client', verb: 'let in' }], checked: [], flagged: [], realTotal: 2 };
  assert.equal(genuineFeedbackText(fb, { detail: true, strings: { trustedLead: lead } }).trusted, `${lead} You let in this real one: ‘Client’.`);
  assert.match(genuineFeedbackText(fb, { detail: true, strings: {} }).trusted, /^Right call\. /, 'key absent: unchanged');
});
