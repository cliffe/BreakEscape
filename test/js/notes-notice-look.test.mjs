// The Notepad's page look follows the note shown (stuck paper or aged sheet, or written) on opening, on
// Previous/Next, on a search pick and after a reload; the observation box has no inline colour.
// Run with: node test/js/notes-notice-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { NotesMinigame, addReadNoteToNotepad } = await import(pathToFileURL(join(js, 'minigames/notes/notes-minigame.js')).href);
const { pickNote } = await import(pathToFileURL(join(js, 'state-sync.js')).href);

window.gameScenario = {};

function openNotepad() {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.playUISound = () => {};
    const m = new NotesMinigame(document.getElementById('mg'), { title: 'Notepad', noteContent: '', item: { scenarioData: { type: 'notepad', name: 'Notepad' } } });
    m.init();
    m.start();
    return m;
}

// The Notepad stays the notebook on the container; the text box is a stuck sheet or written on the page
const classes = (el, names) => names.filter(c => el.classList.contains(c)).join(' ');
const look = (m) => [
    classes(m.container, ['notes-notebook', 'notice-paper', 'notice-aged']),
    classes(m.container.querySelector('.notes-minigame-text-box'), ['notes-stuck', 'notes-written', 'notice-paper', 'notice-aged']),
].join('|');
const PAPER = 'notes-notebook|notes-stuck notice-paper';
const AGED = 'notes-notebook|notes-stuck notice-aged';
const WRITTEN = 'notes-notebook|notes-written';
const box = (m) => m.container.querySelector('.notes-minigame-observation');
const noInline = (m) => assert.equal(box(m).style.color, '', 'no inline colour');

// Notes as the viewer makes them from scenario objects
function collect() {
    window.gameState = { notes: [] };
    addReadNoteToNotepad({ name: 'Plain' }, 'plain body');
    addReadNoteToNotepad({ name: 'Old', noticeStyle: 'aged' }, 'old body', 'seen');
    addReadNoteToNotepad({ name: 'Page', noticeStyle: 'notepad' }, 'page body');
}

test('each note keeps its own look through Previous, Next, search and reload data', () => {
    collect();
    const walk = () => {
        const m = openNotepad();
        const seen = () => `${m.collectedNotes[m.currentNoteIndex].title}:${look(m)}`;
        m.navigateToNoteIndex(0);
        assert.equal(seen(), `Plain:${PAPER}`);
        m.navigateToNote(1);
        assert.equal(seen(), `Old:${AGED}`);
        noInline(m);
        assert.equal(box(m).classList.contains('empty'), false);
        m.navigateToNote(1);
        assert.equal(seen(), `Page:${WRITTEN}`);
        noInline(m);
        assert.equal(box(m).classList.contains('empty'), true);
        m.navigateToNote(-1);
        assert.equal(seen(), `Old:${AGED}`);
        m.searchNotes('page body');
        assert.equal(seen(), `Page:${WRITTEN}`);
        m.searchNotes('old body');
        assert.equal(seen(), `Old:${AGED}`);
        // the notebook's layout assumes the steady nav column
        assert.equal(m.container.classList.contains('notes-steady'), true);
        m.cleanup?.();
    };
    walk();
    // What is saved and comes back as savedNotes
    window.gameState.notes = JSON.parse(JSON.stringify(window.gameState.notes.map(pickNote)));
    walk();
    assert.equal('noticeStyle' in window.gameState.notes[0], false, 'an ordinary note saves as before');
});

test('the first page shown on opening takes its own look', () => {
    window.gameState = { notes: [] };
    addReadNoteToNotepad({ name: 'Old', noticeStyle: 'aged' }, 'old body');
    const m = openNotepad();
    assert.equal(look(m), AGED);
    // one note: no row under the page to hold
    assert.equal(m.container.classList.contains('notes-steady'), false);
});

test('a note with no key takes the scenario look', () => {
    window.gameScenario = { noticeStyle: 'aged' };
    window.gameState = { notes: [] };
    addReadNoteToNotepad({ name: 'Plain' }, 'plain body');
    assert.equal(look(openNotepad()), AGED);
    window.gameScenario = {};
});

test('a note already held without a look gains its object\'s on the next read', () => {
    window.gameState = { notes: [] };
    window.addNote('Old', 'old body');
    addReadNoteToNotepad({ name: 'Old', noticeStyle: 'aged' }, 'old body');
    assert.equal(window.gameState.notes[0].noticeStyle, 'aged');
});

test('the prompt class follows an edit, a save and a cancel, with no inline colour', () => {
    window.gameState = { notes: [] };
    addReadNoteToNotepad({ name: 'Plain' }, 'plain body');
    const m = openNotepad();
    const edit = (value, button) => {
        m.editObservations(box(m));
        box(m).querySelector('textarea').value = value;
        box(m).querySelector(button).click();
        noInline(m);
        return box(m).classList.contains('empty');
    };
    assert.equal(box(m).classList.contains('empty'), true);
    assert.equal(edit('typed', '.notes-minigame-save-btn'), false);
    assert.equal(edit('other', '.notes-minigame-cancel-btn'), false);
    assert.equal(edit('', '.notes-minigame-save-btn'), true);
    assert.equal(edit('dropped', '.notes-minigame-cancel-btn'), true);
});

test('opening the observation box scrolls the page until Save and Cancel are in view', () => {
    window.gameState = { notes: [] };
    addReadNoteToNotepad({ name: 'Plain' }, 'plain body');
    const real = window.HTMLElement.prototype.getBoundingClientRect;
    const openWith = (buttonsBottom) => {
        const m = openNotepad();
        const area = m._contentArea;
        window.HTMLElement.prototype.getBoundingClientRect = function () {
            return { bottom: this === area ? 320 : this.querySelector?.(':scope > .notes-minigame-save-btn') ? buttonsBottom : 0 };
        };
        try { m.editObservations(box(m)); } finally { window.HTMLElement.prototype.getBoundingClientRect = real; }
        return area.scrollTop;
    };
    assert.equal(openWith(332), 20, 'half hidden: up by what is hidden and a small gap');
    assert.equal(openWith(300), 0, 'already in view: the page stays put');
});
