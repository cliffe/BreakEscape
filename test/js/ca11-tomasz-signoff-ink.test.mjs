// ca11 Tomasz's sign-off, full episode and defend-only twin: the REAL compiled stories.
// Look up (or closing the kiosk) after defend leaves kit_defend_done true while kit_quiet is still
// true (it clears when the debrief is done). Before the debrief Tomasz says one waiting line with
// no outcome and no lesson; the outcome sign-off plays after the debrief (and, in the full
// episode, after the step-away printout beat), once.
// Run with: node test/js/ca11-tomasz-signoff-ink.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = (s) => readFileSync(join(root, `scenarios/${s}/ink/tomasz_wisniewski.json`), 'utf8').replace(/^﻿/, '');
const FULL = load('ca11_misdirected_data');
const TWIN = load('ca11_misdirected_data_defend');

const OUTCOME = ['brought me that misdirected file', 'Yusuf asked whether', 'Yusuf\'s message asking', 'Nobody did, so a bank change', 'You didn\'t take Payroll', "isn't the end of it", 'never closes a case', "doesn't close it"];
const FULL_WAIT = "Your place at the kiosk is saved. Go back when you're ready, and we'll talk after.";
const TWIN_WAIT = "There's a little left at the kiosk. Finish that first, then come and find me.";
const LESSON = 'bring it to me the same day';
const WELCOME_FULL = 'Tomasz Wiśniewski, data protection.';

function talk(json, init, story = new Story(json)) {
  for (const [k, v] of Object.entries(init)) story.variablesState[k] = v;
  story.ChoosePathString('hub');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return { story, text: lines.join('\n') };
}
const outcomes = (t) => OUTCOME.filter((o) => t.includes(o));
const words = (l) => l.split(/\s+/).length;

test('full: after Look up (defend done, debrief not yet) Tomasz says the waiting line, no outcome, no lesson', () => {
  for (const out of [false, true]) {
    for (const done of [false, true]) {
      const { text } = talk(FULL, { episode_e11_misdirected_data_defend_complete: true, kit_defend_done: true, kit_quiet: true, kit_ca11_out: out, kit_ca11_done: done, kit_key_caught: true });
      assert.ok(text.includes(FULL_WAIT), `out=${out} done=${done}`);
      assert.deepEqual(outcomes(text), []);
      assert.ok(!text.includes(LESSON));
    }
  }
  assert.ok(words(FULL_WAIT) < 20);
});

test('full: the printout beat open (out and not done) holds the sign-off even after the debrief cleared quiet', () => {
  const { text } = talk(FULL, { episode_e11_misdirected_data_defend_complete: true, kit_defend_done: true, kit_quiet: false, kit_ca11_out: true, kit_ca11_done: false, kit_key_caught: true });
  assert.ok(text.includes(FULL_WAIT));
  assert.deepEqual(outcomes(text), []);
});

test('full: after the debrief the sign-off plays once with the true outcome, then re-talk gives the lesson', () => {
  const base = { episode_e11_misdirected_data_defend_complete: true, kit_defend_done: true, kit_quiet: false };
  const caught = talk(FULL, { ...base, kit_key_caught: true });
  assert.ok(caught.text.includes('brought me that misdirected file'));
  assert.ok(!caught.text.includes(FULL_WAIT));
  assert.equal(caught.story.variablesState.kit_ca11_host_said, true);
  const missed = talk(FULL, { ...base, kit_key_caught: false, kit_ca11_payroll_caught: false });
  assert.ok(missed.text.includes('Nobody did, so a bank change stood'));
  assert.ok(!missed.text.includes('brought me that misdirected file'));
  caught.story.variablesState.hub_quiet = false;
  caught.story.ChoosePathString('hub');
  const again = [];
  while (caught.story.canContinue) again.push(caught.story.Continue().trim());
  const t = again.join('\n');
  assert.ok(t.includes(LESSON));
  assert.deepEqual(outcomes(t), []);
});

test('full: an episode that stepped away and finished the printout beat still gets the sign-off', () => {
  const { text } = talk(FULL, { episode_e11_misdirected_data_defend_complete: true, kit_defend_done: true, kit_quiet: false, kit_ca11_out: true, kit_ca11_done: true, kit_key_caught: true });
  assert.ok(text.includes('brought me that misdirected file'));
});

test('full: before the kiosk is done he welcomes', () => {
  assert.ok(talk(FULL, {}).text.includes(WELCOME_FULL));
});

test('twin: defend done but debrief not (kit_quiet) gives the waiting line, no outcome', () => {
  for (const keyCaught of [true, false]) {
    const { text } = talk(TWIN, { episode_e11_misdirected_data_defend_defend_complete: true, kit_defend_done: true, kit_quiet: true, kit_key_caught: keyCaught });
    assert.ok(text.includes(TWIN_WAIT));
    assert.deepEqual(outcomes(text), []);
  }
  assert.ok(words(TWIN_WAIT) < 20);
});

test('twin: after the debrief the true outcome plays, with the quoted phrase', () => {
  const base = { episode_e11_misdirected_data_defend_defend_complete: true, kit_defend_done: true, kit_quiet: false };
  const c = talk(TWIN, { ...base, kit_key_caught: true });
  assert.ok(c.text.includes('brought me that misdirected file'));
  assert.ok(c.text.includes('"He\'s deleted it" doesn\'t close it'));
  const m = talk(TWIN, { ...base, kit_key_caught: false });
  assert.ok(m.text.includes('"He\'s deleted it" isn\'t the end of it'));
  assert.ok(!c.text.includes(TWIN_WAIT));
});
