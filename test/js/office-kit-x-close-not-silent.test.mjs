// X is the standard close, so closing a kit colleague's chat is not a choice (13 Dec, "X records silent" friction bug).
// Before: `conversation_closed:<colleague>` turned a choice at "asked" into "silent" (onceOnly), so a learner who pressed X
// was scored and barked at as if they had chosen to say nothing. Now it writes "" back (not onceOnly, so every X does),
// the question is put again on the next talk, and only the real [Say nothing] button (ink) records "silent".
// Covers: every kit X-close record (kit data), and the real compiled inks with the real rendered shells for two earlier
// kit episodes (ca03, ca05) and the two A3 slip-scene episodes (ca14, ca18).
// Run with: node test/js/office-kit-x-close-not-silent.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, holds } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const inkLoad = (f) => readFileSync(join(root, 'scenarios/_office_kit/ink', f), 'utf8').replace(/^﻿/, '');
const kitDir = join(root, 'planning_notes/phishing_and_social_engineering/awareness/office_kits');

// every kit X-close record: [file, key, mapping]
const closers = [];
for (const f of readdirSync(kitDir).filter((n) => n.endsWith('.json') && n !== 'episodes.json')) {
  const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
      if (/^conversation_closed:/.test(o.eventPattern || '') && /_sets_ca\d+_\w*choice$/.test(o._kitKey || '')) closers.push([f, o._kitKey, o]);
      Object.values(o).forEach(walk);
    }
  };
  walk(JSON.parse(readFileSync(join(kitDir, f), 'utf8')));
}

test('the kit holds every X-close record the shells carry (18)', () => {
  assert.equal(closers.length, 18);
});

test('no kit X-close record writes an answer: each empties its choice, repeats, and reads "asked"', () => {
  for (const [f, key, m] of closers) {
    const keys = Object.keys(m.setGlobal);
    assert.equal(keys.length, 1, `${f} ${key}: writes only the choice`);
    assert.equal(m.setGlobal[keys[0]], '', `${f} ${key}: X empties ${keys[0]} (it used to write silent / leave)`);
    assert.equal(m.onceOnly, undefined, `${f} ${key}: not onceOnly, so a second X empties it again`);
    assert.ok(m.condition.includes(`globalVars.${keys[0]} === 'asked'`), `${f} ${key}: only while the question is open`);
    assert.ok(!m.condition.includes('||'), `${f} ${key}: no ||`);
  }
});

// [shell, colleague id, ink file, choice global, extra globals, the real silent value, the globals that make the ask live]
const EPS = [
  ['ca03_helpdesk_reset', 'kit_anjali_rao', 'anjali_rao_ambient.json', 'kit_ca03_choice', {}, 'silent'],
  ['ca05_signin_pages', 'kit_darren_price', 'darren_price_ambient.json', 'kit_ca05_prompt_choice', { kit_key_caught: true }, 'silent'],
  ['ca14_social_media', 'kit_lorna_easton', 'lorna_easton_ambient.json', 'kit_ca14_photo_choice', { kit_key_caught: true, kit_ca14_seen: true }, 'silent'],
  ['ca18_credential_attacks_at_scale', 'kit_lorna_easton', 'lorna_easton_ambient.json', 'kit_ca18_reset_choice', { kit_key_caught: true }, 'silent'],
  // slip runs: the visit knot plays the consequence lines first, so the question is reached after a longer scene
  ['ca14_social_media', 'kit_lorna_easton', 'lorna_easton_ambient.json', 'kit_ca14_photo_choice', { kit_key_caught: false, kit_ca14_seen: true }, 'silent'],
  ['ca18_credential_attacks_at_scale', 'kit_lorna_easton', 'lorna_easton_ambient.json', 'kit_ca18_reset_choice', { kit_key_caught: false }, 'silent'],
];

// a talk: a new story, the ink's synced globals read from the game's globals, opened at `start` (what the engine does)
function talk(file, globals) {
  const story = new Story(inkLoad(file));
  const defaults = story.variablesState._defaultGlobalVariables;
  for (const [k, v] of Object.entries(globals)) if (defaults.has(k)) story.variablesState[k] = v;
  story.ChoosePathString('start');
  const lines = [];
  while (story.canContinue) lines.push(story.Continue());
  return { story, lines };
}
// the engine mirrors the ink's writes into the game's globals
function syncBack(story, globals, choiceKey) { globals[choiceKey] = story.variablesState[choiceKey]; }

for (const [shell, npc, file, choice, extra, silent] of EPS) {
  const ep = shell.slice(0, 4);
  const slip = extra.kit_key_caught === false;
  const { scenario, error } = renderScenario(shell);
  const skip = error ? `render failed: ${String(error).slice(0, 80)}` : false;
  const close = scenario && npcsOf(scenario).find((n) => n.id === npc)?.eventMappings.find((m) => m.eventPattern === `conversation_closed:${npc}` && m.setGlobal && choice in m.setGlobal);
  const live = () => ({ kit_defend_done: false, [`kit_${ep}_out`]: true, [`kit_${ep}_there`]: true, [`kit_${ep}_asked`]: true, ...extra, [choice]: '' });
  const pressX = (g) => { if (holds(close.condition, { data: {}, globals: g })) Object.assign(g, close.setGlobal); };

  test(`${ep}${slip ? ' slip' : ''}: X while the question is open leaves the choice empty, and the colleague puts it again`, { skip }, () => {
    const g = live();
    assert.ok(close, 'the shell has the X-close record');
    let { story, lines } = talk(file, g);
    syncBack(story, g, choice);
    assert.equal(g[choice], 'asked', 'the question is open');
    assert.ok(story.currentChoices.length >= 3, 'the answers show');
    pressX(g);
    assert.equal(g[choice], '', 'X empties the choice');
    // X again and again: not onceOnly, so each round empties it
    for (let round = 0; round < 2; round++) {
      ({ story, lines } = talk(file, g));
      syncBack(story, g, choice);
      assert.equal(g[choice], 'asked', `round ${round}: the question is put again on the next talk`);
      assert.ok(story.currentChoices.length >= 3, `round ${round}: the answers show again`);
      pressX(g);
      assert.equal(g[choice], '', `round ${round}: a further X empties it again`);
    }
    // and the learner can still answer after all those closes
    ({ story } = talk(file, g));
    syncBack(story, g, choice);
    // the last non-silent button (ca03's first is a "what's the risk?" aside that loops back to the question)
    const idx = story.currentChoices.map((c) => c.text).map((x, i) => (/Say nothing/.test(x) ? -1 : i)).filter((i) => i >= 0).pop();
    story.ChooseChoiceIndex(idx);
    while (story.canContinue) story.Continue();
    syncBack(story, g, choice);
    assert.ok(g[choice] !== '' && g[choice] !== 'asked' && g[choice] !== silent, `an answer after the Xs records (${g[choice]})`);
  });

  test(`${ep}${slip ? ' slip' : ''}: a real [Say nothing] still records ${silent}, and the close after it does not undo it`, { skip }, () => {
    const g = live();
    let { story } = talk(file, g);
    syncBack(story, g, choice);
    const idx = story.currentChoices.findIndex((c) => /Say nothing/.test(c.text));
    assert.ok(idx >= 0, 'the Say nothing button shows');
    story.ChooseChoiceIndex(idx);
    while (story.canContinue) story.Continue();
    syncBack(story, g, choice);
    assert.equal(g[choice], silent, 'the button records silent');
    pressX(g);   // the chat closes after the button (#exit_conversation)
    assert.equal(g[choice], silent, 'the close that follows leaves silent alone');
  });
}
