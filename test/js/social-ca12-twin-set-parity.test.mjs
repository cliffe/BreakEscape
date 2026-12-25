// The ca12 defend twin is hand-authored from slice 2 of the walk-in plan, so its e12_reception_desk
// triage set is no longer rebuilt from the fragment by gen_e8_e17_shells.py. This test keeps the twin's
// set (and the fallback fixture's) equal to the fragment's, the source of record, so a hand edit to one
// side cannot drift. The set is compared whole after the same two allowances the fragment/erb parity test
// makes: "_" authoring notes are dropped, and outcome.messageGlobals / outcome.messageCaughtVerdicts
// (written into a kit shell by office_kit.py from its episodes.json row) are ignored.
//
// Intentional differences, each allow-listed below:
//   - the twin's outcome.setGlobalPrefix: the defend generator namespaces it with a second "_defend_".
//   - the fallback fixture (no persona-branch not_expected tell, its own brief, commits c1c4e69ab2 and
//     bd30dcea11): the brief, and message 0's not_expected flag, note, alternatives and factor string.
//
//   - the twin's awarenessEpisode.strings: only the fragment's keys are compared. flip* keys and
//     strings.stages are what defend_only() pops, and brief is the defend shell's own text.
//     awarenessEpisode.scopeNote is compared with the fragment's _defendOnly.scopeNote, which the
//     generator substitutes.
//
// awarenessEpisode.defend is compared with the fragment's, minus setId and stage (the generator rewrites
// both) and deskMode (hand-added to the twin by the walk-in build).
//
// Known, accepted gap (the same one ca13 carries): the deployment-wide blocks (music, lighting,
// social.awareness rule block) are not compared here. So are the other generator-written episode keys:
// id, variant, stages, durationTargetMin and conclusionTaskId (they come from the generator's episode
// config, not from the fragment, so there is nothing in the fragment to compare them with).
//
// Run with: node --test test/js/social-ca12-twin-set-parity.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SET_ID = 'e12_reception_desk';
const FRAGMENT = 'planning_notes/phishing_and_social_engineering/awareness/e12/defend.json';

const readSet = (p) => {
  const data = JSON.parse(readFileSync(join(root, p), 'utf8'));
  return ((data.social || data).triageSets || []).find((t) => t.id === SET_ID);
};

function stripNotes(v) {
  if (Array.isArray(v)) return v.map(stripNotes);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) if (!k.startsWith('_')) out[k] = stripNotes(val);
    return out;
  }
  return v;
}
function comparable(set, { fallback = false, twin = false } = {}) {
  const s = stripNotes(set);
  if (s.outcome && typeof s.outcome === 'object') {
    const { messageGlobals, messageCaughtVerdicts, ...rest } = s.outcome;
    s.outcome = rest;
    if (twin) delete s.outcome.setGlobalPrefix;
  }
  return s;
}

// The fallback fixture's deliberate state is asserted, then those fields are stripped from the
// fragment side only, so a different change to them in the fixture still fails the deep compare.
function assertFallbackState(set) {
  assert.ok(set.brief && typeof set.brief === 'string', 'fixture has its own brief');
  const m = set.messages[0];
  assert.ok(!(m.truth.flags || []).includes('not_expected'), 'fixture message 0 flags lack not_expected');
  assert.equal(m.truth.flagAlternatives, undefined, 'fixture message 0 has no flagAlternatives');
  assert.equal((m.truth.perFlagNote || {}).not_expected, undefined, 'fixture message 0 has no perFlagNote.not_expected');
  assert.equal((m.factorStrings || {}).not_expected, undefined, 'fixture message 0 has no factorStrings.not_expected');
}
function stripFragmentForFallback(s) {
  const m = s.messages?.[0];
  if (m) {
    if (m.truth) {
      m.truth.flags = (m.truth.flags || []).filter((f) => f !== 'not_expected');
      delete m.truth.flagAlternatives;
      delete m.truth.alsoNotice;
      if (m.truth.perFlagNote) delete m.truth.perFlagNote.not_expected;
    }
    if (m.factorStrings) delete m.factorStrings.not_expected;
  }
}

for (const [label, path, opts] of [
  ['defend twin', 'scenarios/ca12_visitor_tailgater_defend/scenario.json.erb', { twin: true }],
  ['fallback fixture', 'scenarios/test_ca12_fallback/scenario.json.erb', { fallback: true }],
]) {
  test(`ca12 ${label}: the ${SET_ID} set equals the fragment's`, () => {
    const frag = readSet(FRAGMENT);
    const set = readSet(path);
    assert.ok(frag, 'fragment has the set');
    assert.ok(set, `${label} has the set`);
    const a = comparable(set, opts);
    const b = comparable(frag, opts);
    if (opts.fallback) {
      assertFallbackState(a);
      assert.notEqual(a.brief, b.brief, 'fixture brief is its own');
      delete a.brief; // the one field that differs by design in both values, so it goes from both sides
      delete b.brief;
      stripFragmentForFallback(b);
    }
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), `${label}: set-level keys`);
    assert.deepEqual((set.messages || []).map((m) => m.id), (frag.messages || []).map((m) => m.id), `${label}: message ids and order`);
    assert.deepEqual(a, b, `${label}: set differs from the fragment`);
  });
}

const readEpisode = (p) => {
  const data = JSON.parse(readFileSync(join(root, p), 'utf8'));
  return (data.social || data).awarenessEpisode;
};
const TWIN = 'scenarios/ca12_visitor_tailgater_defend/scenario.json.erb';

test('ca12 defend twin: awarenessEpisode debrief, strings and copy blocks equal the fragment\'s', () => {
  const rawFrag = readEpisode(FRAGMENT);
  const frag = stripNotes(rawFrag);
  const twin = stripNotes(readEpisode(TWIN));
  assert.ok(frag && twin, 'both have awarenessEpisode');
  for (const k of ['role', 'company', 'brand']) {
    assert.deepEqual(twin[k], frag[k], `awarenessEpisode.${k}`);
  }
  // scopeNote: the generator replaces it with the fragment's _defendOnly.scopeNote.
  assert.equal(twin.scopeNote, rawFrag._defendOnly.scopeNote, 'awarenessEpisode.scopeNote is _defendOnly.scopeNote');
  assert.deepEqual(twin.debrief, frag.debrief, 'awarenessEpisode.debrief (whole)');
  // brief: the defend shell's own text; flip* and stages: popped by defend_only() in the generator.
  const skip = (k) => k === 'brief' || k === 'stages' || k.startsWith('flip');
  const keys = Object.keys(frag.strings).filter((k) => !skip(k));
  assert.ok(keys.includes('noBlameLine') && keys.includes('mondayCard'), 'strings keys include the debrief copy');
  for (const k of keys) {
    assert.deepEqual(twin.strings[k], frag.strings[k], `awarenessEpisode.strings.${k}`);
  }
});

test('ca12 defend twin: awarenessEpisode.defend equals the fragment\'s apart from setId, stage and deskMode', () => {
  const frag = stripNotes(readEpisode(FRAGMENT)).defend;
  const twin = stripNotes(readEpisode(TWIN)).defend;
  assert.ok(frag && twin, 'both have a defend block');
  assert.ok('reportAlwaysVisible' in frag, 'the fragment defend block carries reportAlwaysVisible');
  const rest = (d) => { const { setId, stage, deskMode, ...r } = d; return r; };
  assert.deepEqual(rest(twin), rest(frag), 'awarenessEpisode.defend');
  assert.equal(twin.setId, SET_ID, 'the twin defend block names the set');
});
