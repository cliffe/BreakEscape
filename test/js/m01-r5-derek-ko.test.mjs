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

test('Derek: decision reached earlier (saved VAR), a reload resumes at the decision', () => {
    const s = open({ entropy_reveal_read: true, derek_choice_reached: true });
    const lines = drain(s);
    assert.ok(lines.some(l => l.startsWith(REENTRY)), lines.join(' | '));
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
