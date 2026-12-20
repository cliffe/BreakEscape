/**
 * Container note paging: the pure helpers (EH1 slice 1).
 * Run: node --max-old-space-size=2048 test/js/container-note-pager.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { note, containerMod, notesMod } from './helpers/note-paging-harness.mjs';

const { isPageableNote, pagerKey, startPagerSession, pagerAllowed, pagerHandoff } = containerMod;
const { containerPagerText, pagerTarget } = notesMod;

const owner = (name = 'Suitcase') => ({ mode: 'container', containerItem: { scenarioData: { name } } });

test('isPageableNote: notes yes; unreadable, empty, locked, game display, files, keys, phones no', () => {
    assert.equal(isPageableNote(note('a', 'A')), true);
    assert.equal(isPageableNote({ ...note('a', 'A'), type: 'notes2' }), true);
    assert.equal(isPageableNote({ ...note('a', 'A'), type: 'notes3' }), true);
    assert.equal(isPageableNote({ ...note('a', 'A'), readable: false }), false);
    assert.equal(isPageableNote({ ...note('a', 'A'), text: '' }), false);
    assert.equal(isPageableNote({ ...note('a', 'A'), text: undefined }), false);
    assert.equal(isPageableNote({ ...note('a', 'A'), locked: true }), false);
    assert.equal(isPageableNote({ ...note('a', 'A'), readDisplay: 'gameDisplay' }), false);
    assert.equal(isPageableNote({ type: 'text_file', readable: true, text: 'x', name: 'f' }), false);
    assert.equal(isPageableNote({ type: 'key', name: 'k' }), false);
    assert.equal(isPageableNote({ type: 'phone', readable: true, text: 'x', name: 'p' }), false);
    assert.equal(isPageableNote({ ...note('a', 'A'), addToNotes: false }), true, 'kept');
    assert.equal(isPageableNote({ ...note('a', 'A'), storeIn: 'folder' }), true, 'filed');
    assert.equal(isPageableNote(null), false);
});

const { isPageableFile, isPageableItem } = containerMod;
const file = (id, name, extra = {}) => ({ type: 'text_file', id, name, takeable: true, text: `Text of ${name}`, ...extra });

test('isPageableFile: takeable, non-takeable and text-variant files yes; empty, locked, withheld, display, minigame no', () => {
    assert.equal(isPageableFile(file('f', 'F')), true);
    assert.equal(isPageableFile(file('f', 'F', { takeable: false })), true);
    assert.equal(isPageableFile({ ...file('f', 'F'), text: undefined, textVariants: undefined }), false);
    assert.equal(isPageableFile(file('f', 'F', { text: '' })), false);
    assert.equal(isPageableFile(file('f', 'F', { locked: true })), false);
    assert.equal(isPageableFile(file('f', 'F', { textWithheld: true })), false);
    assert.equal(isPageableFile(file('f', 'F', { readDisplay: 'gameDisplay' })), false);
    assert.equal(isPageableFile(file('f', 'F', { minigameId: 'm' })), false);
    assert.equal(isPageableFile(note('a', 'A')), false, 'a note is not a file');
    assert.equal(isPageableFile({ type: 'phone', text: 'x', name: 'p' }), false);
    assert.equal(isPageableFile(null), false);
});

test('isPageableItem and mixed sessions: kind and takeable per entry; a note plus a phone makes no session', () => {
    assert.equal(isPageableItem(note('a', 'A')), true);
    assert.equal(isPageableItem(file('f', 'F')), true);
    assert.equal(isPageableItem({ type: 'key', name: 'k' }), false);
    const n = note('a', 'A'), f = file('f', 'F'), g = file('g', 'G', { takeable: false });
    const s = startPagerSession([n, f, g], f, owner('Tray'));
    assert.deepEqual(s.entries.map(e => [e.key, e.kind, e.takeable]), [['a', 'note', undefined], ['f', 'file', true], ['g', 'file', false]]);
    const phone = { type: 'phone', id: 'p', name: 'P', text: 'x', readable: true };
    assert.equal(startPagerSession([n, phone], n, owner()), null, 'one pageable only');
});

test('pagerHandoff accepts a file entry', () => {
    const n = note('a', 'A'), f = file('f', 'F');
    const s = startPagerSession([n, f], n, owner());
    s.entries[0].read = true;
    assert.equal(pagerHandoff({ pageTo: 'f', pager: { session: s }, contents: [n, f] }, true), s.entries[1]);
});

test('startPagerSession: null when the clicked item is not pageable or fewer than two are', () => {
    const a = note('a', 'A'), b = note('b', 'B'), key = { type: 'key', id: 'k', name: 'K' };
    assert.equal(startPagerSession([a, b, key], key, owner()), null, 'clicked item not pageable');
    assert.equal(startPagerSession([a, key], a, owner()), null, 'only one pageable');
    assert.equal(startPagerSession([a, { ...b, locked: true }], a, owner()), null, 'the second is locked');
    const s = startPagerSession([a, key, b], a, owner('Bin'));
    assert.deepEqual(s.entries.map(e => e.key), ['a', 'b'], 'display order, non-pageable left out');
    assert.equal(s.containerName, 'Bin');
    assert.equal(s.entries.every(e => e.read === false), true);
    assert.equal(startPagerSession([a, b], note('x', 'X'), owner()), null, 'the clicked item is not in the list');
});

test('keys are stable across new objects with the same ids; id-less twins get different keys', () => {
    const one = startPagerSession([note('a', 'A'), note('b', 'B')], null, owner());
    assert.equal(one, null);
    const k1 = startPagerSession([note('a', 'A'), note('b', 'B')], note('a', 'A'), owner());
    // the clicked item must be in the list, so compare through the same objects
    const list = [note('a', 'A'), note('b', 'B')];
    const s1 = startPagerSession(list, list[0], owner());
    const list2 = [note('a', 'A'), note('b', 'B')];
    const s2 = startPagerSession(list2, list2[0], owner());
    assert.equal(k1, null);
    assert.deepEqual(s1.entries.map(e => e.key), s2.entries.map(e => e.key));
    const twins = [note(undefined, 'Memo'), note(undefined, 'Memo')];
    const t = startPagerSession(twins, twins[0], owner());
    assert.equal(t.entries.length, 2);
    assert.notEqual(t.entries[0].key, t.entries[1].key);
    assert.equal(pagerKey({ type: 'notes', name: 'Memo' }, 1), 'notes:Memo:1');
});

test('pagerTarget: unread is a hand-off, read is in place, no wrap at either end', () => {
    const list = [note('a', 'A'), note('b', 'B'), note('c', 'C')];
    const s = startPagerSession(list, list[0], owner());
    s.entries[0].read = true;
    assert.equal(pagerTarget(s, 'a', -1), null, 'no wrap before the first');
    assert.deepEqual([pagerTarget(s, 'a', 1).entry.key, pagerTarget(s, 'a', 1).handoff], ['b', true]);
    s.entries[1].read = true;
    assert.deepEqual([pagerTarget(s, 'c', -1).entry.key, pagerTarget(s, 'c', -1).handoff], ['b', false]);
    assert.equal(pagerTarget(s, 'c', 1), null, 'no wrap after the last');
    assert.equal(pagerTarget(s, 'missing', 1), null);
});

test('pagerHandoff: the unread target that is still listed and pageable', () => {
    const list = [note('a', 'A'), note('b', 'B')];
    const s = startPagerSession(list, list[0], owner());
    s.entries[0].read = true;
    const state = () => ({ pageTo: 'b', pager: { session: s }, contents: list });
    assert.equal(pagerHandoff(state(), true), s.entries[1]);
    assert.equal(pagerHandoff(state(), false), null, 'a blocked return');
    assert.equal(pagerHandoff({ ...state(), pageTo: undefined }, true), null, 'no pageTo');
    assert.equal(pagerHandoff({ ...state(), contents: [list[0]] }, true), null, 'spliced out');
    s.entries[1].read = true;
    assert.equal(pagerHandoff(state(), true), null, 'already read');
    s.entries[1].read = false;
    list[1].locked = true;
    assert.equal(pagerHandoff(state(), true), null, 'locked since');
    list[1].locked = false;
    assert.equal(pagerHandoff({ pageTo: 'b', pager: null, contents: list }, true), null, 'no session');
});

test('containerPagerText', () => {
    assert.equal(containerPagerText(1, 4, 'Suitcase'), '2 of 4 in Suitcase');
});

test('pagerAllowed: off for network screens, share folders, sign-in desktops and PC folders', () => {
    const plain = { mode: 'container', containerItem: { scenarioData: { id: 'x', name: 'Box', type: 'suitcase' } } };
    assert.equal(pagerAllowed(plain), true);
    assert.equal(pagerAllowed({ ...plain, mode: 'npc' }), true, 'an NPC list');
    assert.equal(pagerAllowed({ ...plain, containerItem: { scenarioData: { id: 'l', name: 'Laptop', type: 'laptop' } } }), true, 'a local laptop');
    assert.equal(pagerAllowed({ ...plain, containerItem: { scenarioData: { id: 's', name: 'S', networkShare: { footholdId: 'f' } } } }), false, 'a network screen');
    assert.equal(pagerAllowed({ ...plain, shareFolder: true }), false, 'a share folder');
    assert.equal(pagerAllowed({ ...plain, loginPcId: 'pc1' }), false, 'a sign-in desktop');
    assert.equal(pagerAllowed({ ...plain, sourcePcId: 'pc1' }), false, 'a folder from a PC');
    assert.equal(pagerAllowed(null), false);
});
