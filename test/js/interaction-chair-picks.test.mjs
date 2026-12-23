import test from 'node:test';
import assert from 'node:assert/strict';
import { withoutChairsIfOthers, takeablesBeforeChairs } from '../../public/break_escape/js/systems/interaction-reach.js';

const chair = { label: 'chair', isChair: true };
const mail = { label: 'Mail Workstation', isChair: false };
const phone = { label: 'Phone' };

test('chair plus one object leaves just the object, so the tap opens it directly', () => {
    const out = withoutChairsIfOthers([mail, chair]);
    assert.deepEqual(out, [mail]);
    assert.equal(out.length, 1);
});

test('chair plus two objects gives a menu of the two', () => {
    assert.deepEqual(withoutChairsIfOthers([chair, mail, phone]), [mail, phone]);
});

test('chairs only are unchanged', () => {
    const two = [chair, { label: 'chair 2', isChair: true }];
    assert.deepEqual(withoutChairsIfOthers(two), two);
    assert.deepEqual(withoutChairsIfOthers([chair]), [chair]);
});

test('chairs only, the tap on the own pixels of one of them: that chair, no menu', () => {
    const [near, tapped] = [{ ...chair, onObjectPixels: false }, { label: 'chair 2', isChair: true, onObjectPixels: true }];
    assert.deepEqual(withoutChairsIfOthers([near, tapped]), [tapped]);
    assert.deepEqual(withoutChairsIfOthers([near, { ...tapped, onObjectPixels: false }]).length, 2, 'between them: still asks');
    assert.deepEqual(withoutChairsIfOthers([{ ...near, onObjectPixels: true }, tapped]).length, 2, 'where they overlap: still asks');
    assert.deepEqual(withoutChairsIfOthers([near, tapped, mail]), [mail], 'anything else still beats both');
});

test('a high note only near the tap gives way to the chair tapped on its own pixels; under the tap it does not (BL1)', () => {
    const chair = { label: 'Sit: Chair', isChair: true, onObjectPixels: true, underTap: true };
    const note = { label: 'Pinned note', tooHigh: true, underTap: false };
    assert.deepEqual(withoutChairsIfOthers([note, chair]), [chair]);
    assert.deepEqual(withoutChairsIfOthers([{ ...note, underTap: true }, chair]).map(c => c.label), ['Pinned note']);
    assert.deepEqual(withoutChairsIfOthers([{ ...note, tooHigh: false }, chair]).map(c => c.label), ['Pinned note'], 'usable from here: as before');
    assert.deepEqual(withoutChairsIfOthers([note, { ...chair, onObjectPixels: false }]).map(c => c.label), ['Pinned note'], 'chair only near the tap');
    assert.deepEqual(withoutChairsIfOthers([note, mail, chair]), [note, mail], 'a usable thing near the tap: as before');
    const over = { ...chair, depth: 5 }, covered = { ...note, underTap: true, depth: 4 };
    assert.deepEqual(withoutChairsIfOthers([covered, over]), [over], 'the chair is drawn over the note where he taps');
    assert.deepEqual(withoutChairsIfOthers([{ ...covered, depth: 6 }, over]).map(c => c.label), ['Pinned note'], 'the note is drawn over the chair');
    assert.deepEqual(withoutChairsIfOthers([covered, { ...over, onObjectPixels: false }]).map(c => c.label), ['Pinned note'], 'a clear pixel of the chair shows the note');
    assert.deepEqual(withoutChairsIfOthers([{ ...covered, tooHigh: false }, over]).map(c => c.label), ['Pinned note'], 'standing on a chair: as before');
    const second = { ...chair, label: 'Sit: Stool' };
    assert.deepEqual(withoutChairsIfOthers([note, chair, second]), [chair, second], 'two chairs overlap: it asks between them');
});

test('empty and chair-free lists are unchanged', () => {
    assert.deepEqual(withoutChairsIfOthers([]), []);
    assert.deepEqual(withoutChairsIfOthers([mail, phone]), [mail, phone]);
});

// USB habit review R3 m1: a far tap acts on the first sprite under it, in depth order
const seat = { id: 'kim_chair', interactable: true, seat: true, scenarioData: { takeable: false } };
const stick = { id: 'kim_usb', interactable: true, scenarioData: { takeable: true } };
const desk = { id: 'desk', interactable: true, scenarioData: { takeable: false } };
const isSeat = (s) => !!s.seat;

test('far tap: a takeable item drawn under a chair comes before the chair', () => {
    assert.deepEqual(takeablesBeforeChairs([seat, stick], isSeat).map(s => s.id), ['kim_usb', 'kim_chair']);
});

test('far tap: an item already above the chair keeps its place', () => {
    assert.deepEqual(takeablesBeforeChairs([stick, seat], isSeat).map(s => s.id), ['kim_usb', 'kim_chair']);
});

test('far tap: only takeable items move; furniture under the chair stays behind it', () => {
    const out = takeablesBeforeChairs([desk, seat, { ...desk, id: 'desk2' }, stick], isSeat);
    assert.deepEqual(out.map(s => s.id), ['desk', 'kim_usb', 'kim_chair', 'desk2']);
});

test('far tap: no chair, or no takeable item, leaves the order alone', () => {
    const noChair = [desk, stick];
    assert.equal(takeablesBeforeChairs(noChair, isSeat), noChair);
    const noItem = [seat, desk];
    assert.equal(takeablesBeforeChairs(noItem, isSeat), noItem);
    assert.deepEqual(takeablesBeforeChairs(null, isSeat), []);
});

test('far tap: a non-interactable takeable sprite does not jump the chair', () => {
    const hidden = { id: 'ghost', interactable: false, scenarioData: { takeable: true } };
    const list = [seat, hidden];
    assert.equal(takeablesBeforeChairs(list, isSeat), list);
});
