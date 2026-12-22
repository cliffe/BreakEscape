// The player's Notepad stays the spiral notebook: a found note is a sheet stuck into its page
// (paper or aged), and what the game wrote (the Mission Brief, the Notepad's first page,
// evidence, hearsay, overheard and NPC notes, a note marked notepad) is written on the page.
// The pure helper (notebookPageLook) and the real notes viewer's classes through Previous/Next.
// A single note opened in the room keeps the open sheet. Run with: node test/js/notebook-page-look.test.mjs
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
const { notebookPageLook } = await import(pathToFileURL(join(js, 'systems/notice-style.js')).href);
const { NotesMinigame, addReadNoteToNotepad } = await import(pathToFileURL(join(js, 'minigames/notes/notes-minigame.js')).href);

test('a found note is a stuck sheet in its own style, then the scenario\'s, then paper', () => {
    assert.equal(notebookPageLook({ title: 'Note on the fridge', text: 'x' }, {}), 'paper');
    assert.equal(notebookPageLook({ title: 'Old note', text: 'x', noticeStyle: 'aged' }, {}), 'aged');
    assert.equal(notebookPageLook({ title: 'Old note', text: 'x' }, { noticeStyle: 'aged' }), 'aged');
    assert.equal(notebookPageLook({ title: 'Old note', text: 'x', noticeStyle: 'paper' }, { noticeStyle: 'aged' }), 'paper');
    assert.equal(notebookPageLook({ title: 'Old note', text: 'x', noticeStyle: ' AGED ' }, {}), 'aged');
});

test('what the game wrote is written on the page', () => {
    for (const title of ['Mission Brief', 'Notepad', 'Evidence: Pierce', 'Hearsay: a colleague', 'Overheard: Sam']) {
        assert.equal(notebookPageLook({ title, text: 'x' }, {}), 'written', title);
        // a scenario look never turns them into sheets
        assert.equal(notebookPageLook({ title, text: 'x' }, { noticeStyle: 'aged' }), 'written', title);
    }
    assert.equal(notebookPageLook({ title: 'Plan', content: 'x', source: 'npc' }, {}), 'written');
    assert.equal(notebookPageLook({ title: 'Page', text: 'x', noticeStyle: 'notepad' }, {}), 'written');
    assert.equal(notebookPageLook({ title: 'Page', text: 'x', noticeStyle: 'panel' }, {}), 'written');
    assert.equal(notebookPageLook({ title: 'Page', text: 'x' }, { noticeStyle: 'notepad' }), 'written');
    // titles only count whole: a found note that merely mentions evidence is still paper
    assert.equal(notebookPageLook({ title: 'Evidence locker rota', text: 'x' }, {}), 'paper');
    assert.equal(notebookPageLook({ title: 'mission brief', text: 'x' }, {}), 'paper');
});

test('hostile or missing values fall back without throwing', () => {
    assert.equal(notebookPageLook(null, null), 'written');
    assert.equal(notebookPageLook('Mission Brief', {}), 'written');
    for (const noticeStyle of ['__proto__', 'constructor', {}, ['aged'], 7, '', 'notice-aged', '<b>aged</b>']) {
        assert.equal(notebookPageLook({ title: 'Note', text: 'x', noticeStyle }, {}), 'paper', String(noticeStyle));
    }
    assert.equal(notebookPageLook({ title: { toString: () => 'Mission Brief' }, text: 'x' }, {}), 'paper');
    assert.equal(notebookPageLook({ title: 'Note', text: 'x' }, { noticeStyle: '__proto__' }), 'paper');
});

function open(scenarioData, extra = {}) {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.playUISound = () => {};
    const m = new NotesMinigame(document.getElementById('mg'), { title: 'Notes', noteContent: '', item: { scenarioData }, ...extra });
    m.init();
    m.start();
    return m;
}
const boxLook = (m) => {
    const box = m.container.querySelector('.notes-minigame-text-box');
    return ['notes-stuck', 'notes-written', 'notice-paper', 'notice-aged'].filter(c => box.classList.contains(c)).join(' ');
};
const containerLook = (m) => ['notes-notebook', 'notice-paper', 'notice-aged'].filter(c => m.container.classList.contains(c)).join(' ');

test('the Notepad keeps the notebook and sticks found sheets into its pages through Previous and Next', () => {
    window.gameScenario = {};
    window.gameState = { notes: [] };
    window.addNote('Mission Brief', 'Get in, find the leak.');
    addReadNoteToNotepad({ name: 'Note on the fridge' }, 'Back by 3.');
    addReadNoteToNotepad({ name: 'Old note', noticeStyle: 'aged' }, 'Behind the radiator.');
    const m = open({ type: 'notepad', name: 'Notepad' }, { autoAddToNotes: false, navigateToNote: 0 });
    const seen = () => `${m.collectedNotes[m.currentNoteIndex].title}|${containerLook(m)}|${boxLook(m)}|${m.getTestState().pageLook}`;
    assert.equal(seen(), 'Mission Brief|notes-notebook|notes-written|written');
    m.navigateToNote(1);
    assert.equal(seen(), 'Note on the fridge|notes-notebook|notes-stuck notice-paper|paper');
    m.navigateToNote(1);
    assert.equal(seen(), 'Old note|notes-notebook|notes-stuck notice-aged|aged');
    m.navigateToNote(-1);
    assert.equal(seen(), 'Note on the fridge|notes-notebook|notes-stuck notice-paper|paper');
    m.navigateToNote(-1);
    assert.equal(seen(), 'Mission Brief|notes-notebook|notes-written|written');
    // the X, the MORE cue and the observation box are all still there
    assert.ok(m.container.querySelector('.notes-minigame-page-edge'));
    assert.ok(m.container.querySelector('.notes-minigame-more'));
    assert.ok(m.container.querySelector('.notes-minigame-observation'));
});

test('a single note opened in the room keeps the open sheet, not the notebook', () => {
    window.gameScenario = {};
    window.gameState = { notes: [] };
    const m = open({ type: 'notes5', name: 'Note on the fridge', text: 'Back by 3.' }, { noteContent: 'Back by 3.' });
    assert.equal(containerLook(m), 'notice-paper');
    assert.equal(boxLook(m), '');
    assert.equal(m.getTestState().pageLook, null);
});
