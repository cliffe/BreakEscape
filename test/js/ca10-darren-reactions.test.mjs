// ca10 persona findings (R1215 m3): Darren's workstation shows what is on his screen in each state, and
// each answer to his "Shall I?" gets a spoken reaction that shows what happened in the world.
// Run with: node --test test/js/ca10-darren-reactions.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario } from './helpers/mapping-sim.mjs';
import { requiresItemHint } from '../../public/break_escape/js/systems/requires-item-hint.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

const { scenario, error } = renderScenario('ca10_downloads_and_fake_checks');
assert.ok(scenario, error);
const pc = Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === 'kit_ca10_pc');

test('Darren\'s workstation says what is on the screen in every state', () => {
  const hint = (g) => requiresItemHint(pc, g);
  assert.match(hint({}), /Fernside supplier portal is open in a tab/);
  assert.match(hint({ kit_ca10_out: true }), /Verify you are human.*Darren's hand is over the keyboard\. Speak to him before he does\./);
  assert.match(hint({ kit_ca10_out: true, kit_ca10_check_choice: 'close' }), /tab is closed, nothing was pasted, and his phone is still on the line to security/);
  assert.match(hint({ kit_ca10_out: true, kit_ca10_check_choice: 'paste', kit_ca10_moved: true }), /box has gone and nothing on screen looks wrong\. Whatever that line did, it did quietly/);
});

// Answer one of Darren's three choices and return what he says and what the story wrote.
function answer(index) {
  const story = new Story(readFileSync(join(root, 'scenarios/_office_kit/ink/darren_price_ambient.json'), 'utf8').replace(/^﻿/, ''));
  story.ChoosePathString('ca10_check');
  while (story.canContinue) story.Continue();
  assert.equal(story.currentChoices.length, 3);
  story.ChooseChoiceIndex(index);
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return { lines: lines.filter(Boolean), choice: story.variablesState.kit_ca10_check_choice };
}

test('close: Darren shows what he shut, who he rang and what was avoided', () => {
  const { lines, choice } = answer(0);
  assert.equal(choice, 'close');
  assert.equal(lines.length, 3);
  assert.match(lines[0], /Closing it\. I haven't touched a key\./);
  assert.match(lines[1], /Ringing security now.*warn Fernside and block that page for everyone/);
  assert.match(lines[2], /Nothing ran on this machine, so there's nothing for IT to take away\./);
});

test('go on: Darren pastes, the box goes and the screen flickers', () => {
  const { lines, choice } = answer(1);
  assert.equal(choice, 'paste');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /Pasted\. The box has gone\./);
  assert.match(lines[1], /screen flickered once/);
});

test('say nothing: Darren takes the silence as a yes and pastes it', () => {
  const { lines, choice } = answer(2);
  assert.equal(choice, 'silent');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /Nothing\? It's off my bookmarks, so it must be fine\. I'll paste it\./);
  assert.match(lines[1], /box has gone, and the screen flickered once/);
});
