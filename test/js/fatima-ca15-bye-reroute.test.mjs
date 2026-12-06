// Fatima's saved-at-bye reopen: between kit_ca15_out and the stick question, re-entering `bye`
// (what person-chat does on reopen) must route to the stick question, not her old line.
// Fails on main: `bye` has no guard, so it shows only "See you later.".
// Run with: node --test test/js/fatima-ca15-bye-reroute.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(root, 'scenarios/_office_kit/ink/fatima_begum_ambient.json'), 'utf8').replace(/^﻿/, '');

function atBye(vars = {}) {
  const s = new inkjs.Story(json);
  s.allowExternalFunctionFallbacks = true;
  for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
  s.ChoosePathString('bye');
  let text = '';
  while (s.canContinue) text += s.Continue() + '\n';
  return { text, choices: s.currentChoices.map((c) => c.text) };
}
const FOUR = ['Give it to Nilesh, as it is.', 'Put it in lost property.', 'Leave it where it is.', '[Say nothing]'];

test('out set, no choice: bye reopens on the four stick choices', () => {
  const r = atBye({ kit_ca15_out: true });
  assert.match(r.text, /No name on it/);
  assert.deepEqual(r.choices.map((c) => c.replace(/\\/g, '')), FOUR);
});

test('asked set, no choice: bye reopens on the four stick choices', () => {
  const r = atBye({ kit_ca15_asked: true });
  assert.deepEqual(r.choices.map((c) => c.replace(/\\/g, '')), FOUR);
});

test('done: bye unchanged', () => {
  const r = atBye({ kit_ca15_out: true, kit_ca15_done: true });
  assert.deepEqual(r.choices, ['See you later.']);
  assert.doesNotMatch(r.text, /No name on it/);
});

for (const v of ['asked', 'handin', 'lost', 'leave']) {
  test(`answered (${v}): bye unchanged`, () => {
    const r = atBye({ kit_ca15_out: true, kit_ca15_stick_choice: v });
    assert.deepEqual(r.choices, ['See you later.']);
    assert.doesNotMatch(r.text, /No name on it/);
  });
}

test('before out: bye unchanged', () => {
  assert.deepEqual(atBye().choices, ['See you later.']);
});
