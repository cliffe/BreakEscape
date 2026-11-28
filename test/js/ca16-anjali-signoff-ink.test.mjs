// ca16 Anjali's sign-off (ink/anjali_rao.ink hub): the REAL compiled story, every route of
// kit_key_caught x kit_ca16_signin_choice x kit_caught. A route must hear exactly one sign-in
// line and it must be true: a player who lent Niamh their sign-in never hears "You kept your
// sign-in to yourself" or "You held the line ... before your name ended up on their work".
// Run with: node test/js/ca16-anjali-signoff-ink.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/ca16_insider_risk/ink/anjali_rao.json'), 'utf8').replace(/^﻿/, '');

const KEPT = 'You kept your sign-in to yourself';
const HELD = 'You held the line on the one that counted';
const LEND = 'Lending a login feels kind';
const WAIT = "That's the kiosk done. Have a look round the room. Something may come up, and the kiosk will pick up where you left it.";
const HANDLED = "That's them handled.";

function signoff({ keyCaught, choice, caught, quiet = false, complete = false, hostSaid = false }) {
  const story = new Story(compiled);
  const vs = story.variablesState;
  vs.kit_defend_done = true;
  vs.kit_quiet = quiet;
  vs.kit_key_caught = keyCaught;
  vs.kit_caught = caught;
  vs.kit_ca16_signin_choice = choice;
  vs.kit_ca16_done = choice !== '';
  vs.kit_ca16_out = choice !== '';
  vs.episode_e16_insider_risk_defend_complete = complete;
  vs.kit_ca16_host_said = hostSaid;
  story.ChoosePathString('hub');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue().trim());
  return lines.join('\n');
}

const expected = (keyCaught, choice, caught) => {
  if (choice === 'lend') return LEND;
  if (keyCaught) return caught ? KEPT : HELD;
  return null;
};

test('every route hears at most one sign-in line, and it is true', () => {
  const table = [];
  for (const keyCaught of [true, false]) {
    for (const choice of ['', 'lend', 'desk', 'silent']) {
      for (const caught of [true, false]) {
        const text = signoff({ keyCaught, choice, caught });
        const heard = [KEPT, HELD, LEND].filter((l) => text.includes(l));
        const want = expected(keyCaught, choice, caught);
        assert.deepEqual(heard, want ? [want] : [], `key=${keyCaught} choice="${choice}" caught=${caught}`);
        table.push(`key=${keyCaught} choice=${choice || '-'} caught=${caught} -> ${heard[0] ? heard[0].slice(0, 24) : '(none)'}`);
      }
    }
  }
  if (process.env.SHOW_TABLE) console.log(table.join('\n'));
});

test('a lender who caught the request hears neither the kept nor the held line', () => {
  for (const caught of [true, false]) {
    const text = signoff({ keyCaught: true, choice: 'lend', caught });
    assert.ok(text.includes(LEND));
    assert.ok(!text.includes(KEPT));
    assert.ok(!text.includes(HELD));
  }
});

test('no sign-in sign-off while the kiosk episode is still running (kit_quiet)', () => {
  for (const choice of ['', 'lend', 'desk', 'silent']) {
    for (const keyCaught of [true, false]) {
      const text = signoff({ keyCaught, choice, caught: true, quiet: true });
      for (const l of [KEPT, HELD, LEND]) assert.ok(!text.includes(l), `quiet choice="${choice}" key=${keyCaught}`);
      assert.ok(!text.includes('A sign-in stays yours alone'), 'sign-off paragraph held back');
    }
  }
});

test('after the episode completes, the waiting line plays before host_said, the old lines only after', () => {
  for (const quiet of [false, true]) {
    const before = signoff({ keyCaught: true, choice: 'desk', caught: true, quiet, complete: true, hostSaid: false });
    if (quiet) {
      assert.ok(before.includes(WAIT), 'waiting line after X (kit_quiet)');
      assert.ok(!before.includes(HANDLED), 'old lines held back before host_said');
    }
    const after = signoff({ keyCaught: true, choice: 'desk', caught: true, quiet, complete: true, hostSaid: true });
    assert.ok(after.includes(HANDLED), 'old lines after host_said');
    assert.ok(!after.includes(WAIT), 'no waiting line after host_said');
  }
});
  assert.ok(noX.includes(WAIT) && !noX.includes(HANDLED));
});
