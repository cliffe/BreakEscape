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

const STEP_LIMIT = 40;
function enter(knot, vars = {}) {
  const s = new inkjs.Story(json);
  s.allowExternalFunctionFallbacks = true;
  for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
  if (knot) s.ChoosePathString(knot);
  let text = '';
  let steps = 0;
  while (s.canContinue && steps < STEP_LIMIT) { text += s.Continue() + '\n'; steps++; }
  return { text, steps, looped: s.canContinue, choices: s.currentChoices.map((c) => c.text) };
}
const atBye = (vars) => enter('bye', vars);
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

test('asked + done with no choice: old bye, no loop', () => {
  for (const knot of ['bye', 'start']) {
    const r = enter(knot, { kit_ca15_asked: true, kit_ca15_done: true });
    assert.equal(r.looped, false);
    assert.ok(r.steps < 10);
    assert.doesNotMatch(r.text, /No name on it/);
  }
  assert.deepEqual(atBye({ kit_ca15_asked: true, kit_ca15_done: true }).choices, ['See you later.']);
});

test('walk start then bye: out set, no choice, both land on the stick question', () => {
  const vars = { kit_ca15_out: true };
  const a = enter('start', vars);
  assert.match(a.text, /No name on it/);
  const b = enter('bye', vars);
  assert.match(b.text, /No name on it/);
  assert.deepEqual(a.choices, b.choices);
});

test('no combination of out/asked/done/choice loops from start or bye', () => {
  const bools = [false, true];
  for (const out of bools) for (const asked of bools) for (const done of bools) {
    for (const choice of ['', 'asked', 'handin', 'lost', 'leave']) {
      for (const knot of ['start', 'bye']) {
        const r = enter(knot, { kit_ca15_out: out, kit_ca15_asked: asked, kit_ca15_done: done, kit_ca15_stick_choice: choice });
        const id = JSON.stringify({ out, asked, done, choice, knot });
        assert.equal(r.looped, false, `loops: ${id}`);
        assert.ok(r.steps <= 6, `too many steps (${r.steps}): ${id}`);
      }
    }
  }
});

test('ca15 defend twin uses this ink and its bye is unchanged', () => {
  const erb = readFileSync(join(root, 'scenarios/ca15_shadow_it_defend/scenario.json.erb'), 'utf8');
  assert.ok(erb.includes('"storyPath": "scenarios/_office_kit/ink/fatima_begum_ambient.json"'));
  // The twin never sets kit_ca15_out/asked for Fatima: only kit_defend_done and the answered/idle states.
  for (const vars of [{}, { kit_defend_done: true }, { kit_defend_done: true, kit_ep: 'ca15' }]) {
    const r = atBye(vars);
    assert.deepEqual(r.choices, ['See you later.']);
    assert.doesNotMatch(r.text, /No name on it/);
  }
});

test('before out: bye unchanged', () => {
  assert.deepEqual(atBye().choices, ['See you later.']);
});
