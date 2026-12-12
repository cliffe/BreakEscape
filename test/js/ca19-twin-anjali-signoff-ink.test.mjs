// ca19 defend-only twin, Anjali's sign-off (scenarios/ca19_malware_and_updates_defend/ink/anjali_rao.ink hub): the REAL
// compiled story, every route of kit_key_caught x episode complete x quiet. Caught hears "You caught Leo's locked
// screen" (never "You reported", the twin counts Verify as caught); not caught hears the miss line; before the
// episode is done she gives the welcome; quiet plays nothing.
// Run with: node test/js/ca19-twin-anjali-signoff-ink.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/ca19_malware_and_updates_defend/ink/anjali_rao.json'), 'utf8').replace(/^﻿/, '');

const CAUGHT = "You caught Leo's locked screen straight away, so his machine came off the network before it spread.";
const OLD = "You reported Leo's locked screen";
const MISSED = "Leo's locked screen, with the countdown and the demand to pay, was the one to report at once.";
const WELCOME = "You're covering this desk inbox at the kiosk.";

function talk(init) {
  const story = new Story(compiled);
  for (const [k, v] of Object.entries(init)) story.variablesState[k] = v;
  story.ChoosePathString('hub');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return lines.join('\n');
}
const heardOf = (text) => [CAUGHT, MISSED, WELCOME].filter((l) => text.includes(l));
const DONE = 'episode_e19_malware_and_updates_defend_defend_complete';

test('complete: caught hears the caught line, not caught hears the miss line, never the old wording', () => {
  for (const keyCaught of [true, false]) {
    const text = talk({ [DONE]: true, kit_key_caught: keyCaught });
    assert.deepEqual(heardOf(text), [keyCaught ? CAUGHT : MISSED], `key=${keyCaught}`);
    assert.ok(!text.includes(OLD));
  }
});

test('before the episode is complete Anjali gives the welcome whatever kit_key_caught holds', () => {
  for (const keyCaught of [true, false]) {
    assert.deepEqual(heardOf(talk({ kit_key_caught: keyCaught })), [WELCOME]);
  }
});

test('quiet plays nothing on the first pass', () => {
  for (const done of [true, false]) {
    for (const keyCaught of [true, false]) {
      assert.deepEqual(heardOf(talk({ hub_quiet: true, [DONE]: done, kit_key_caught: keyCaught })), []);
    }
  }
});
