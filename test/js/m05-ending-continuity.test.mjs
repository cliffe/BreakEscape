// m05 ending continuity: the debrief must not say HaX has an envelope the player sold, or that the list
// was never found while the player carried it out, or that Patricia reported a guess only HaX heard.
// Run with: node test/js/m05-ending-continuity.test.mjs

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
const json = readFileSync(join(root, 'scenarios/m05_insider_trading/ink/m05_closing_debrief.json'), 'utf8').replace(/^﻿/, '');

function play(knot, vars) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    let out = '';
    for (let i = 0; i < 12; i++) {
        while (s.canContinue) out += s.Continue();
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    return out;
}

const kept = /You kept the TalentStack envelope\. The names stay with us/;
const inReport = /The TalentStack list went into your report/;
const neverFound = /We never found the list/;

for (const knot of ['torres_arrested_no_treatment_path', 'torres_arrested_with_treatment_path']) {
    test(`${knot}: a sold envelope is not "kept"`, () => {
        const sold = { envelope_taken: true, recruiter_deal_offered: true, recruiter_deal_decided: true, recruiter_deal_accepted: true };
        assert.doesNotMatch(play(knot, sold), kept);
        assert.match(play(knot, { envelope_taken: true }), kept);
        assert.doesNotMatch(play(knot, { envelope_taken: true, envelope_posted: true }), kept);
    });
}

for (const [name, decided] of [['refused', true], ['unanswered', false]]) {
    const vars = { recruiter_deal_offered: true, recruiter_deal_decided: decided, found_pipeline_list: false };
    test(`offer ${name}: an envelope carried out unread counts as the list found`, () => {
        const out = play('recruiter_reckoning', { ...vars, envelope_taken: true });
        assert.match(out, inReport);
        assert.doesNotMatch(out, neverFound);
    });
    test(`offer ${name}: no envelope, or one Torres posted, is still not found`, () => {
        for (const v of [{}, { envelope_taken: true, envelope_posted: true }]) {
            const out = play('recruiter_reckoning', { ...vars, ...v });
            assert.match(out, neverFound);
            assert.doesNotMatch(out, inReport);
        }
    });
}

test('a wrong guess is "in the report", not in one Patricia wrote', () => {
    for (const patricia_ko of [false, true]) {
        const out = play('the_night', { torres_reason_guessed: true, patricia_ko });
        assert.match(out, /before the right one\. That's in the report\./);
        assert.doesNotMatch(out, /Patricia's report/);
    }
});
