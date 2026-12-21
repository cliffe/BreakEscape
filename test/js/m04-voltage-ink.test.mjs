// m04 story slice S8: Voltage ink rewording, the alert opener, the layout choice, the once-only captured choice.
// Run with: node --test test/js/m04-voltage-ink.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ink = join(root, 'scenarios/m04_critical_failure/ink');
const require = createRequire(import.meta.url);
const { Story } = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiledText = readFileSync(join(ink, 'm04_npc_voltage.json'), 'utf8');
const src = readFileSync(join(ink, 'm04_npc_voltage.ink'), 'utf8');

const open = (vars, knot = 'start') => {
    const s = new Story(compiledText);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    while (s.canContinue) { lines.push(s.Continue().trim()); if (lines.length > 20) break; }
    return { lines, choices: s.currentChoices.map(c => c.text), story: s };
};
const pick = (s, text) => {
    const i = s.currentChoices.findIndex(c => c.text.includes(text));
    assert.ok(i >= 0, `no choice "${text}"`);
    s.ChooseChoiceIndex(i);
    const lines = [];
    while (s.canContinue) { lines.push(s.Continue().trim()); if (lines.length > 20) break; }
    return lines;
};

test('old wording is gone', () => {
    for (const t of ['fifty', 'make that legible', "The number won't", 'burning this hall down', "That's the right call",
        'shed a megawatt', 'built wrong. Somebody', "You'll never find him", 'between me and the dock', 'give me a reason not to'])
        assert.ok(!compiledText.includes(t) && !src.replace(/\/\/.*$/gm, '').includes(t), `still has "${t}"`);
});

test('the Nothing-to-tell-me choice is once-only', () => {
    assert.match(src, /^\* \[Nothing you want to tell me\?\]/m);
    const { story, choices } = open({ voltage_captured: true });
    assert.ok(choices.some(c => c.includes('Nothing you want')));
    pick(story, 'Nothing you want');
    assert.ok(!story.currentChoices.some(c => c.text.includes('Nothing you want')));
    assert.ok(story.currentChoices.length >= 1, 'a resting choice must remain');
});

test('the layout choice needs marked_layout_read, and answers once', () => {
    const base = { attack_mechanism_known: true, anomaly_detected: true };
    assert.ok(!open(base, 'confrontation_choice').choices.some(c => c.includes('layout')));
    const { story, choices } = open({ ...base, marked_layout_read: true }, 'confrontation_choice');
    assert.ok(choices.some(c => c.includes('Your own layout counts everyone in Hall 2.')));
    assert.ok(choices.some(c => c.includes("I'm taking you down")), 'the fight option stays');
    const lines = pick(story, 'Your own layout');
    assert.ok(lines.some(l => l.includes("It counts everyone. That's what a layout is for.")));
    assert.ok(!lines.some(l => l.includes('The button, or me')), 'no repeat of the stance lines');
    assert.ok(!story.currentChoices.some(c => c.text.includes('layout')));
    assert.ok(story.currentChoices.some(c => c.text.includes("I'm taking you down")));
});

test('the alert opener plays only with cell_alert_1', () => {
    const a = open({ cell_alert_1: true }, 'voltage_confrontation_start').lines.join('\n');
    assert.ok(a.includes('I heard you were coming. Hands off the bench.'));
    assert.ok(!a.includes("I'd budgeted for more"));
    const b = open({}, 'voltage_confrontation_start').lines.join('\n');
    assert.ok(!b.includes('I heard you were coming'));
    assert.ok(b.includes("I'd budgeted for more"));
});

test('reworded lines are present', () => {
    for (const t of ["I'll take the safehouse.", 'kills forty people when it stumbles', "Static's two steps away.",
        'He paid for tonight.', 'the laptop still runs to eight', "Grid control won't drop the load on your say-so",
        "You're not burning this site down."])
        assert.ok(compiledText.includes(t), `missing "${t}"`);
});

test('the Static line plays when Static is up and the button is not on offer', () => {
    const { lines } = open({}, 'confrontation_choice');
    assert.ok(lines.join('\n').includes("Static's two steps away."));
});
