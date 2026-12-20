/**
 * Container note paging: arrow keys, Esc and focus (EH1 slice 1).
 * Run: node --max-old-space-size=2048 test/js/note-paging-keys.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, settle, note, log, current, slots, openBox, closeViewer, dom } from './helpers/note-paging-harness.mjs';

const THREE = () => [note('n1', 'Memo A'), note('n2', 'Memo B'), note('n3', 'Memo C'), { type: 'key', id: 'k1', name: 'Small key', takeable: true }];
const counter = () => document.querySelector('.notes-pager-counter')?.textContent;
const next = () => document.querySelector('.notes-pager-next');
const prev = () => document.querySelector('.notes-pager-prev');
const key = (k, target = document, extra = {}) =>
    target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }));

async function openFirst(contents = THREE()) {
    setup(contents);
    await openBox(contents);
    slots()[0].click();
    await settle(20);
}

test('ArrowRight pages to the next note, a hand-off', async () => {
    await openFirst();
    key('ArrowRight');
    await settle(300);
    assert.equal(counter(), '2 of 3 in Desk drawer');
    assert.deepEqual(log.noteAdds, ['n1', 'n2']);
});

test('ArrowRight with the search or the observation editor focused does nothing', async () => {
    await openFirst();
    for (const tag of ['input', 'textarea']) {
        const field = document.createElement(tag);
        document.body.appendChild(field);
        field.focus();
        key('ArrowRight', field);
        await settle(150);
        assert.equal(counter(), '1 of 3 in Desk drawer', `${tag} focused`);
        field.remove();
    }
    assert.deepEqual(log.noteAdds, ['n1']);
});

test('a repeated key does nothing, and a second press while paging makes no second hand-off', async () => {
    await openFirst();
    key('ArrowRight', document, { repeat: true });
    await settle(150);
    assert.equal(counter(), '1 of 3 in Desk drawer', 'a held key does not start a page');
    key('ArrowRight');
    key('ArrowRight');
    key('ArrowRight', document, { repeat: true });
    await settle(300);
    assert.equal(counter(), '2 of 3 in Desk drawer');
    assert.deepEqual(log.noteAdds, ['n1', 'n2']);
});

test('Esc still closes the reader and returns to the container', async () => {
    await openFirst();
    key('Escape');
    await settle(300);
    assert.equal(current()?._sceneType, 'container');
});

test('focus: a keyboard Next leaves focus on the new reader\'s Next; a mouse click leaves none', async () => {
    await openFirst();
    next().focus();
    next().click(); // detail 0: Enter or Space on the focused button
    await settle(300);
    assert.equal(document.activeElement, next());
    // mouse: a real click has detail 1
    next().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
    await settle(300);
    assert.equal(counter(), '3 of 3 in Desk drawer');
    assert.ok(![prev(), next()].includes(document.activeElement), 'nothing focused after a mouse hand-off');
});

test('focus: on the last note the other button takes it', async () => {
    await openFirst([note('n1', 'Memo A'), note('n2', 'Memo B')]);
    key('ArrowRight');
    await settle(300);
    assert.equal(counter(), '2 of 2 in Desk drawer');
    assert.equal(next().disabled, true);
    assert.equal(document.activeElement, prev());
});

test('a reader whose return was cleared makes no hand-off and does not throw', async () => {
    await openFirst();
    window.pendingContainerReturn = null;
    assert.doesNotThrow(() => next().click());
    await settle(200);
    assert.equal(current()._sceneType, 'notes', 'still on the reader');
    assert.deepEqual(log.noteAdds, ['n1']);
    await closeViewer();
});

// ---- Slice 2: the text reader --------------------------------------------------------------
const FILES = () => [note('n1', 'Memo A'), { type: 'text_file', id: 'f1', name: 'rota.txt', takeable: true, text: 'Text of rota' }];
const readerName = () => current().getTestState().fileName;

test('text reader: ArrowRight pages note to file, a repeat is ignored, focus lands on Prev', async () => {
    await openFirst(FILES());
    key('ArrowRight', document, { repeat: true });
    await settle(150);
    assert.equal(counter(), '1 of 2 in Desk drawer', 'a held key does not page');
    key('ArrowRight');
    key('ArrowRight');
    await settle(400);
    assert.equal(readerName(), 'rota.txt');
    assert.equal(counter(), '2 of 2 in Desk drawer');
    assert.equal(next().disabled, true);
    assert.equal(document.activeElement, prev(), 'the last page: the other button takes focus');
    key('ArrowLeft');
    await settle(400);
    assert.equal(readerName(), 'Memo A');
    assert.equal(document.activeElement, next(), 'back on the first page: Next takes focus');
});
