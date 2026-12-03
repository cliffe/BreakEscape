// SC3 Osei's "Who's been in this week?" choice (ink/sc3_bookkeeper.ink): the REAL compiled story under
// inkjs with the scenario's globals. It shows once the cupboard door has been tried, once only, and not
// after Wren's parcel cell is torn or the case is closed. Pins the SC3 R3 live-run diagnosis: the choice
// is offered (the live failure was a stale bridge regex about the answer's wording).
// Run with: node --test test/js/sc3-osei-week-ink.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/showcase_deduction_favours/ink/sc3_bookkeeper.json'), 'utf8').replace(/^﻿/, '');
const WEEK = /Who's been in this week\?/;

function hub(globals) {
  const story = new Story(compiled);
  for (const [k, v] of Object.entries(globals)) story.variablesState[k] = v;
  story.ChoosePathString('hub');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue());
  return { story, lines, choices: story.currentChoices.map((c) => c.text) };
}

test('offered after the door was tried, with the Tuesday-only answer', () => {
  const h = hub({ sc3_cupboard_tried: true });
  assert.ok(h.choices.some((c) => WEEK.test(c)));
  h.story.ChooseChoiceIndex(h.choices.findIndex((c) => WEEK.test(c)));
  const text = []; while (h.story.canContinue) text.push(h.story.Continue());
  assert.match(text.join(' '), /Not Wren, for a start\. She was at the landlord's Tuesday/);
  assert.ok(!h.story.currentChoices.some((c) => WEEK.test(c.text)), 'once only');
});

test('not offered before the door, after the answer, once Wren\'s parcel cell is torn, or when closed', () => {
  assert.ok(!hub({}).choices.some((c) => WEEK.test(c)));
  assert.ok(!hub({ sc3_cupboard_tried: true, sc3_osei_week_told: true }).choices.some((c) => WEEK.test(c)));
  assert.ok(!hub({ sc3_cupboard_tried: true, deduction_faded_sc3_manager_parcel: true }).choices.some((c) => WEEK.test(c)));
  assert.ok(!hub({ sc3_cupboard_tried: true, deduction_closed: true }).choices.some((c) => WEEK.test(c)));
});
