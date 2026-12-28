// Run with: node test/js/topic-clues-threat-line.test.mjs
// Topic cases: an unreached threat mark is never shown by name (it read as "where we are now"). The mission's
// own doom.strings.markAhead line says what it does; with none, only the number shows.
import test from 'node:test';
import assert from 'node:assert/strict';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameScenario: { social: { deduction: { topicClues: {} } } } };
const UI = await import('../../public/break_escape/js/ui/doom-bar-ui.js');
const { doomStrings } = await import('../../public/break_escape/js/systems/doom-strings.js');

const AHEAD = 'At 100% the final call opens early.';
const cfg = (strings) => ({ label: 'The Tide', max: 100, strings, thresholds: [{ id: 'lost', at: 100, label: 'High water' }] });
const S = { cardNext: doomStrings({}).cardNext };

test('unreached: the mission\'s line, or nothing; reached: the mark\'s name', () => {
    const c = cfg({ markAhead: { lost: AHEAD } });
    assert.equal(UI.markerModel(c, 58, [])[0].label, AHEAD);
    assert.equal(UI.markerModel(c, 100, ['lost'])[0].label, 'High water');
    assert.equal(UI.markerModel(cfg(), 58, [])[0].label, '');
    assert.equal(UI.meterText(c, 58, S, []), `The Tide: 58%. ${AHEAD}`);
    assert.equal(UI.meterText(cfg(), 58, S, []), 'The Tide: 58%');
    assert.equal(UI.meterText(c, 100, S, ['lost']), 'The Tide: 100%');
});

test('the card row and tooltip: no "(100%)" after the line; the number alone without one', () => {
    const c = cfg({ markAhead: { lost: AHEAD } });
    assert.equal(UI.markWords(c, UI.markerModel(c, 58, [])[0]), AHEAD);
    assert.equal(UI.markWords(cfg(), UI.markerModel(cfg(), 58, [])[0]), '100%');
    assert.equal(UI.markWords(c, UI.markerModel(c, 100, ['lost'])[0]), 'High water (100%)');
});

test('other cases are unchanged', () => {
    window.gameScenario = { social: { deduction: {} } };
    const c = cfg({ markAhead: { lost: AHEAD } });
    assert.equal(UI.markerModel(c, 58, [])[0].label, 'High water');
    assert.equal(UI.markWords(c, UI.markerModel(c, 58, [])[0]), 'High water (100%)');
    assert.equal(UI.meterText(c, 58, S, []), 'The Tide: 58%. Next: High water at 100%.');
});
