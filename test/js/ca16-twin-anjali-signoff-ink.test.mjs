// ca16 defend-only twin, Anjali's sign-off (scenarios/ca16_insider_risk_defend/ink/anjali_rao.ink hub): the REAL
// compiled story, every route of kit_key_caught x kit_ca16_signin_choice x quiet x out/done.
// The lender never hears "You kept your sign-in to yourself"; nothing plays while the kiosk episode is quiet or
// Niamh's ask is open; the sign-off plays once (kit_ca16_host_said) and a re-talk gives one short line; the waiting line fits the held moment.
// Run with: node test/js/ca16-twin-anjali-signoff-ink.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/ca16_insider_risk_defend/ink/anjali_rao.json'), 'utf8').replace(/^﻿/, '');

const KEPT = 'You kept your sign-in to yourself';
const LEND = 'Lending a login feels kind, but then an audit';
const MISSED = 'That ask to borrow your sign-in';
const WAIT = "That's the kiosk done. Have a look round the room. Something may come up, and the kiosk will pick up where you left it.";
const WELCOME = 'Anjali Rao, information security.';
const RETALK = "That's us done. Any time something gives you pause, bring it to me.";

function talk(init, story = new Story(compiled)) {
  const vs = story.variablesState;
  for (const [k, v] of Object.entries(init)) vs[k] = v;
  story.ChoosePathString('hub');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return { story, text: lines.join('\n') };
}
const heardOf = (text) => [KEPT, LEND, MISSED, WAIT, WELCOME, RETALK].filter((l) => text.includes(l));

test('truth table: the lender never hears the kept line; each route hears exactly one true sign-off', () => {
  for (const keyCaught of [true, false]) {
    for (const choice of ['', 'lend', 'desk', 'silent']) {
      const out = choice !== '';
      const { text } = talk({ episode_e16_insider_risk_defend_defend_complete: true, kit_defend_done: true, kit_quiet: false, kit_key_caught: keyCaught, kit_ca16_signin_choice: choice, kit_ca16_out: out, kit_ca16_done: out });
      const heard = heardOf(text);
      const want = !keyCaught ? MISSED : choice === 'lend' ? LEND : KEPT;
      assert.deepEqual(heard, [want], `key=${keyCaught} choice="${choice}"`);
      if (choice === 'lend') assert.ok(!text.includes(KEPT));
    }
  }
});

test('nothing plays while the kiosk episode is quiet; the waiting line is not a sign-off', () => {
  for (const choice of ['', 'lend', 'desk', 'silent']) {
    for (const keyCaught of [true, false]) {
      const { text } = talk({ episode_e16_insider_risk_defend_defend_complete: true, kit_defend_done: true, kit_quiet: true, kit_key_caught: keyCaught, kit_ca16_signin_choice: choice, kit_ca16_out: choice !== '', kit_ca16_done: choice !== '' });
      assert.deepEqual(heardOf(text), [WAIT], `quiet choice="${choice}" key=${keyCaught}`);
    }
  }
});

test('nothing plays while Niamh\'s ask is open (out and not done)', () => {
  const { text } = talk({ episode_e16_insider_risk_defend_defend_complete: true, kit_defend_done: true, kit_quiet: false, kit_key_caught: true, kit_ca16_out: true, kit_ca16_done: false, kit_ca16_signin_choice: '' });
  assert.deepEqual(heardOf(text), [WAIT]);
});

test('the sign-off plays once, then a re-talk gives the one short line, never the recap or the waiting line', () => {
  for (const [keyCaught, choice] of [[true, 'lend'], [true, 'desk'], [false, 'silent']]) {
    const first = talk({ episode_e16_insider_risk_defend_defend_complete: true, kit_defend_done: true, kit_quiet: false, kit_key_caught: keyCaught, kit_ca16_signin_choice: choice, kit_ca16_out: true, kit_ca16_done: true });
    assert.ok(first.story.variablesState.kit_ca16_host_said === true);
    assert.equal(heardOf(first.text).length, 1, 'first talk: exactly one sign-off');
    for (let again = 0; again < 2; again++) {
      first.story.variablesState.hub_quiet = false;
      first.story.ChoosePathString('hub');
      const lines = [];
      while (first.story.canContinue) lines.push(first.story.Continue().trim());
      assert.deepEqual(heardOf(lines.join('\n')), [RETALK], `re-talk ${again + 1} key=${keyCaught} choice=${choice}`);
    }
  }
});

test('before the kiosk is done Anjali welcomes; waiting line is 30 words or fewer', () => {
  const { text } = talk({});
  assert.deepEqual(heardOf(text), [WELCOME]);
  assert.ok(WAIT.split(/\s+/).length <= 30);
});
