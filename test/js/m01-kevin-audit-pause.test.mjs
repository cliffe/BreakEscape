// Kevin's audit quiz can be put off and finished later: each question pauses and resumes at the
// same question, the score and influence match an unbroken run, and audit_doubt does not repeat.
// Run with: node test/js/m01-kevin-audit-pause.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || inkjs.default.Story;
const KEVIN = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_npc_kevin.json'), 'utf8').replace(/^\uFEFF/, '');

const PAUSE = 'Can we finish this later?';
const START = "I'd like to give you a preliminary security audit update";
const FINISH = "Let's finish that audit update.";
const HUB_BYE = "I'll keep investigating. Thanks for the help.";
const QUESTIONS = [/First, let's talk/, /Second question/, /Third: password/, /Fourth: personnel/, /Finally: data protection/];
const DOUBT = [/That's twice you've told me not to worry/, /starting to wonder if you've looked/];
const SCORE = ['influence', 'audit_correct_answers', 'audit_wrong_answers', 'audit_doubts', 'audit_questions_asked'];
// Choice index 0 is wrong on every question, 1 is right.
const PATTERNS = [[0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [0, 0, 1, 0, 1], [1, 0, 0, 1, 0]];

const run = (c) => {
    while (c.story.canContinue) { const line = c.story.Continue().trim(); if (line) c.said.push(line); }
    return c;
};
const choices = (c) => c.story.currentChoices.map((x) => x.text);
const pick = (c, text) => {
    const i = typeof text === 'number' ? text : choices(c).indexOf(text);
    assert.ok(i >= 0 && i < choices(c).length, `choice ${text} offered, got ${JSON.stringify(choices(c))}`);
    c.story.ChooseChoiceIndex(i);
    return run(c);
};
const open = (story) => {
    story.ChoosePathString('start');
    return run({ story, said: [] });
};
// A chat at Kevin's hub with the quiz on offer.
function fresh() {
    const story = new Story(KEVIN);
    for (const [k, v] of Object.entries({ met_kevin: true, given_lockpick: true, m01_kevin_chat_closed: true, influence: 3 })) {
        story.variablesState[k] = v;
    }
    return open(story);
}
const score = (c) => Object.fromEntries(SCORE.map((k) => [k, c.story.variablesState[k]]));
const count = (said, re) => said.filter((t) => re.test(t)).length;

// Answer `pattern`, pausing before each question numbered in `pauses`. `reopen` carries the story across.
function quiz(pattern, pauses, reopen = (c) => open(c.story)) {
    let c = pick(fresh(), START);
    const said = [];
    for (let q = 0; q < 5; q++) {
        if (pauses.includes(q)) {
            assert.equal(choices(c).length, 4);
            assert.equal(choices(c)[3], PAUSE, 'the last choice');
            const before = score(c);
            pick(c, PAUSE);
            assert.equal(c.said.at(-1), "Kevin Park: Sure. Come and find me when you've got a minute.");
            assert.deepEqual(choices(c), [], 'the story ends, as at the goodbye');
            assert.deepEqual(score(c), { ...before, audit_questions_asked: q }, 'the question is taken back');
            said.push(...c.said);
            c = reopen(c);
            assert.ok(choices(c).includes(FINISH) && !choices(c).includes(START), JSON.stringify(choices(c)));
            const mark = c.said.length;
            pick(c, FINISH);
            const after = c.said.slice(mark);
            assert.equal(after[0], 'Kevin Park: Okay. Where were we?');
            assert.match(after[1], QUESTIONS[q], `resumes at question ${q + 1}`);
            assert.equal(after.length, 2, 'no repeated audit_doubt line');
            assert.equal(c.story.variablesState.audit_paused, false);
        }
        pick(c, pattern[q]);
    }
    said.push(...c.said);
    assert.equal(c.story.variablesState.security_audit_given, true);
    return { c, said };
}

test('every question pauses and resumes at the same question, with the score untouched', () => {
    for (const pattern of PATTERNS) {
        const unbroken = quiz(pattern, []);
        for (let q = 0; q < 5; q++) {
            const paused = quiz(pattern, [q]);
            assert.deepEqual(score(paused.c), score(unbroken.c), `pattern ${pattern}, pause at ${q + 1}`);
            for (const line of DOUBT) assert.equal(count(paused.said, line), count(unbroken.said, line));
        }
    }
});

test('two pauses give the same score and influence as an unbroken run', () => {
    for (const pattern of PATTERNS) {
        const unbroken = quiz(pattern, []);
        for (const pauses of [[0, 1], [2, 3], [2, 4], [3, 4]]) {
            const paused = quiz(pattern, pauses);
            assert.deepEqual(score(paused.c), score(unbroken.c), `pattern ${pattern}, pauses ${pauses}`);
            for (const line of DOUBT) assert.equal(count(paused.said, line), count(unbroken.said, line));
        }
    }
});

test('saved with ToJson after a pause, a new Story still resumes at that question', () => {
    const viaSave = (c) => {
        const story = new Story(KEVIN);
        story.state.LoadJson(c.story.state.ToJson());
        return open(story);
    };
    for (let q = 0; q < 5; q++) {
        assert.deepEqual(score(quiz(PATTERNS[2], [q], viaSave).c), score(quiz(PATTERNS[2], []).c));
    }
});

test('pausing at question 1 before any answer, then leaving by the hub goodbye, still resumes', () => {
    const c = pick(pick(fresh(), START), PAUSE);
    const again = open(c.story);
    pick(again, HUB_BYE);
    const third = open(again.story);
    pick(third, FINISH);
    assert.match(third.said.at(-1), QUESTIONS[0]);
});
