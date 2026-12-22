// A29: talk_to_maya stays locked until Kevin is met. Maya's ink must not complete
// that locked task; the meet_kevin catch-up completes it once she has revealed herself (revealed_informant).
// Run with: node --test test/js/m01-maya-before-kevin.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m01_first_contact');
const erb = readFileSync(join(dir, 'scenario.json.erb'), 'utf8');
const mayaInk = readFileSync(join(dir, 'ink/m01_npc_maya.ink'), 'utf8');
const mayaJson = readFileSync(join(dir, 'ink/m01_npc_maya.json'), 'utf8').replace(/^\uFEFF/, '');

function playMaya(vars, picks = []) {
    const s = new Story(mayaJson);
    for (const [k, v] of Object.entries(vars || {})) s.variablesState[k] = v;
    s.ChoosePathString('start');
    const tags = [];
    const run = () => {
        while (s.canContinue) {
            s.Continue();
            tags.push(...s.currentTags);
        }
    };
    run();
    for (const pick of picks) {
        const choice = s.currentChoices.find((c) => c.text === pick);
        assert.ok(choice, `no choice "${pick}"`);
        s.ChooseChoiceIndex(choice.index);
        run();
    }
    return tags;
}

test('A29: talk_to_maya starts locked and opens only after meet_kevin', () => {
    assert.match(erb, /"taskId": "talk_to_maya"[\s\S]*?"status": "locked"/);
    assert.match(erb, /"eventPattern": "objective_task_completed:meet_kevin"[\s\S]*?"unlockTask": \["talk_to_maya", "find_derek_access"\]/);
    assert.match(erb, /"m01_kevin_met": false/);
    assert.match(erb, /"setGlobal": \{ "m01_kevin_met": true \}/);
});

test('A29: Maya already talked to before Kevin is completed by the catch-up mapping', () => {
    assert.match(erb, /"condition": "globalVars.revealed_informant === true"[\s\S]*?"completeTask": "talk_to_maya"/);
});

// E22: the task ticks when she reveals herself, not when the chat opens.
test('A29: Maya ink completes the task at each of the three reveals, only after Kevin is met', () => {
    const reveals = [
        ['SAFETYNET sent me'],
        ['What message?', "I'm from SAFETYNET"],
        ['What message?', "I'm here to stop it."],
    ];
    assert.match(erb, /"revealed_informant": false/);
    for (const picks of reveals) {
        const path = ['You seem nervous', ...picks];
        const label = path.join(' > ');
        const before = playMaya({}, path);
        assert.ok(before.includes('set_variable:talked_to_maya=true'), label);
        assert.ok(!before.includes('complete_task:talk_to_maya'), `locked task must not complete before Kevin: ${label}`);
        for (const met of [{ talked_to_kevin: true }, { m01_kevin_met: true }]) {
            assert.ok(!playMaya(met).includes('complete_task:talk_to_maya'), 'opening her chat must not complete it');
            assert.ok(playMaya(met, path).includes('complete_task:talk_to_maya'), label);
        }
    }
});
