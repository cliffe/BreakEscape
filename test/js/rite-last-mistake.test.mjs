// The rite screen's last-mistake warning: one sentence when the player's own count stands one below the mission's
// limit (the server's `lastMistake`), pinned above GO BELOW. Real source against jsdom.
// Run with: node test/js/rite-last-mistake.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.window = dom.window;
const { riteView, openRiteScreen } = await import('../../public/break_escape/js/ui/rite-screen.js');
const { deductionStrings, everyoneJudged, OVERRIDABLE_KEYS } = await import('../../public/break_escape/js/systems/deduction-strings.js');

const line = (lastMistake, ends) => riteView({ trigger: 'seal', data: { level: 10, max: 100, causes: [], lastMistake }, ends }).lastMistakeLine ?? '';

test('the sentence, singular and plural, and the default ending', () => {
    assert.equal(line({ wrong: 3, helped: 0 }), 'You have made 3 wrong accusations. One more mistake, here or below, ends the mission.');
    assert.equal(line({ wrong: 1, helped: 0 }), 'You have made 1 wrong accusation. One more mistake, here or below, ends the mission.');
    assert.equal(line({ wrong: 2, helped: 1 }), 'You have made 3 mistakes. One more mistake, here or below, ends the mission.');
    assert.equal(line({ wrong: 0, helped: 1 }), 'You have made 1 mistake. One more mistake, here or below, ends the mission.');
    assert.equal(line({ wrong: 0, helped: 0 }), 'One mistake, here or below, ends the mission.');
});

test('a mission replaces the ending through the deduction strings', () => {
    assert.ok(OVERRIDABLE_KEYS.includes('lastMistakeEnds'));
    assert.equal(deductionStrings().lastMistakeEnds, 'ends the mission');
    const ends = deductionStrings({ lastMistakeEnds: 'ends the evening' }).lastMistakeEnds;
    assert.equal(line({ wrong: 3 }, ends), 'You have made 3 wrong accusations. One more mistake, here or below, ends the evening.');
});

test('no lastMistake from the server, or a night already lost, shows nothing', () => {
    assert.equal(line(undefined), '');
    assert.equal(line(null), '');
    assert.equal(riteView({ trigger: 'seal', data: { level: 10, max: 100, fed: true, lastMistake: { wrong: 3 } } }).lastMistakeLine, undefined);
});

test('it is pinned with GO BELOW, whoever the player has or has not unmasked', () => {
    for (const extra of [{ atRite: [] }, { atRite: ['A', 'B'], everyone: true }]) {
        const view = riteView({ trigger: 'tide', data: { level: 100, max: 100, lastMistake: { wrong: 3 } }, ...extra });
        const handle = openRiteScreen({ doc: document, view, armMs: 0 });
        const el = document.querySelector('.rite-last-mistake');
        assert.equal(el.textContent, view.lastMistakeLine);
        assert.ok(el.parentElement.classList.contains('rite-buttons'));
        assert.equal(el.nextElementSibling.className, 'rite-note');
        handle.close();
    }
    const handle = openRiteScreen({ doc: document, view: riteView({ trigger: 'seal', data: {} }), armMs: 0 });
    assert.equal(document.querySelector('.rite-last-mistake'), null);
    handle.close();
});

test('the runtime hands the mission\'s ending to the screen', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/deduction-runtime.js', import.meta.url), 'utf8');
    assert.match(src, /ends: deductionStrings\(deduction\.strings\)\.lastMistakeEnds/);
});

test('with no way back the sentence leaves out "here or below"', () => {
    const at = (trigger, lastMistake) => riteView({ trigger, data: { lastMistake } }).lastMistakeLine;
    for (const trigger of ['tide', 'all_revealed']) {
        assert.equal(at(trigger, { wrong: 3 }), 'You have made 3 wrong accusations. One more mistake ends the mission.');
        assert.equal(at(trigger, { wrong: 0 }), 'One mistake ends the mission.');
    }
    for (const trigger of ['seal', 'last_bell', 'wrong_ko']) {
        assert.equal(at(trigger, { wrong: 3 }), 'You have made 3 wrong accusations. One more mistake, here or below, ends the mission.');
    }
});

test('a tide arriving while the screen is up takes "here or below" with the X', () => {
    const view = riteView({ trigger: 'seal', data: { lastMistake: { wrong: 3 } } });
    const handle = openRiteScreen({ doc: document, view, armMs: 0 });
    handle.dropX();
    assert.equal(document.querySelector('.rite-last-mistake').textContent, 'You have made 3 wrong accusations. One more mistake ends the mission.');
    handle.close();
});

test('with everyone judged there is no mistake left to warn about', () => {
    const ded = { suspects: ['a', 'b', 'c'], quests: { a: {}, b: {}, c: {} } };
    const settled = { pq_a_beaten: true, pq_b_wronged: true, pq_c_handed: true, pq_c_revealed: true };
    assert.equal(everyoneJudged(ded, settled), true);
    // somebody given their item who has shown nothing can still be accused, and one never touched can too
    assert.equal(everyoneJudged(ded, { ...settled, pq_c_revealed: false }), false);
    assert.equal(everyoneJudged(ded, { ...settled, pq_c_handed: false }), false);
    assert.equal(everyoneJudged(ded, { ...settled, pq_a_beaten: false }), false);
    assert.equal(everyoneJudged({ quests: {} }, {}), false);
    assert.equal(everyoneJudged(null, {}), false);

    const data = { level: 10, max: 100, lastMistake: { wrong: 2, helped: 0 } };
    const shown = (allJudged) => {
        const handle = openRiteScreen({ doc: document, view: riteView({ trigger: 'last_bell', data, allJudged }), armMs: 0 });
        const text = document.querySelector('.rite-last-mistake')?.textContent ?? '';
        handle.dropX();
        const after = document.querySelector('.rite-last-mistake')?.textContent ?? '';
        handle.close();
        return [text, after];
    };
    assert.deepEqual(shown(true), ['', '']);
    assert.ok(shown(false).every((t) => t.includes('One more mistake')));
});

test('the runtime tells the screen whether everyone is judged, from results it reads for every suspect', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/deduction-runtime.js', import.meta.url), 'utf8');
    assert.match(src, /allJudged: everyoneJudged\(deduction, g\)/);
    assert.match(src, /\['beaten', 'wronged', 'handed', 'revealed'\]/);
});
