// The lodge's in-person opening (scenarios/eh_lodge/ink/ded_l_opening.ink): the REAL compiled story run
// under inkjs down every route. Each route ends, its last line carries #exit_conversation and the
// guard global, the casebook opens once, the opening offers at most two choices, every picture it
// names exists, and it never names the things the opening must not.
// Run with: node test/js/eh-lodge-opening-ink.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_opening.json'), 'utf8').replace(/^\uFEFF/, '');

/** Play one route: pick option `pick` at the menu. Returns the lines, their tags and the menus met. */
function play(pick) {
  const story = new Story(compiled);
  const lines = [];
  const menus = [];
  for (let guard = 0; guard < 100; guard++) {
    while (story.canContinue) {
      const text = story.Continue().trim();
      lines.push({ text, tags: (story.currentTags || []).map((t) => t.trim()) });
    }
    if (!story.currentChoices.length) break;
    menus.push(story.currentChoices.map((c) => c.text));
    story.ChooseChoiceIndex(Math.min(pick, story.currentChoices.length - 1));
  }
  return { lines, menus, ended: !story.canContinue && story.currentChoices.length === 0 };
}

const spoken = (lines) => lines.filter((l) => l.text && !/^Background\s*\[/i.test(l.text));

for (const pick of [0, 1]) {
  test(`route ${pick}: ends, shows its last line, then exits and sets the guard`, () => {
    const { lines, ended } = play(pick);
    assert.ok(ended, 'the story ends with no choices left');
    // The closing tags sit in a step of their own: on a spoken line that follows another,
    // the chat closes before that line is shown.
    const last = lines[lines.length - 1];
    assert.equal(last.text, '', 'the closing step has no text');
    assert.ok(last.tags.includes('exit_conversation'), 'the last step exits');
    assert.ok(last.tags.includes('set_global:ded_l_opening_done:true'), 'the last step sets the guard');
    const exits = lines.filter((l) => l.tags.includes('exit_conversation'));
    assert.equal(exits.length, 1, 'one exit');
  });

  test(`route ${pick}: 8 to 11 spoken lines, the last hands over to the key`, () => {
    const said = spoken(play(pick).lines);
    assert.ok(said.length >= 8 && said.length <= 11, `spoken lines: ${said.length}`);
    // The casebook opens when the chat closes (a scenario mapping): a trigger tag here
    // would bring the player back into the chat afterwards.
    assert.ok(!said.some((l) => l.tags.some((t) => /^trigger_minigame\b/.test(t))), 'no casebook tag in the ink');
    assert.match(said[said.length - 1].text, /key/i, 'the last line hands over to the key');
  });
}

test('at most two choices', () => {
  for (const pick of [0, 1]) {
    const { menus } = play(pick);
    assert.ok(menus.length <= 1, `menus: ${menus.length}`);
    for (const m of menus) assert.ok(m.length <= 2, `options: ${m.length}`);
  }
});

test('every picture exists and the opening names nothing it must not', () => {
  const all = [...play(0).lines, ...play(1).lines];
  for (const l of all) {
    const m = /^Background\s*\[\s*([^\]]+?)\s*\]/i.exec(l.text);
    if (!m || /^(room|none)$/i.test(m[1])) continue;
    assert.ok(existsSync(join(root, 'public/break_escape', m[1])), `missing picture: ${m[1]}`);
  }
  const text = all.map((l) => l.text).join('\n');
  for (const banned of [/cthulhu/i, /eldritch/i, /\bOrder\b/, /\bR'lyeh\b/i, /\bDagon\b/i]) {
    assert.ok(!banned.test(text), `must not say ${banned}`);
  }
  assert.match(text, /SAFETYNET/);
  assert.match(text, /The Athenaeum of Maritime Antiquities/);
});

test('the closing step also sets what the old phone brief set at its end (task, clocks, turn call)', () => {
  for (const pick of [0, 1]) {
    const tags = play(pick).lines.at(-1).tags;
    for (const g of ['eh_briefing_done', 'lodge_evening_started']) assert.ok(tags.includes(`set_global:${g}:true`), g);
  }
});

test('the casebook picture shows once, on the line that introduces the casebook', () => {
  for (const pick of [0, 1]) {
    const shown = play(pick).lines.filter((l) => l.tags.some((t) => /^show_item\b/.test(t)));
    assert.equal(shown.length, 1);
    assert.ok(shown[0].tags.includes('show_item:casebook'));
    assert.match(shown[0].text, /casebook/);
  }
});

test('a re-talk after the opening does not replay it', () => {
  const story = new Story(compiled);
  story.variablesState.ded_l_opening_done = true;
  const said = [];
  while (story.canContinue) said.push(story.Continue().trim());
  assert.equal(said.filter(Boolean).length, 1);
  assert.ok(!said.join(' ').includes('SAFETYNET'));
});

test('the opening says what the job is: a cult in the club, a rite at high tide, find who is in it, and who they pass for', () => {
  const text = play(0).lines.map((l) => l.text).join('\n');
  assert.match(text, /cult hiding inside this club/);
  assert.match(text, /rite at high tide tonight/);
  assert.match(text, /work out who's in it/);
  assert.match(text, /hoping to join/);
  // Owner, 29 Dec: the tide bell and vestry door line was riddle-speak; it is gone from the opening
  assert.doesNotMatch(text, /nine-thirteen|vestry door|tide bell/);
});
