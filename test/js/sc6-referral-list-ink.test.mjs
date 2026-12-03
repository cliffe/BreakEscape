// SC6 "Brightwater Optics" (ink/sc6_handler.ink, === referrals): a name drops off HaX's referral
// list once it is referred (the local sc6_referred_<s> flag, or the server's verdict for it).
// Run with: node test/js/sc6-referral-list-ink.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/showcase_deduction_channels/ink/sc6_handler.json'), 'utf8').replace(/^﻿/, '');

function referralChoices(setup) {
  const story = new Story(compiled);
  setup(story.variablesState);
  story.ChoosePathString('referrals');
  while (story.canContinue) story.Continue();
  return story.currentChoices.map(c => c.text);
}

test('a fresh list offers all four names', () => {
  const texts = referralChoices(() => {});
  for (const n of ['Callum Reyes', 'Joss Amari', 'Fern Whitlock', 'Ollie Baird']) {
    assert.ok(texts.includes(`Refer ${n}`), n);
  }
});

test('a name referred in this call drops off the list, the others stay', () => {
  const texts = referralChoices(vs => { vs.sc6_referred_sc6_designer = true; });
  assert.ok(!texts.includes('Refer Callum Reyes'));
  assert.ok(texts.includes('Refer Joss Amari'));
});

test('a name the server already holds a verdict for drops off the list', () => {
  const texts = referralChoices(vs => { vs.deduction_verdict_sc6_admin = 'report'; });
  assert.ok(!texts.includes('Refer Ollie Baird'));
  assert.ok(texts.includes('Refer Callum Reyes'));
});

test('referring through the real path removes the name from the list that follows', () => {
  const story = new Story(compiled);
  story.ChoosePathString('referrals');
  while (story.canContinue) story.Continue();
  story.ChooseChoiceIndex(story.currentChoices.findIndex(c => c.text === 'Refer Callum Reyes'));
  while (story.canContinue) story.Continue();
  story.ChooseChoiceIndex(story.currentChoices.findIndex(c => c.text === 'Yes, refer Callum'));
  while (story.canContinue) story.Continue();
  const texts = story.currentChoices.map(c => c.text);
  assert.ok(!texts.includes('Refer Callum Reyes'));
  assert.ok(texts.includes('Refer Joss Amari'));
});
