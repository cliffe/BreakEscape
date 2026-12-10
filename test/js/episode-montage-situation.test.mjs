// The montage card shows what happened, not the question the learner already answered.
// Run with: node test/js/episode-montage-situation.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { montageSituation } from '../../public/break_escape/js/minigames/episode-runner/episode-model.js';

test('drops the closing question sentence', () => {
    assert.equal(montageSituation('On the 07:42, you open the client list to check it before the meeting. Where do you work on it?'),
        'On the 07:42, you open the client list to check it before the meeting.');
});
test('keeps a situation with no question, or only a question', () => {
    assert.equal(montageSituation('You got up from your laptop in the café.'), 'You got up from your laptop in the café.');
    assert.equal(montageSituation('What do you do?'), 'What do you do?');
    assert.equal(montageSituation(undefined), '');
});
test('keeps a question that is not last', () => {
    assert.equal(montageSituation('Is that you? It looks odd. Do you click?'), 'Is that you? It looks odd.');
});

// CA20 R1 M2: text the split cannot match must never be dropped; the situation then stays as authored.
test('a full stop inside a number, a domain or a quoted question leaves the situation unchanged', () => {
    for (const s of [
        'It is 3.5 GB. Where do you save it?',
        'Visit www.example.com now. Do you click?',
        'He asks "Can I borrow it?" You hesitate. What now?',
    ]) assert.equal(montageSituation(s), s);
});
test('a title with a full stop still works', () => {
    assert.equal(montageSituation('Dr. Patel calls. Do you answer?'), 'Dr. Patel calls.');
});
