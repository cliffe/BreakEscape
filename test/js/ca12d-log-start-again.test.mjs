// ca12 visitor log: a reason tapped by mistake can be taken back with "Start again".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));

const open = (shell, n) => {
  const json = readFileSync(join(root, `scenarios/${shell}/ink/lorna_easton.json`), 'utf8').replace(/^﻿/, '');
  const story = new inkjs.Story(json);
  story.ChoosePathString(`log_v${n}`);
  story.ContinueMaximally();
  return story;
};
const texts = (story) => story.currentChoices.map((c) => c.text);
const pick = (story, start) => {
  const i = texts(story).findIndex((t) => t.startsWith(start));
  assert.ok(i >= 0, `choice "${start}" not in ${JSON.stringify(texts(story))}`);
  story.ChooseChoiceIndex(i);
  story.ContinueMaximally();
};
const flags = (story, n) => story.variablesState[`ca12d_v${n}_flags`];

for (const shell of ['ca12_visitor_tailgater', 'ca12_visitor_tailgater_defend']) {
  test(`${shell}: every log offers Start again only once something is picked`, () => {
    for (let n = 1; n <= 6; n++) {
      const story = open(shell, n);
      const fresh = texts(story);
      assert.ok(!fresh.includes('Start again.'), `log ${n} before the first pick`);
      story.ChooseChoiceIndex(0);
      story.ContinueMaximally();
      assert.equal(texts(story).at(-2), 'Start again.', `log ${n}`);
      assert.equal(texts(story).at(-1), "That's it.", `log ${n}`);
      pick(story, 'Start again');
      assert.deepEqual(texts(story), fresh, `log ${n} is back to the full list`);
      pick(story, "That's it");
      assert.equal(flags(story, n), '-', `log ${n}: same value as never picking`);
    }
  });

  test(`${shell}: only the picks made after Start again are saved`, () => {
    const story = open(shell, 1);
    pick(story, 'That looking the part');
    pick(story, 'Start again');
    pick(story, 'That the desk would be too polite');
    pick(story, 'That nobody would walk her');
    pick(story, "That's it");
    assert.equal(flags(story, 1), 'tailgating,no_escort');
  });
}
