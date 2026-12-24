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

// say(file, caught, key): caught = kit_ca12_hivis_caught (true = the hi-vis "inspector" was stopped),
// key = kit_key_caught (true = the tailgater was stopped). A2 covers the four caught/slipped combinations.
const rx = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const LINES = [
  ['thandiwe_moyo_ambient.json', {
    clean: 'I hear nobody slipped in behind a colleague at the badge door.',
    hivis_only: 'Someone in hi-vis got onto the floor earlier. Nobody here booked an inspector.',
    tailgater_only: 'Someone slipped in behind a colleague and sat two desks from me.',
    // Count-agnostic: up to four risky visitors can be let in, so this line must stay true for any number (no "both", no naming exactly two).
    both: "People reached this floor who shouldn't have. Facilities have walked them out.",
    bothNamesHivis: false,
  }],
  ['julian_sallow_ambient.json', {
    clean: 'Glad the gate held.',
    hivis_only: 'The hi-vis visitor got waved through on the jacket alone.',
    tailgater_only: 'The visitor who followed a colleague through the badge door ended up at a spare desk.',
    both: 'Strangers reached the floor here. One followed a colleague through the badge door, one wore hi-vis.',
    bothNamesHivis: true,
  }],
];

for (const [file, l] of LINES) {
  test(`${file}: both stopped (clean) plays the gate-held line and no let-in or slip text`, () => {
    const t = say(file, true, true);
    assert.match(t, rx(l.clean));
    assert.doesNotMatch(t, /wandering the studio|got onto the floor|walking them|being walked|spare desk|reached th(?:e|is) floor/i);
  });
  test(`${file}: only the hi-vis got in plays the hi-vis line`, () => {
    assert.match(say(file, false, true), rx(l.hivis_only));
  });
  test(`${file}: only the tailgater got in plays the A2 tailgater line, never the hi-vis text`, () => {
    const t = say(file, true, false);
    assert.match(t, rx(l.tailgater_only));
    assert.doesNotMatch(t, /hi-vis|wandering the studio|got onto the floor/i);
  });
  test(`${file}: both got in plays one A2 line, count-agnostic where it must be`, () => {
    const t = say(file, false, false);
    assert.match(t, rx(l.both));
    if (l.bothNamesHivis) {
      assert.match(t, /hi-vis/i);
    } else {
      // The fix: this line can be reached when more than two risky visitors were let in, so it must not claim a count.
      assert.doesNotMatch(t, /\bboth\b|them both|one in hi-vis/i);
    }
  });
  test(`${file}: the four caught/slipped combinations are all distinct`, () => {
    const texts = [say(file, true, true), say(file, false, true), say(file, true, false), say(file, false, false)];
    assert.equal(new Set(texts).size, 4);
  });
  test(`${file}: before the round is saved (kit_defend_done false) no let-in or slip line plays`, () => {
    for (const caught of [true, false]) for (const key of [true, false]) {
      const t = say(file, caught, key, false);
      assert.doesNotMatch(t, /wandering the studio|got onto the floor|hi-vis|walking them|being walked|spare desk|reached th(?:e|is) floor/i);
    }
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
  assert.ok(j.includes('Talk to each visitor as they arrive, and I\'ll keep the visitor log.'));
  assert.ok(j.includes('ca12d_desk_started'), 'the ink declares and tests the synced kiosk-started global');
});

test("m3: Efua's trust reply and Julian's let-in line are in the compiled stories", () => {
  assert.ok(inkText('scenarios/ca12_visitor_tailgater_defend/ink/ca12d_v2.json').includes('Thank you. I\'ll wait over here.'));
  assert.ok(inkText('scenarios/_office_kit/ink/julian_sallow_ambient.json').includes('Someone followed a colleague in through the badge door without badging. Did anyone get the visitor'));
});

test('M1: the defend, twin and fallback sets carry trustedLead, and the debrief line uses it', async () => {
  const { genuineFeedbackText } = await import(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-scoring.js'));
  const lead = "They turned out to be genuine, so no harm done this time. The day's list or a word with their host is what makes letting someone in safe.";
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
