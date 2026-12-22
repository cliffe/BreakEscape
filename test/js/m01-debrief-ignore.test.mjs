// m01 debrief: "read the contingency file and did nothing" counts as the ignore outcome.
// The phone knots that used to set kevin_choice = "ignore" are unreachable, so the debrief
// infers it at `start`. Run with: node test/js/m01-debrief-ignore.test.mjs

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
const json = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_closing_debrief.json'), 'utf8').replace(/^﻿/, '');

const IGNORE_BEAT = /They're arresting Kevin Park now/;
const WARN_BEAT = /you warned Kevin about the frame-up/;

// Play the debrief from `start`, taking the first choice each time, and
// return everything HaX said plus the story (for variable checks).
function play(vars) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('start');
    let text = '';
    for (let i = 0; i < 60; i++) {
        while (s.canContinue) text += s.Continue();
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    return { text, s };
}

test('read the contingency file and chose nothing: the ignore beat plays', () => {
    const { text, s } = play({ contingency_file_read: true });
    assert.match(text, IGNORE_BEAT);
    assert.doesNotMatch(text, WARN_BEAT);
    assert.equal(s.variablesState.kevin_choice, 'ignore');
});

test('never read the file: no frame-up beat and kevin_choice stays empty', () => {
    const { text, s } = play({ contingency_file_read: false });
    assert.doesNotMatch(text, IGNORE_BEAT);
    assert.doesNotMatch(text, WARN_BEAT);
    assert.equal(s.variablesState.kevin_choice, '');
});

test('warned Kevin: the warn beat plays, not the ignore beat, and the choice is kept', () => {
    const { text, s } = play({ contingency_file_read: true, kevin_choice: 'warn' });
    assert.match(text, WARN_BEAT);
    assert.doesNotMatch(text, IGNORE_BEAT);
    assert.equal(s.variablesState.kevin_choice, 'warn');
});

test('Kevin was removed: no ignore inferred even with the file read', () => {
    const { text, s } = play({ contingency_file_read: true, kevin_ko: true });
    assert.doesNotMatch(text, IGNORE_BEAT);
    assert.equal(s.variablesState.kevin_choice, '');
});

const LOG_LINE = "Agent HaX: The paper log you took shows Derek's badge in the server room at 2 AM. That should have him cleared within the hour.";
const HOURS_LINE = "Agent HaX: He'll be questioned for hours before he's cleared.";

for (const took of [true, false]) {
    test(`arrest of Kevin, paper log ${took ? 'taken' : 'not taken'}: the matching line, and the owning-up reply`, () => {
        const s = new Story(json);
        s.variablesState.doc_it_incident_log = took;
        s.ChoosePathString('kevin_arrest_details');
        const text = s.ContinueMaximally();
        assert.equal(text.includes(LOG_LINE), took, text);
        assert.equal(text.includes(HOURS_LINE), !took, text);
        s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => /I saw the files/.test(c.text)));
        const reply = s.ContinueMaximally();
        assert.match(reply, /I know\. You'd read what Derek had planned for him\./);
        assert.doesNotMatch(reply, /computer logs/);
    });
}

// Kevin's gear: "logged under Kevin's name" contradicts the paper log that has just cleared him.
const GEAR_LINE = /Every door you badged through is logged under Kevin's name/;

for (const [name, vars, plays] of [
    ['left to be blamed, paper log taken', { kevin_choice: 'ignore', doc_it_incident_log: true }, false],
    ['left to be blamed, no paper log', { kevin_choice: 'ignore', doc_it_incident_log: false }, true],
    ['never knew about the frame-up, paper log taken', { kevin_choice: '', doc_it_incident_log: true }, true],
]) {
    test(`Kevin's gear taken, ${name}: the badge-log line ${plays ? 'plays' : 'is left out'}`, () => {
        const s = new Story(json);
        s.variablesState.kevin_gear_all = true;
        for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
        s.ChoosePathString('security_audit_review');
        let text = '';
        while (s.canContinue) text += s.Continue();
        assert.equal(GEAR_LINE.test(text), plays, text);
    });
}
