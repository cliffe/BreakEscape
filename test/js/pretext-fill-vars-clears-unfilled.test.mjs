// fillPretextVars: a card slot with no blank is emptied. The ink VARs live in the NPC's saved story
// state, so a second call (ca03 Ring again) must not keep the last call's refused answer.
// Run with: node --test test/js/pretext-fill-vars-clears-unfilled.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'pretext-fill-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/global-writer.js', 'global-writer.mjs');
copy('systems/social-influence.js', 'social-influence.mjs', (s) => s.replace("'./global-writer.js'", "'./global-writer.mjs'"));
copy('systems/social-intel.js', 'social-intel.mjs', (s) => s.replace("'./global-writer.js'", "'./global-writer.mjs'"));
copy('minigames/person-chat/person-chat-pretext.js', 'person-chat-pretext.mjs', (s) => s
    .replace("'../../systems/global-writer.js'", "'./global-writer.mjs'")
    .replace("'../../systems/social-influence.js'", "'./social-influence.mjs'")
    .replace("'../../systems/social-intel.js'", "'./social-intel.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const { fillPretextVars } = await import(pathToFileURL(join(dir, 'person-chat-pretext.mjs')).href);
const compiled = readFileSync(join(here, '../../scenarios/ca03_helpdesk_reset/ink/leila_servicedesk.json'), 'utf8').replace(/^﻿/, '');

test('a slot with no blank is emptied, slots with a blank are set', () => {
  const story = new Story(compiled);
  const vs = story.variablesState;
  vs.pretext_team_name = 'Underwriting'; vs.pretext_team_value = 'underwriting';
  vs.pretext_manager_name = 'Old'; vs.pretext_manager_value = 'old';
  fillPretextVars(story, { who: { value: 'gordon_full', label: 'Gordon McLeish' }, manager: { value: 'okonkwo_full', label: 'Ngozi Okonkwo' } });
  assert.equal(vs.pretext_who_name, 'Gordon McLeish');
  assert.equal(vs.pretext_manager_value, 'okonkwo_full');
  assert.equal(vs.pretext_team_name, '');
  assert.equal(vs.pretext_team_value, '');
  assert.equal(vs.pretext_staffId_name, '');
});
