// m08 Phantom's exit on a second visit (touch play item 7, 24 Dec). Runs only the compiled ink
// (scenarios/m08_the_mole/ink/m08_suspect_phantom.json) under inkjs; it never opens the mission file.
// A revisit with no name yet offers "[I'll come back when I've got more.]" in place of "We'll talk
// again.", and he answers "Fine. I'll be here." instead of repeating "Check my morning".
// Run with: node test/js/ink-m08-phantom-exit.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_suspect_phantom.json'), 'utf8').replace(/^\uFEFF/, '');

const REVISIT = "I'll come back when I've got more.";
const FIRST = "We'll talk again.";

function open(vars) {
  const story = new Story(compiled);
  for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
  story.ChoosePathString('start');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return { story, lines };
}

function leaveBy(story, label) {
  const c = story.currentChoices.find((x) => x.text === label);
  assert.ok(c, `choice "${label}" offered; got ${story.currentChoices.map((x) => x.text).join(' | ')}`);
  story.ChooseChoiceIndex(c.index);
  const lines = [];
  const tags = [];
  while (story.canContinue) {
    lines.push(story.Continue().trim());
    tags.push(...(story.currentTags || []));
    if (tags.includes('exit_conversation')) break;
  }
  return { lines, tags };
}

const labels = (story) => story.currentChoices.map((x) => x.text);

test('accused and met again: a plain way out and a short answer', () => {
  const { story } = open({ phantom_interviewed: true, left_before: true, accused_phantom: true, found_badge_audit: true });
  assert.ok(labels(story).includes(REVISIT));
  assert.ok(!labels(story).includes(FIRST));
  const { lines, tags } = leaveBy(story, REVISIT);
  assert.ok(lines.some((l) => l.endsWith("Fine. I'll be here.")), lines.join(' / '));
  assert.ok(!lines.some((l) => /Check my morning/.test(l)), 'no repeated "check my morning"');
  assert.ok(tags.includes('exit_conversation'));
});

test('met again, never accused: the same exit', () => {
  const { story } = open({ phantom_interviewed: true, left_before: true });
  assert.ok(labels(story).includes(REVISIT));
  const { lines } = leaveBy(story, REVISIT);
  assert.ok(lines.some((l) => l.endsWith("Fine. I'll be here.")), lines.join(' / '));
});

test('first visit and after the naming keep "We\'ll talk again."', () => {
  const first = open({});
  assert.ok(labels(first.story).includes(FIRST));
  assert.ok(!labels(first.story).includes(REVISIT));
  const named = open({ phantom_interviewed: true, left_before: true, mole_identified: true });
  assert.ok(labels(named.story).includes(FIRST));
  assert.ok(!labels(named.story).includes(REVISIT));
  const { lines } = leaveBy(named.story, FIRST);
  assert.ok(lines.some((l) => l.endsWith('Not my collar, then. Tell the Director I was right to look.')), lines.join(' / '));
});
