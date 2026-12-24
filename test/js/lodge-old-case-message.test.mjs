// A lodge case started before the personal quests keeps its old scenario while the talk is served live, so Report in can
// never work there ("The line's down. Try again." for ever). The handler tells such a case by rite_call, which only newer
// scenarios declare, and says to start a new one. A new case must never see that message.
// Run with: bin/test-js test/js/lodge-old-case-message.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const inkjs = createRequire(import.meta.url)('../../public/break_escape/assets/vendor/ink.js');
const root = new URL('../../', import.meta.url);
const compiled = readFileSync(new URL('scenarios/eh_lodge/ink/ded_l_handler.json', root), 'utf8').replace(/^\uFEFF/, '');
const ENTRIES = ['start', 'hub', 'report_in', 'ready_below', 'tool_bags', 'tool_devices', 'tool_raffle', 'tool_vestry', 'tool_office', 'circle_warned'];
const OLD = { eh_briefing_done: true, deduction_closed: false };

function open(knot, globals) {
    const s = new inkjs.Story(compiled);
    s.allowExternalFunctionFallbacks = true;
    // As the phone does: only globals the case declares reach the story
    for (const [k, v] of Object.entries(globals)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    return s;
}
function read(s) {
    const lines = []; const tags = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); tags.push(...s.currentTags); }
    return { lines, tags, choices: s.currentChoices.map((c) => c.text) };
}

test('an old open case hears it from every way into the thread, and nothing asks the server', () => {
    for (const k of ENTRIES) {
        const r = read(open(k, OLD));
        const text = r.lines.join(' ');
        assert.match(text, /can't be finished/, k);
        assert.match(text, /Start again or Start New Mission/, k);
        assert.match(text, /New Session/, k);
        assert.match(text, /progress won't carry over/, k);
        assert.doesNotMatch(text, /Try again/, k);
        assert.ok(!r.tags.some((t) => /^report_in/.test(t)), k);
        assert.deepEqual(r.choices, ['Understood.'], k);
        for (const l of r.lines) assert.ok(l.split(/\s+/).length <= 25, l);
    }
});

test('the reply closes the thread, and opening it again says it in one line', () => {
    const s = open('hub', OLD);
    read(s);
    s.ChooseChoiceIndex(0);
    const r = read(s);
    assert.ok(r.tags.includes('exit_conversation'));
    assert.match(r.lines[0], /See you in the new one/);
    const lines = r.lines.slice(1);
    const { choices } = r;
    assert.equal(lines.length, 1);
    assert.match(lines[0], /can't be finished.*Start again.*New Session/);
    assert.deepEqual(choices, ['Understood.']);
});

test('a reply from the menu saved before the update still ends at the message', () => {
    // The phone shows the saved choices on the first opening; each one's knot must lead here
    for (const k of ['hub.choices', 'hub.late_opt_in', 'tips', 'tide_how']) {
        const s = open(k, OLD);
        let r = read(s);
        const text = r.lines.join(' ');
        assert.match(text, /can't be finished/, k);
        assert.deepEqual(r.choices, ['Understood.'], k);
    }
});

test('an old case that was already closed is sent below, not told to start again', () => {
    for (const k of ENTRIES) {
        const text = read(open(k, { ...OLD, deduction_closed: true })).lines.join(' ');
        assert.match(text, /The case is closed\. Go below/, k);
        assert.doesNotMatch(text, /can't be finished/, k);
    }
});

test('a case made today declares rite_call from 0 up, so it never sees the message', () => {
    const sc = JSON.parse(execFileSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(new URL('scenarios/eh_lodge/scenario.json.erb', root), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64e6 }));
    assert.equal(sc.globalVariables.rite_call, 0);
    for (const rite_call of [0, 1, 2]) {
        for (const k of ENTRIES) {
            const r = read(open(k, { ...sc.globalVariables, eh_briefing_done: true, rite_call }));
            assert.doesNotMatch(r.lines.join(' '), /can't be finished/, k);
            assert.notDeepEqual(r.choices, ['Understood.'], k);
        }
    }
});
