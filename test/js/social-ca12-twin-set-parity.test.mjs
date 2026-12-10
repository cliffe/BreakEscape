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
  if (fallback) {
    delete s.brief;
    const m = s.messages?.[0];
    if (m) {
      if (m.truth) {
        m.truth.flags = (m.truth.flags || []).filter((f) => f !== 'not_expected');
        delete m.truth.flagAlternatives;
        if (m.truth.perFlagNote) delete m.truth.perFlagNote.not_expected;
      }
      if (m.factorStrings) delete m.factorStrings.not_expected;
    }
  }
  return s;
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
    // the allowances apply to both sides, so a drift in anything else still fails
    const a = comparable(set, opts);
    const b = comparable(frag, opts);
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), `${label}: set-level keys`);
    assert.deepEqual((set.messages || []).map((m) => m.id), (frag.messages || []).map((m) => m.id), `${label}: message ids and order`);
    assert.deepEqual(a, b, `${label}: set differs from the fragment`);
  });
}
