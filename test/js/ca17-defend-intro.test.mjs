// ca17 R1205 finding 4: the Defend panel's line changes once the sort is done, so the inbox stage
// no longer says "Sort the everyday moments". Run with: node --test test/js/ca17-defend-intro.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const erb = JSON.parse(readFileSync(join(root, 'scenarios/ca17_acceptable_use_defend/scenario.json.erb'), 'utf8'));
const { pickCopyText } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/episode-runner/episode-model.js')).href);
const intro = erb.social.awarenessEpisode.strings.defendIntro;
const doneGlobal = 'episode_e17_acceptable_use_defend_defend_drill_done';

test('before the sort the panel says to sort, after it only the inbox is left', () => {
    assert.match(pickCopyText(intro, {}), /^Sort the everyday/);
    const after = pickCopyText(intro, { [doneGlobal]: true });
    assert.doesNotMatch(after, /Sort the everyday/);
    assert.match(after, /inbox/);
});

test('the condition global is declared so it syncs', () => {
    assert.equal(erb.globalVariables[doneGlobal], false);
});
