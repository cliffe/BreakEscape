/** test_greyed_choices: each of the three hubs has four #needs: choices and every reason key exists. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/test_greyed_choices');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const { needsOf } = await import(join(root, 'public/break_escape/js/minigames/helpers/choice-gate.js'));

// The scenario is plain JSON below its ERB comment line
const scenario = JSON.parse(readFileSync(join(dir, 'scenario.json.erb'), 'utf8').replace(/<%#.*?%>/gs, ''));
const strings = scenario.social.deduction.strings;

for (const npc of ['greyed_plain', 'greyed_icons', 'greyed_phone']) {
    test(`${npc}: hub of seven, four #needs: with a known reason`, () => {
        const story = new inkjs.Story(readFileSync(join(dir, `ink/${npc}.json`), 'utf8').replace(/^\uFEFF/, ''));
        story.ChoosePathString('start');
        story.ContinueMaximally();
        assert.equal(story.currentChoices.length, 7);
        const needs = story.currentChoices.map((c) => needsOf(c.tags)).filter(Boolean);
        assert.equal(needs.length, 4);
        for (const n of needs) {
            assert.equal(scenario.globalVariables[n.global], false, n.global);
            assert.ok(strings[n.reasonKey], n.reasonKey);
        }
    });
}
