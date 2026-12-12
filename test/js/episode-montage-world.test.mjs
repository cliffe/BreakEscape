// ca16 E2: strings.flipMontageWorld, montage beats drawn from the world after the card beats.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montageProps } from '../../public/break_escape/js/minigames/episode-runner/episode-model.js';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';

const opt = (id, safe, to, line) => ({ id, safe, condition: `globalVars.stick_to === '${to}'`, line });
function episode() {
    return {
        flip: { mode: 'montage' },
        mistake: { flipBeat: 'card', beats: [{ id: 'card', situation: 'A card', options: [
            { id: 'bad', label: 'Bad', safe: false }, { id: 'good', label: 'Good', safe: true }] }] },
        strings: {
            flipMontageByChoice: { card: { bad: 'Card bad.', good: 'Card good.' } },
            flipMontageWorld: [
                { id: 'room_stick', situation: "Ross's stick", condition: 'globalVars.seen === true', options: [
                    opt('box', false, 'box', 'Went home in the box.'),
                    opt('held', false, 'held', 'Still in his bag.'),
                    opt('folder', true, 'folder', 'In the folder.'),
                    opt('left', false, '', 'Left lying about.')
                ] }
            ]
        }
    };
}
const run = (globals, ep = episode()) => montageProps(ep, { card: 'good' }, { globals, evaluate: evaluateActionCondition });

test('without globals or an evaluator there are no world beats', () => {
    assert.deepEqual(montageProps(episode(), { card: 'good' }).beats.map((b) => b.id), ['card']);
    assert.deepEqual(montageProps(episode(), null, { globals: { seen: true, stick_to: 'box' } }).beats.map((b) => b.id), ['card']);
});

test('world beats come after the card beats, in order, rendered like a card beat', () => {
    const p = run({ seen: true, stick_to: 'folder' });
    assert.deepEqual(p.beats.map((b) => b.id), ['card', 'room_stick']);
    const w = p.beats[1];
    assert.equal(w.line, 'In the folder.');
    assert.equal(w.safe, true);
    assert.equal(w.optionId, 'folder');
    assert.equal(w.taken, false);
    assert.equal(w.situation, "Ross's stick");
    assert.equal(p.lines.room_stick, 'In the folder.');
    assert.equal(p.beats[0].line, 'Card good.');
});

test('an entry whose own condition is false is skipped before its options are read', () => {
    const p = run({ seen: false, stick_to: 'folder' });
    assert.deepEqual(p.beats.map((b) => b.id), ['card']);
    assert.equal('room_stick' in p.lines, false);
});

test('"" and "held" are options of their own; the first match wins', () => {
    assert.equal(run({ seen: true, stick_to: '' }).beats[1].line, 'Left lying about.');
    assert.equal(run({ seen: true, stick_to: 'held' }).beats[1].line, 'Still in his bag.');
    assert.equal(run({ seen: true, stick_to: 'box' }).beats[1].safe, false);
    const ep = episode();
    ep.strings.flipMontageWorld[0].options.unshift(opt('first', false, 'box', 'First wins.'));
    assert.equal(run({ seen: true, stick_to: 'box' }, ep).beats[1].line, 'First wins.');
});

test('no option holding skips the entry', () => {
    assert.deepEqual(run({ seen: true, stick_to: 'waste' }).beats.map((b) => b.id), ['card']);
});

test('a malformed condition fails closed, on the entry and on an option', () => {
    const ep = episode();
    ep.strings.flipMontageWorld[0].condition = 'globalVars.seen == true';
    assert.deepEqual(run({ seen: true, stick_to: 'box' }, ep).beats.map((b) => b.id), ['card']);
    const ep2 = episode();
    ep2.strings.flipMontageWorld[0].options = [{ id: 'x', safe: true, condition: '(globalVars.seen)', line: 'no' }];
    assert.deepEqual(run({ seen: true }, ep2).beats.map((b) => b.id), ['card']);
    const ep3 = episode();
    ep3.strings.flipMontageWorld[0].options = [{ id: 'x', safe: true, line: 'no condition' }];
    assert.deepEqual(run({ seen: true }, ep3).beats.map((b) => b.id), ['card']);
});

test('an entry id that clashes with a card beat id is dropped', () => {
    const ep = episode();
    ep.strings.flipMontageWorld[0].id = 'card';
    const p = run({ seen: true, stick_to: 'box' }, ep);
    assert.deepEqual(p.beats.map((b) => b.id), ['card']);
    assert.equal(p.lines.card, 'Card good.');
});

test('the world beats do not change the episode or the globals', () => {
    const ep = episode(); const g = { seen: true, stick_to: 'box' };
    const before = JSON.stringify([ep, g]);
    run(g, ep);
    assert.equal(JSON.stringify([ep, g]), before);
});
