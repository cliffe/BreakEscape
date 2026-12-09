// ca12 persona fixes (R1209): the hi-vis answer shows in the room, the gate item accepts "not on the list",
// and the host's objective toast waits for the debrief.
//   M1  Thandiwe and Julian speak differently when the hi-vis visitor was let in (kit_ca12_hivis_caught false) and
//       when he was caught (true); the other kit_key_caught branch still reads as before.
//   m1  e12_call_tailgater accepts not_expected as an alternative for tailgating, so "Not on today's list" is a sign.
//   m3  the defend shell's Lorna mapping keeps index 0 but fires on the episode state once 'debrief' is done.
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
  ['thandiwe_moyo_ambient.json', { let_in: 'Someone in hi-vis was in the comms room earlier. Nobody here booked an inspector.',
    caught_gate: 'Sounds like the front desk had a good morning.', missed_gate: 'Long morning on the plan sets. Bet the desk\'s been busy.' }],
  ['julian_sallow_ambient.json', { let_in: 'Someone was in the comms room earlier. That\'s where the building\'s network lives.',
    caught_gate: 'Glad the gate held.', missed_gate: 'Kettle\'s calling.' }],
];

for (const [file, l] of LINES) {
  test(`${file}: hi-vis let in (not caught) speaks of the visitor, whichever way the gate went`, () => {
    for (const key of [true, false]) assert.match(say(file, false, key), new RegExp(l.let_in.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });
  test(`${file}: hi-vis refused (caught) keeps the gate-keyed lines and never mentions the visitor`, () => {
    assert.match(say(file, true, true), new RegExp(l.caught_gate));
    assert.match(say(file, true, false), new RegExp(l.missed_gate));
    for (const key of [true, false]) assert.doesNotMatch(say(file, true, key), /comms room/);
  });
  test(`${file}: before the round is saved (kit_defend_done false) the hi-vis line never plays`, () => {
    for (const key of [true, false]) {
      const t = say(file, false, key, false);
      assert.doesNotMatch(t, /comms room|hi-vis/);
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

test('m3: index 0 of the defend shell host keeps its pattern and is neutralised; a new last mapping waits for the debrief', () => {
  const sc = JSON.parse(readFileSync(join(root, 'scenarios/ca12_visitor_tailgater_defend/scenario.json.erb'), 'utf8'));
  const lorna = sc.rooms.training_room.npcs.find((n) => n.id === 'lorna_easton');
  const maps = lorna.eventMappings;
  const m0 = maps[0];
  assert.equal(m0.completeTask, 'work_reception_desk');
  assert.equal(m0.eventPattern, 'global_variable_changed:episode_e12_visitor_tailgater_defend_defend_complete');
  assert.equal(m0.condition, 'false');
  const last = maps[maps.length - 1];
  assert.equal(last.completeTask, 'work_reception_desk');
  assert.equal(last.eventPattern, 'global_variable_changed:episode_e12_visitor_tailgater_defend_state');
  assert.equal(last.condition, "data.value.done.includes('debrief')");
  assert.equal(last.onceOnly, true);
  assert.equal(maps.filter((x) => x.completeTask === 'work_reception_desk').length, 2);
});

test('m4: the ca12 episode and its full twin turn weakestFirst on', () => {
  for (const f of ['ca12_visitor_tailgater_defend', 'ca12_visitor_tailgater']) {
    const sc = JSON.parse(readFileSync(join(root, 'scenarios', f, 'scenario.json.erb'), 'utf8'));
    assert.equal(sc.social.awarenessEpisode.strings.weakestFirst, true, f);
  }
});
