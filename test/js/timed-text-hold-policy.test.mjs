// The pure hold policy for timed texts (systems/timed-text-hold.js): the whole decision matrix and
// the two load-screen readers. Nothing is wired to it yet.
// Run with: bin/test-js test/js/timed-text-hold-policy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The module imports nothing, so it loads from a data URL with no copy step.
const src = readFileSync(new URL('../../public/break_escape/js/systems/timed-text-hold.js', import.meta.url), 'utf8');
const { timedTextHold, loadOverlayUp, missionBriefUpcoming, TIMED_TEXT_SETTLE_MS } =
  await import(`data:text/javascript,${encodeURIComponent(src)}`);

const CAP = 120000;
const DUE = 8000;
const idle = { talking: false, busy: false, settledIdle: true, scenarioOff: false, capMs: CAP };
const at = (past, m, state) => timedTextHold({ triggerTime: DUE, ...m }, DUE + past, { ...idle, ...state });

test('the settle time is 1.5 s', () => assert.equal(TIMED_TEXT_SETTLE_MS, 1500));

test('every combination for an unmarked text', () => {
  for (const talking of [false, true]) {
    for (const busy of [false, true]) {
      for (const settledIdle of [false, true]) {
        for (const past of [0, CAP - 1, CAP, CAP * 3]) {
          const held = busy || !settledIdle;
          const want = talking ? 'hold' : !held ? 'go' : past >= CAP ? 'cap' : 'hold';
          assert.equal(at(past, {}, { talking, busy, settledIdle }), want,
            JSON.stringify({ talking, busy, settledIdle, past }));
        }
      }
    }
  }
});

test('talking has no cap; the cap reached while idle is a plain go', () => {
  assert.equal(at(CAP * 10, {}, { talking: true, busy: true }), 'hold');
  assert.equal(at(CAP, {}), 'go');
});

test('capMs is the value passed in', () => {
  assert.equal(at(29999, {}, { busy: true, capMs: 30000 }), 'hold');
  assert.equal(at(30000, {}, { busy: true, capMs: 30000 }), 'cap');
});

test('urgent and its alias ignore talking, busy and the settle', () => {
  for (const m of [{ urgent: true }, { deliverWhileTalking: true }]) {
    for (const scenarioOff of [false, true]) {
      assert.equal(at(0, m, { talking: true, busy: true, settledIdle: false, scenarioOff }), 'urgent');
      assert.equal(at(CAP, m, { busy: true, scenarioOff }), 'urgent');
    }
  }
});

test('an urgent text that also sets waitUntilIdle keeps that hold, and no settle', () => {
  const m = { urgent: true, waitUntilIdle: true };
  assert.equal(at(0, m, { talking: true, busy: true }), 'hold');
  assert.equal(at(CAP, m, { busy: true }), 'cap');
  assert.equal(at(0, m, { settledIdle: false }), 'urgent');
});

test('scenario off: only waitUntilIdle holds, and only while busy', () => {
  const off = { scenarioOff: true };
  assert.equal(at(0, {}, { ...off, talking: true, busy: true, settledIdle: false }), 'go');
  assert.equal(at(CAP, {}, { ...off, busy: true }), 'go');
  assert.equal(at(0, { waitUntilIdle: true }, { ...off, busy: true }), 'hold');
  assert.equal(at(CAP, { waitUntilIdle: true }, { ...off, busy: true }), 'cap');
  assert.equal(at(0, { waitUntilIdle: true }, { ...off, settledIdle: false }), 'go');
});

test('an omitted settledIdle counts as settled', () => {
  assert.equal(timedTextHold({ triggerTime: 0 }, 0, { talking: false, busy: false, capMs: CAP }), 'go');
});

test('load-screen readers: the Resume overlay and the pending brief are read apart', () => {
  assert.equal(loadOverlayUp(), false);
  assert.equal(missionBriefUpcoming(), false);
  globalThis.window = { breakEscapeSessionOverlayShowing: true };
  assert.equal(loadOverlayUp(), true);
  assert.equal(missionBriefUpcoming(), false);
  globalThis.window = { missionBriefPending: true };
  assert.equal(loadOverlayUp(), false);
  assert.equal(missionBriefUpcoming(), true);
  delete globalThis.window;
});
