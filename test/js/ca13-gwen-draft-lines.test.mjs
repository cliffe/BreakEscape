// ca13: Gwen's draft-outcome lines, driven through the compiled ink of both episodes with
// e13_draft_outcome "", "caught" and "missed". Each line must appear once, in the right talk, and the
// defend twin must not repeat it. Run with: node --test test/js/ca13-gwen-draft-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = (mission) => readFileSync(join(root, 'scenarios', mission, 'ink/gwen_pritchard.json'), 'utf8').replace(/^﻿/, '');

const MISSED = 'That client report went out with a figure nobody checked';
const CAUGHT = 'You checked that report before it went';
const POINTER = 'open on the desk PC';

function story(mission, vars = {}) {
  const s = new inkjs.Story(compiled(mission));
  s.allowExternalFunctionFallbacks = true;
  try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* not declared */ }
  const set = (v) => { for (const [k, x] of Object.entries(v)) s.variablesState[k] = x; };
  set(vars);
  return { s, set };
}
// One talk: enter the knot, read to the first choice list, return the spoken text.
function talk(h, knot) {
  if (knot) h.s.ChoosePathString(knot);
  else h.s.ChoosePathString('hub');
  let text = '';
  while (h.s.canContinue) text += h.s.Continue() + '\n';
  return text;
}
const count = (text, needle) => text.split(needle).length - 1;

// Full episode: the host line sits in the hub after the defend stage.
const FULL = { kit_defend_done: true, phish_assist_reader_attempts: 1 };

test('S: missed draft gives the missed line once and not the checked line', () => {
  const t = talk(story('ca13_ai_assistant', { ...FULL, e13_draft_outcome: 'missed' }), 'start');
  assert.equal(count(t, MISSED), 1, t);
  assert.equal(count(t, CAUGHT), 0, t);
});

test('S: caught draft gives the checked line once and not the missed line', () => {
  const t = talk(story('ca13_ai_assistant', { ...FULL, e13_draft_outcome: 'caught' }), 'start');
  assert.equal(count(t, CAUGHT), 1, t);
  assert.equal(count(t, MISSED), 0, t);
});

test('S: no draft outcome gives neither line', () => {
  const t = talk(story('ca13_ai_assistant', { ...FULL, e13_draft_outcome: '' }), 'start');
  assert.equal(count(t, CAUGHT) + count(t, MISSED), 0, t);
});

test('D: kiosk first (no draft yet) points to the desk PC and gives neither verdict', () => {
  const t = talk(story('ca13_ai_assistant_defend'), 'start');
  assert.equal(count(t, POINTER), 1, t);
  assert.equal(count(t, CAUGHT) + count(t, MISSED), 0, t);
});

test('D: triage done, draft missed: the missed line once, then not repeated on a later talk', () => {
  const h = story('ca13_ai_assistant_defend', { episode_e13_ai_assistant_defend_defend_complete: true, e13_draft_outcome: 'missed' });
  const first = talk(h, 'start');
  assert.equal(count(first, MISSED), 1, first);
  assert.equal(count(first, POINTER), 0, first);
  const again = talk(h);
  assert.equal(count(again, MISSED), 0, again);
});

test('D: triage done, draft caught: the checked line once', () => {
  const h = story('ca13_ai_assistant_defend', { episode_e13_ai_assistant_defend_defend_complete: true, e13_draft_outcome: 'caught' });
  const first = talk(h, 'start');
  assert.equal(count(first, CAUGHT), 1, first);
  assert.equal(count(first, MISSED), 0, first);
  assert.equal(count(talk(h), CAUGHT), 0);
});

test('D: triage done but the desk not done: the pointer comes with the key line', () => {
  const t = talk(story('ca13_ai_assistant_defend', { episode_e13_ai_assistant_defend_defend_complete: true, kit_key_caught: false }), 'start');
  assert.equal(count(t, POINTER), 1, t);
  assert.match(t, /site contact list goes to a stranger/);
});

test('D: desk first (draft sent unchecked) gives welcome plus the missed line and no pointer', () => {
  const t = talk(story('ca13_ai_assistant_defend', { e13_draft_outcome: 'missed' }), 'start');
  assert.match(t, /switched on its assistant/);
  assert.equal(count(t, MISSED), 1, t);
  assert.equal(count(t, POINTER), 0, t);
});
