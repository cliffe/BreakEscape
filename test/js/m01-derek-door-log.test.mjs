// PX lift 2 C4: the player can throw the door log wipe at Derek. Run: node <this file>
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const src = readFileSync(join(root, 'scenarios/m01_first_contact/ink/m01_derek_confrontation.json'), 'utf8').replace(/^\uFEFF/, '');

const PAPER = 'You wiped the door log. Kevin kept a paper copy.';
const BLUFF = 'You wiped the server room door log.';

function open(vars) {
    const s = new Story(src);
    for (const [k, v] of Object.entries({ entropy_reveal_read: true, ...vars })) s.variablesState[k] = v;
    s.ChoosePathString('start');
    return s;
}
function drain(s) {
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    return lines.filter(Boolean);
}
const texts = s => s.currentChoices.map(c => c.text);
function pick(s, text) {
    const i = texts(s).indexOf(text);
    assert.ok(i >= 0, `no choice "${text}" in ${texts(s).join(' | ')}`);
    s.ChooseChoiceIndex(i);
    return drain(s);
}

test('wiped, paper read: the paper opener reaches the decision as evidence_based', () => {
    const s = open({ m01_door_log_wiped: true, doc_it_incident_log: true });
    drain(s);
    assert.ok(!texts(s).includes(BLUFF));
    const lines = pick(s, PAPER);
    assert.equal(lines[0], 'Kevin. Of course he kept paper.');
    assert.ok(lines.some(l => l.includes('What happens now is up to you')), lines.join(' | '));
    assert.equal(s.variablesState.confrontation_approach, 'evidence_based');
    assert.equal(s.variablesState.derek_knows_safetynet, true);
    assert.equal(s.currentChoices.length, 5);
});

test('wiped, paper not read: the bluff fails once, without replaying the opening', () => {
    const s = open({ m01_door_log_wiped: true });
    drain(s);
    assert.ok(!texts(s).includes(PAPER));
    const before = texts(s);
    assert.ok(before.includes(BLUFF));
    const lines = pick(s, BLUFF);
    assert.deepEqual(lines, ["Did I? Then there's nothing to say I was ever in there."]);
    assert.deepEqual(texts(s), before.filter(t => t !== BLUFF));
    assert.equal(s.variablesState.confrontation_approach, '');
    assert.ok(pick(s, "I've seen the casualty projections.").some(l => l.includes('casualty projections')));
});

test('not wiped: neither wipe opener is offered', () => {
    for (const doc_it_incident_log of [false, true]) {
        const s = open({ doc_it_incident_log });
        drain(s);
        assert.ok(!texts(s).some(t => t.startsWith('You wiped')), texts(s).join(' | '));
        assert.equal(s.currentChoices.length, 3);
    }
});

test('a restart at start after the failed bluff still offers the openers', () => {
    const s = open({ m01_door_log_wiped: true });
    drain(s);
    pick(s, BLUFF);
    s.ResetState();
    for (const [k, v] of Object.entries({ entropy_reveal_read: true, m01_door_log_wiped: true })) s.variablesState[k] = v;
    s.ChoosePathString('start');
    drain(s);
    assert.ok(texts(s).includes("SAFETYNET knows everything."), texts(s).join(' | '));
});
