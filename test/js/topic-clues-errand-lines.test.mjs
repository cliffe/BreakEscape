// test_topic_clues errands, on the compiled ink: the flask line waits for the ask and the flask; "Funny you ask" once.
// Run with: bin/test-js test/js/topic-clues-errand-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const inkjs = createRequire(import.meta.url)('../../public/break_escape/assets/vendor/ink.js');
const load = (n) => new inkjs.Story(readFileSync(new URL(`../../scenarios/test_topic_clues/ink/${n}.json`, import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const say = (s) => { let out = ''; while (s.canContinue) out += s.Continue(); return out.trim(); };
const pick = (s, text) => { s.ChooseChoiceIndex(s.currentChoices.find((c) => c.text === text).index); return say(s); };
const hub = (s) => { s.ChoosePathString('hub'); say(s); };
const offered = (s, text) => s.currentChoices.some((c) => c.text === text);
const scenario = readFileSync(new URL('../../scenarios/test_topic_clues/scenario.json.erb', import.meta.url), 'utf8');

test("\"Here's your flask\" needs the errand asked and the flask held", () => {
    // the page only syncs declared globals into ink
    for (const g of ['pq_ash_ready', 'pq_ash_early', 'pq_ash_handed']) assert.ok(scenario.includes(`"${g}": false`), g);
    const s = load('tc_ash');
    say(s);
    s.variablesState.pq_ash_ready = true;
    hub(s);
    assert.ok(!offered(s, "Here's your flask"), 'held but not asked');
    s.variablesState.pq_ash_ready = false;
    pick(s, 'Need anything?');
    assert.ok(!offered(s, "Here's your flask"), 'asked but not held');
    for (const g of ['pq_ash_ready', 'pq_ash_early']) {
        s.variablesState[g] = true;
        hub(s);
        assert.ok(offered(s, "Here's your flask"), g);
        s.variablesState[g] = false;
    }
});

test('Cole says "Funny you ask" once, then a short line', () => {
    const s = load('tc_cole');
    say(s);
    s.variablesState.pq_cole_wants = 'key_bells';
    hub(s);
    assert.match(pick(s, 'What was it you lost?'), /^Funny you ask\.\s+My little brass bell/);
    assert.equal(pick(s, 'What was it you lost?'), 'Still after my little brass bell.');
});

test('Report in says the case file is ready once the call is open', () => {
    assert.ok(scenario.includes('"case_call_open": false'));
    const report = (open) => {
        const s = load('tc_office_phone');
        say(s);
        s.variablesState.case_call_open = open;
        hub(s);
        pick(s, 'Report in');
        return pick(s, 'Yes, report in');
    };
    assert.match(report(false), /isn't taking the call yet/);
    assert.match(report(true), /^One moment\.\s+The case file is ready when you are\.$/);
});

test('Report in: the server hears of it before the reply is chosen, so the reply that unmasked everybody says so', () => {
    const s = load('tc_office_phone');
    say(s);
    hub(s);
    s.ChooseChoiceIndex(s.currentChoices.find((c) => c.text === 'Report in').index);
    say(s);
    s.ChooseChoiceIndex(s.currentChoices.find((c) => c.text === 'Yes, report in').index);
    // As the phone does: one line, its tags run and are waited for, then the next line.
    const lines = [];
    while (s.canContinue) {
        lines.push(s.Continue().trim());
        if (s.currentTags.some((t) => t.startsWith('report_in'))) {
            s.variablesState.pq_all_revealed = true;
            s.variablesState.case_call_open = true;
        }
    }
    assert.equal(lines.filter(Boolean).at(-1), "Logged. That's all of them. Make the call from the case file.");
});

test('Ash: once the door log is read (or the flask is held) he does not ask for it to be read', () => {
    assert.ok(scenario.includes('"door_log_opened": false'), 'declared');
    assert.ok(/"object_interacted", "condition": "data\.objectId === 'tc_door_terminal'", "setGlobal": \{ "door_log_opened": true \}/.test(scenario), 'set by opening the door log');
    const ask = (globals) => {
        const s = load('tc_ash');
        say(s);
        Object.assign(s.variablesState, {});
        for (const [k, v] of Object.entries(globals)) s.variablesState[k] = v;
        hub(s);
        return pick(s, 'Need anything?');
    };
    assert.ok(ask({}).includes("once you've read the door log"));
    for (const g of ['door_log_opened', 'pq_ash_ready']) assert.equal(ask({ [g]: true }), 'My flask is in the store room. Bring it here.', g);
});

test('Ash: "Need anything?" goes once the errand is done', () => {
    const s = load('tc_ash');
    say(s);
    hub(s);
    assert.ok(offered(s, 'Need anything?'));
    s.variablesState.pq_ash_handed = true;
    hub(s);
    assert.ok(!offered(s, 'Need anything?'));
});
