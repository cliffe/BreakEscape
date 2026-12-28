// Live fault I (LIVEFIX8_BRIEF.md): "from The camera stills". A place is authored with its own capital ("The camera
// stills"); inside a sentence the article goes lower-case, at the start of one it stays.
// Run with: node test/js/mid-sentence-place.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fillString, grantNotice } from '../../public/break_escape/js/systems/deduction-strings.js';

test('the article is lower-case inside a sentence', () => {
    assert.equal(fillString('From this, from <place>.', { place: 'The camera stills' }), 'From this, from the camera stills.');
    assert.equal(grantNotice({ grantOne: 'Noted: 1 clue from <place>' }, 1, 'The door log'), 'Noted: 1 clue from the door log');
});

test('it keeps its capital at the start of a line or sentence, and other words are left alone', () => {
    assert.equal(fillString('<place> would have shown it.', { place: 'The door log' }), 'The door log would have shown it.');
    assert.equal(fillString('Sealed. <place> is shut.', { place: 'The door log' }), 'Sealed. The door log is shut.');
    assert.equal(fillString('from <place>', { place: 'Theatre Royal' }), 'from Theatre Royal');
    assert.equal(fillString('<name> asked', { name: 'The Fox' }), '<name> asked'.replace('<name>', 'The Fox'));
    assert.equal(fillString('from <name>', { name: 'The Fox' }), 'from The Fox');
});
