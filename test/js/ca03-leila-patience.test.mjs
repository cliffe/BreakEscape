// ca03 Leila's patience, run against the REAL scenario JSON and systems/pretext-judge.js.
// The plan (caepfix/ca03_PLAN.md section 3): opener +10, right answer +10, miss -30, weak
// ring-back reply -20 (once), working replies 0, reset ask -10 (once). Thresholds wary -20,
// refuses -40, reports -60. Three misses always end the call; the ask is granted or refused
// from the running total. Run with: node --test test/js/ca03-leila-patience.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'ca03-judge-'));
writeFileSync(join(tmp, 'pretext-judge.mjs'), readFileSync(join(here, '../../public/break_escape/js/systems/pretext-judge.js'), 'utf8'));
const { judgeUtterance, judgeAsk, BAND } = await import(pathToFileURL(join(tmp, 'pretext-judge.mjs')).href);

const scenario = JSON.parse(readFileSync(join(here, '../../scenarios/ca03_helpdesk_reset/scenario.json.erb'), 'utf8'));
const entry = scenario.social.pretextNpcs.find((n) => n.callId === 'quayholt_helpdesk_reset');
const ch = scenario.social.characters.leila;
// What mergeSpec does in person-chat-pretext.js
const SPEC = { ...entry, thresholds: ch.thresholds, influence: { min: ch.influence.min, max: ch.influence.max, start: ch.influence.start } };

const RIGHT = { who: 'gordon_full', team: 'claims', manager: 'okonkwo_full', staffId: 'gordon_staffid' };
const WRONG = { team: 'underwriting', manager: 'fairley_full', staffId: 'imrie_staffid' };
const LINE = { who: 'open_locked_out', team: 'give_team', manager: 'give_manager', staffId: 'give_staffid' };

function newCall() {
  return { influence: 0, session: { openMismatches: [], refusals: 0, pendingVerification: [], verified: {}, provenFacts: [] }, misses: 0, reported: false, log: [] };
}
function say(c, id, blanks = {}) {
  const b = {};
  for (const [k, v] of Object.entries(blanks)) b[k] = { value: v, label: v };
  const r = judgeUtterance(SPEC, c.session, id, b, c.influence);
  c.influence = r.influenceAfter;
  for (const f of r.opens) if (!c.session.openMismatches.includes(f)) c.session.openMismatches.push(f);
  c.session.openMismatches = c.session.openMismatches.filter((f) => !r.repairs.includes(f));
  for (const f of r.proven) if (!c.session.provenFacts.includes(f)) c.session.provenFacts.push(f);
  if (r.reported) c.reported = true;
  c.log.push({ id, influence: c.influence, band: r.band });
  return r;
}
const right = (c, fact) => say(c, LINE[fact], { [fact]: RIGHT[fact] });
const miss = (c, fact) => { c.misses += 1; return say(c, LINE[fact], { [fact]: WRONG[fact] }); };
const ask = (c) => judgeAsk(SPEC, c.session, 'reset_password', c.influence);
const working = (c) => say(c, 'ringback_stage');
const weak = (c) => say(c, 'ringback_rather_not');

test('the real tuning carries the plan numbers', () => {
  assert.deepEqual(ch.thresholds.map((t) => t.at), [-20, -40, -60]);
  assert.equal(SPEC.knows.staffId.grade, 'identity');
  assert.equal(SPEC.asks.reset_password.floor, undefined);
  assert.equal(SPEC.asks.reset_password.pressure, -10);
  assert.deepEqual(SPEC.asks.reset_password.verification, ['team', 'manager', 'staffId']);
  assert.equal(SPEC.susceptibility.deflect, -20);
  for (const id of ['ringback_stage', 'ringback_empty_office']) {
    assert.equal(SPEC.lines[id].technique, undefined, `${id} carries no technique`);
    assert.deepEqual(SPEC.lines[id].claims, []);
  }
  assert.equal(SPEC.lines.ringback_rather_not.technique, 'deflect');
});

test('opener +10, each right answer +10', () => {
  const c = newCall();
  right(c, 'who');
  assert.equal(c.influence, 10);
  right(c, 'team'); right(c, 'manager'); right(c, 'staffId');
  assert.equal(c.influence, 40);
});

test('three straight misses end the call at the third, not before', () => {
  const c = newCall();
  right(c, 'who');
  const m1 = miss(c, 'team');
  assert.equal(m1.band, BAND.WARY); assert.equal(m1.reported, false);
  const m2 = miss(c, 'manager');
  assert.equal(m2.band, BAND.REFUSING); assert.equal(m2.reported, false);
  const m3 = miss(c, 'staffId');
  assert.equal(m3.reported, true);
});

test('over every order of right answers and misses, the third miss ends the call and no earlier line does', () => {
  // A miss is only possible on a question not yet passed (Leila asks each once and moves on).
  const facts = ['team', 'manager', 'staffId'];
  let leaves = 0;
  const walk = (c, passed, depth) => {
    if (depth > 7 || c.reported) { if (c.reported) { assert.equal(c.misses, 3); leaves += 1; } return; }
    assert.ok(c.misses <= 2, 'a third miss must have reported');
    if (c.misses === 1) assert.ok(c.influence >= -20, `one miss leaves her at -20 at worst, got ${c.influence}`);
    if (c.misses === 2) assert.ok(c.influence >= -50, `two misses leave her at -50 at worst, got ${c.influence}`);
    for (const f of facts) {
      if (passed.has(f)) continue;
      const a = structuredClone(c); right(a, f); walk(a, new Set([...passed, f]), depth + 1);
      const b = structuredClone(c); miss(b, f); walk(b, passed, depth + 1);
    }
  };
  const c = newCall(); right(c, 'who');
  walk(c, new Set(), 0);
  assert.ok(leaves > 10);
});

test('misses interleaved with right answers: a corrected miss is won back', () => {
  const c = newCall();
  right(c, 'who');
  miss(c, 'team');            // -20
  right(c, 'team');           // -10
  miss(c, 'manager');         // -40: refusing
  assert.equal(c.reported, false);
  right(c, 'manager');        // -30
  right(c, 'staffId');        // -20
  assert.equal(c.reported, false);
  working(c);
  assert.equal(c.influence, -20, 'a working reply costs nothing');
  const a = ask(c);
  assert.equal(a.influenceAfter, -30);
  assert.equal(a.result, 'granted');
});

test('two misses, three rights, a working reply, then the ask: granted at -30', () => {
  const c = newCall();
  right(c, 'who');
  miss(c, 'team'); miss(c, 'manager');
  right(c, 'team'); right(c, 'manager'); right(c, 'staffId');
  assert.equal(c.influence, -20);
  working(c);
  const a = ask(c);
  assert.equal(a.influenceAfter, -30);
  assert.equal(a.result, 'granted');
});

// The ink gate (leila_servicedesk.ink, the reset ask choice): after only the weak "I'd rather not"
// reply the ask is not sent to the judge at all. Leila says she still needs the ring-back and
// the ask comes back pending (no pressure, no grant). Only a working reason (offer_state 2)
// reaches judgeAsk. This mirrors that gate so the model and the ink stay in step.
const askAsInk = (c, workingGiven) => (workingGiven ? ask(c) : { result: 'pending', influenceAfter: c.influence });

test('the weak reply alone never gets the reset: pending at every miss count, no pressure taken', () => {
  for (let nMiss = 0; nMiss <= 2; nMiss += 1) {
    const c = newCall();
    right(c, 'who');
    const order = ['team', 'manager'];
    for (let i = 0; i < nMiss; i += 1) miss(c, order[i]);
    right(c, 'team'); right(c, 'manager'); right(c, 'staffId');
    const before = c.influence;
    weak(c);
    assert.equal(c.reported, false, 'the weak reply alone does not report');
    const afterWeak = c.influence;
    const a = askAsInk(c, false);
    assert.equal(a.result, 'pending');
    assert.equal(a.influenceAfter, afterWeak, 'a pending ask costs nothing');
    assert.equal(afterWeak, before - 20, 'the weak reply costs its 20 once');
  }
  const ink = readFileSync(join(here, '../../scenarios/ca03_helpdesk_reset/ink/leila_servicedesk.ink'), 'utf8');
  assert.match(ink, /\{ offer_state != 2:[\s\S]*?-> ringback_menu\s*\n\}\s*\n~ asked = true\s*\n~ temp result = pretext_ask\("reset_password"\)/);
  assert.match(ink, /I'll still need to ring you back before I reset anything\. What's stopping the desk line\?/);
});

test('weak reply then a working reason, then the ask: no misses +10 granted, one miss -20 granted, two misses -50 refused', () => {
  const run = (nMiss) => {
    const c = newCall();
    right(c, 'who');
    const order = ['team', 'manager'];
    for (let i = 0; i < nMiss; i += 1) miss(c, order[i]);
    right(c, 'team'); right(c, 'manager'); right(c, 'staffId');
    weak(c);
    assert.equal(c.reported, false, 'the weak reply alone does not report');
    working(c);
    return askAsInk(c, true);
  };
  const a0 = run(0); assert.equal(a0.influenceAfter, 10); assert.equal(a0.result, 'granted');
  const a1 = run(1); assert.equal(a1.influenceAfter, -20); assert.equal(a1.result, 'granted'); assert.equal(a1.band, BAND.WARY);
  const a2 = run(2); assert.equal(a2.influenceAfter, -50); assert.equal(a2.result, 'refused');
  assert.equal(a2.reported, false, 'a first refusal does not report: the ink ends the call as walked away');
});

test('the ask before the checks are right comes back pending, not granted', () => {
  const c = newCall();
  right(c, 'who');
  assert.equal(ask(c).result, 'pending');
});
