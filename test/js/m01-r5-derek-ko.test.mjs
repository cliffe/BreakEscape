// m01 R5 (PX leg 10b-3): after the fight choice the player may be knocked out and respawn;
// the reload restarts Derek's chat at start. It must resume at the decision with one line,
// not replay the four menus, and the fight outcome must point at the dropped launch device.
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
const src = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_derek_confrontation.json'), 'utf8').replace(/^﻿/, '');

const REENTRY = "Back on your feet. Then let's finish this.";

function drain(s) {
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    return lines;
}
function open(vars) {
    const s = new Story(src);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('start');
    return s;
}

test('Derek: fight flag set, reopening shows one line then the five-way decision', () => {
    const s = open({ entropy_reveal_read: true, derek_fight_triggered: true });
    const lines = drain(s);
    assert.ok(lines.some(l => l.startsWith(REENTRY)), lines.join(' | '));
    assert.ok(!lines.some(l => l.includes("I've been watching you")), lines.join(' | '));
    assert.ok(!lines.some(l => l.includes('What happens now is up to you')), lines.join(' | '));
    assert.equal(s.currentChoices.length, 5);
});

test('Derek: decision reached without a fight (saved VAR), a reload resumes with the neutral line, not the KO line', () => {
    const s = open({ entropy_reveal_read: true, derek_choice_reached: true });
    const lines = drain(s);
    assert.ok(lines.some(l => l.startsWith("You came back. So, what's it to be?")), lines.join(' | '));
    assert.ok(!lines.some(l => l.includes('Back on your feet')), lines.join(' | '));
    assert.equal(s.currentChoices.length, 5);
});

test('Derek: a first visit still gets the opening, and reaching the decision records it', () => {
    const s = open({ entropy_reveal_read: true });
    const lines = drain(s);
    assert.ok(!lines.some(l => l.startsWith(REENTRY)), lines.join(' | '));
    assert.ok(lines.some(l => l.includes("I've been watching you")), lines.join(' | '));
    assert.equal(s.variablesState.derek_choice_reached, false);
    s.ChoosePathString('confrontation_choice');
    drain(s);
    assert.equal(s.variablesState.derek_choice_reached, true);
});

test('Derek: confronted still ends the chat at once, and the archive gate is unchanged', () => {
    const done = open({ derek_confronted: true, derek_fight_triggered: true });
    assert.deepEqual(drain(done).filter(Boolean), []);
    const early = open({ entropy_reveal_read: false });
    assert.ok(drain(early).some(l => l.includes('IT contractor')));
});

test('Derek: the fight outcome names the dropped launch device', () => {
    const s = open({ entropy_reveal_read: true });
    s.ChoosePathString('fight_outcome');
    const lines = drain(s);
    assert.ok(lines.some(l => l.includes('launch device lies on the floor')), lines.join(' | '));
});

// ---- credits rows and the fight_outcome mapping follow the final pick (m3) ----
import { rubySync } from './helpers/ruby-preload.mjs';

const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m01_first_contact/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
function findRows(node, pred, out = []) {
    if (Array.isArray(node)) node.forEach(n => findRows(n, pred, out));
    else if (node && typeof node === 'object') { if (pred(node)) out.push(node); Object.values(node).forEach(n => findRows(n, pred, out)); }
    return out;
}
const holds = (cond, g) => !cond || new Function('globalVars', `return !!(${cond});`)(g);

function derekCredits(scenario, g) {
    return findRows(scenario, r => typeof r.text === 'string' && r.text.startsWith('DEREK LAWSON:'))
        .filter(r => holds(r.condition, g)).map(r => r.text.replace('DEREK LAWSON: ', '')).filter((t, i, a) => a.indexOf(t) === i);
}
function opensFightOutcome(scenario, g) {
    const m = findRows(scenario, r => r.eventPattern === 'npc_ko:derek_lawson' && r.targetKnot === 'fight_outcome');
    assert.equal(m.length, 1);
    return holds(m[0].condition, g);
}

test('Derek credits and fight_outcome follow the final pick', { skip }, () => {
    const sc = render();
    // Fight, then beaten: Neutralised only.
    const fight = { derek_fight_triggered: true, final_choice: 'fight', derek_confronted: true };
    assert.deepEqual(derekCredits(sc, fight), ['Neutralised, in custody']);
    assert.equal(opensFightOutcome(sc, fight), true);
    // Fight, KO'd by Derek, respawn, then arrest: Arrested only, and a KO no longer opens fight_outcome.
    const arrest = { derek_fight_triggered: true, final_choice: 'arrest', derek_confronted: true };
    assert.deepEqual(derekCredits(sc, arrest), ['Arrested, in custody']);
    assert.equal(opensFightOutcome(sc, { ...arrest, derek_confronted: false }), false);
    // Fight, then surrender: Surrendered only.
    const surrender = { derek_fight_triggered: true, final_choice: 'surrender', derek_surrendered: true, derek_confronted: true };
    assert.deepEqual(derekCredits(sc, surrender), ['Surrendered, in custody']);
    assert.equal(opensFightOutcome(sc, surrender), false);
    // Fight, then recruit / expose: their own row only.
    assert.deepEqual(derekCredits(sc, { derek_fight_triggered: true, final_choice: 'recruit', derek_confronted: true }), ['Refused to cooperate, in custody']);
    assert.deepEqual(derekCredits(sc, { derek_fight_triggered: true, final_choice: 'expose', derek_confronted: true }), ['Exposed, in custody']);
    // Unprovoked KO (A10 sets final_choice to fight without the fight flag): Knocked out only, no fight_outcome.
    const unprovoked = { derek_ko_unprovoked: true, final_choice: 'fight', derek_confronted: true };
    assert.deepEqual(derekCredits(sc, unprovoked), ['Knocked out, in custody']);
    assert.equal(opensFightOutcome(sc, unprovoked), false);
});

test('lift 2 C3: with the archive read, exactly one knock-out text, and after a fight it does not retell the outcome chat', { skip }, () => {
    const rows = findRows(render(), r => r.eventPattern === 'npc_ko:derek_lawson' && r.sendTimedMessage);
    for (const derek_fight_triggered of [true, false]) {
        const said = rows.filter(r => holds(r.condition, { entropy_reveal_read: true, derek_fight_triggered }));
        assert.equal(said.length, 1, `fight=${derek_fight_triggered}`);
        assert.equal(said[0].setGlobal.m01_derek_ko, true);
        assert.equal(said[0].sendTimedMessage.delay, 2000);
        assert.equal(said[0].sendTimedMessage.waitUntilIdle === true, derek_fight_triggered);
        assert.equal(said[0].sendTimedMessage.message, derek_fight_triggered
            ? 'Good work. Pick up that device before anyone else does.'
            : "Derek's down. He dropped the launch device: pick it up. Backup's on the way.");
    }
});

// ---- the send bar and the countdown ----
// Stops at the exit tag, as the chat does: with the send bar filling, still_sending -> start never ends.
const tagsAndLines = (s) => {
    const lines = [], tags = [];
    while (s.canContinue) {
        lines.push(s.Continue().trim()); tags.push(...(s.currentTags || []));
        if (tags.includes('exit_conversation')) break;
    }
    return { lines: lines.filter(Boolean), tags };
};

test('Derek: respawn while the send bar is filling, he turns hostile again', () => {
    const { lines, tags } = tagsAndLines(open({ m01_derek_sending: true, derek_fight_triggered: true }));
    assert.deepEqual(lines, ["We're past talking."]);
    assert.ok(tags.includes('hostile') && tags.includes('exit_conversation'), tags.join(' '));
});

test('Derek: the fight choice announces the send', () => {
    const s = open({ entropy_reveal_read: true });
    s.ChoosePathString('choice_fight');
    assert.ok(drain(s).includes("Then I'm sending it now. I only need a minute."));
});

test('Derek: during the countdown and after zero, one line then the decision', () => {
    const sent = { m01_derek_sending: true, m01_derek_code_in: true, derek_fight_triggered: true };
    for (const [vars, line] of [[sent, "It's sent. The clock's running."], [{ ...sent, launch_timed_out: true }, "It's gone out. You were too slow."]]) {
        const s = open(vars);
        const lines = drain(s).filter(Boolean);
        assert.equal(lines.length, 1, lines.join(' | '));
        assert.ok(lines[0].startsWith(line), lines[0]);
        assert.equal(s.currentChoices.length, 5);
    }
});

test('Derek: surrender, arrest and expose after zero do not claim the launch was stopped', () => {
    for (const [knot, late, early] of [
        ['choice_surrender', 'Take it. It\'s already gone out.', 'Take it. Stop the launch.'],
        ['choice_arrest', 'It went out. And you', 'Operation Shatter dies today'],
        ['expose_execute', 'your name on every one of those alerts', 'SAFETYNET stopped you']]) {
        for (const launch_timed_out of [true, false]) {
            const s = open({ launch_timed_out });
            s.ChoosePathString(knot);
            const out = drain(s).join(' ');
            assert.equal(out.includes(late), launch_timed_out, `${knot} ${out}`);
            assert.equal(out.includes(early), !launch_timed_out, `${knot} ${out}`);
        }
    }
});

// The whole expose route from the menu pick to the close, taking the first choice each time.
function playExpose(vars) {
    const s = open(vars);
    s.ChoosePathString('choice_expose');
    const lines = [], tags = [];
    for (let turn = 0; turn < 10; turn++) {
        while (s.canContinue) { lines.push(s.Continue().trim()); tags.push(...(s.currentTags || [])); }
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    assert.equal(s.currentChoices.length, 0, 'the route reaches its end');
    return { text: lines.join(' '), tags, confronted: s.variablesState.derek_confronted };
}

test('Derek: expose after zero never says he was stopped, and still hands over the device', () => {
    const late = playExpose({ launch_timed_out: true });
    assert.ok(late.text.includes("You caught me. You didn't stop it."), `goes through expose_too_late: ${late.text}`);
    for (const claim of ['SAFETYNET stopped you', 'Not today', "next time we're not stopped"]) {
        assert.ok(!late.text.includes(claim), `"${claim}" after zero: ${late.text}`);
    }
    for (const tag of ['set_global:derek_confronted:true', 'give_item:launch-device', 'exit_conversation']) {
        assert.ok(late.tags.includes(tag), `${tag} in ${late.tags.join(' ')}`);
    }
});

test('Derek: expose before zero plays the old words', () => {
    const early = playExpose({ launch_timed_out: false });
    for (const words of [
        "What if next time we're not stopped?",
        "They'll also see that SAFETYNET stopped you. That we found you before you killed anyone.",
        "they'll remember that we caught you. That your \"inevitable entropy\" wasn't so inevitable after all.",
        'A temporary setback. Entropy always wins eventually.',
        'Not today.',
    ]) {
        assert.ok(early.text.includes(words), `${words} missing from: ${early.text}`);
    }
    assert.ok(!early.text.includes("You didn't stop it."));
    assert.ok(early.tags.includes('set_global:derek_confronted:true') && early.tags.includes('give_item:launch-device'));
});

// ---- a Respawn restores the story position (9ee316edb3), so these knots must not leave it spent ----
import InkEngine from '../../public/break_escape/js/systems/ink/ink-engine.js';

// Step as person-chat does (InkEngine.continue: one visible line with its tags) and stop on the step
// carrying #exit_conversation, where the chat saves story.state.ToJson() and closes.
function runToExit(story) {
    const engine = new InkEngine('derek');
    engine.story = story;
    const steps = [];
    const log = console.log;
    console.log = () => {}; // InkEngine logs every step
    try {
        while (story.canContinue) {
            const step = engine.continue();
            steps.push(step);
            if (step.tags.includes('exit_conversation')) return { steps, last: step, saved: story.state.ToJson() };
        }
    } finally { console.log = log; }
    assert.fail(`no exit tag: ${steps.map(s => s.text.trim()).join(' | ')}`);
}

function talkAgain(saved, vars) {
    const s = new Story(src);
    s.state.LoadJson(saved);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    return { story: s, ...tagsAndLines(s) };
}

function afterStillSending() {
    return runToExit(open({ m01_derek_sending: true, derek_fight_triggered: true }));
}
function afterChoiceFight() {
    const s = open({ entropy_reveal_read: true, derek_choice_reached: true });
    drain(s);
    s.ChooseChoiceIndex(s.currentChoices.findIndex(c => c.text.includes('taking you down')));
    return runToExit(s);
}

const SENDING = { derek_fight_triggered: true, m01_derek_sending: true };
const CODE_IN = { ...SENDING, m01_derek_code_in: true };
const ZERO = { ...CODE_IN, launch_timed_out: true };
const CLOSING = ['hostile', 'set_global:derek_fight_triggered:true', 'exit_conversation'];

for (const [name, run] of [['still_sending', afterStillSending], ['choice_fight', afterChoiceFight]]) {
    test(`Derek: talk again after ${name}, bar still filling`, () => {
        const next = talkAgain(run().saved, SENDING);
        assert.deepEqual(next.lines, ["We're past talking."]);
        assert.ok(next.tags.includes('hostile') && next.tags.includes('exit_conversation'), next.tags.join(' '));
        assert.ok(!next.tags.includes('set_global:derek_fight_triggered:true'), next.tags.join(' '));
    });

    for (const [when, vars, line] of [
        ['code in', CODE_IN, "It's sent. The clock's running."],
        ['timed out', ZERO, "It's gone out. You were too slow."],
    ]) {
        test(`Derek: talk again after ${name}, ${when}: one line then the decision`, () => {
            const next = talkAgain(run().saved, vars);
            assert.equal(next.lines.length, 1, next.lines.join(' | '));
            assert.ok(next.lines[0].startsWith(line), next.lines[0]);
            assert.equal(next.story.currentChoices.length, 5);
            for (const tag of CLOSING) assert.ok(!next.tags.includes(tag), next.tags.join(' '));
        });
    }

    test(`Derek: talk again after ${name}, confronted: ends with no line`, () => {
        const next = talkAgain(run().saved, { ...ZERO, derek_confronted: true });
        assert.deepEqual(next.lines, []);
        assert.deepEqual(next.tags, []);
        assert.equal(next.story.currentChoices.length, 0);
    });
}

test('Derek: talk again after choice_fight, no send started: back to the decision', () => {
    const next = talkAgain(afterChoiceFight().saved, { derek_fight_triggered: true });
    assert.equal(next.lines.length, 1, next.lines.join(' | '));
    assert.ok(next.lines[0].startsWith(REENTRY), next.lines[0]);
    assert.equal(next.story.currentChoices.length, 5);
    for (const tag of CLOSING) assert.ok(!next.tags.includes(tag), next.tags.join(' '));
});

test('Derek: the closing lines carry their tags, and hostile in choice_fight stays on the earlier line', () => {
    const still = afterStillSending().last;
    assert.equal(still.text.trim(), "We're past talking.");
    for (const tag of ['hostile', 'exit_conversation']) assert.ok(still.tags.includes(tag), still.tags.join(' '));

    const { steps, last } = afterChoiceFight();
    const comeOn = steps.at(-2);
    assert.equal(comeOn.text.trim(), 'Come on then!');
    assert.ok(comeOn.tags.includes('set_global:derek_fight_triggered:true'), comeOn.tags.join(' '));
    // person-chat does not show the text of a follow-on exit step, so it must not be "Come on then!"
    assert.ok(!comeOn.tags.includes('exit_conversation'), comeOn.tags.join(' '));
    assert.ok(last.tags.includes('exit_conversation') && !last.tags.includes('hostile'), last.tags.join(' '));
    const hostile = steps.filter(s => s.tags.includes('hostile'));
    assert.equal(hostile.length, 1);
    assert.ok(hostile[0].text.startsWith('If you want a fight'), hostile[0].text);
});

// Closing with X at the menu and talking again: person-chat re-enters the knot that owns the choices,
// so confrontation_choice runs from its top. The opening speech must not play again.
for (const [when, vars, line] of [
    ['nothing sent yet', {}, "You came back. So, what's it to be?"],
    ['still typing', SENDING, "We're past talking."],
    ['code in', CODE_IN, "It's sent. The clock's running."],
    ['timed out', ZERO, "It's gone out. You were too slow."],
]) {
    test(`Derek: closed at the menu, talked to again, ${when}: one fitting line, no opening speech`, () => {
        const s = open({ entropy_reveal_read: true });
        s.ChoosePathString('confrontation_choice');
        assert.ok(drain(s).some(l => l.startsWith('So. Here we are.')));
        for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
        s.ChoosePathString('confrontation_choice');
        const { lines } = tagsAndLines(s);
        assert.equal(lines.length, 1, lines.join(' | '));
        assert.ok(lines[0].startsWith(line), lines[0]);
    });
}
