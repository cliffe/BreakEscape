// The player's Notepad stays the spiral notebook: a found note is a sheet stuck into its page
// (paper or aged), and what the game wrote (the Mission Brief, the Notepad's first page,
// evidence, hearsay, overheard and NPC notes, a note marked notepad) is written on the page.
// The pure helper (notebookPageLook) and the real notes viewer's classes through Previous/Next.
// A note opened in the room keeps the open sheet until a page turn or search. Run with: node test/js/notebook-page-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('the game\'s fixed titles and the Notepad item itself are written', () => {
    for (const title of ['Credential captured', 'Contact List', 'Chat: Priya']) {
        assert.equal(notebookPageLook({ title, text: 'x' }, {}), 'written', title);
    }
    assert.equal(notebookPageLook({ type: 'notepad', name: 'Notepad' }, {}), 'written');
    assert.equal(notebookPageLook({ name: 'Mission Brief' }, {}), 'written');
});

// Brief, fridge, old note, then the fridge note opened in the room
function openFound(extra = {}) {
    window.gameScenario = {};
    window.gameState = { notes: [] };
    window.addNote('Mission Brief', 'Get in, find the leak.');
    addReadNoteToNotepad({ name: 'Note on the fridge' }, 'Back by 3.');
    addReadNoteToNotepad({ name: 'Old note', noticeStyle: 'aged' }, 'Behind the radiator.');
    return open({ type: 'notes5', name: 'Note on the fridge', text: 'Back by 3.' }, { noteContent: 'Back by 3.', ...extra });
}
const title = (m) => m.container.querySelector('.notes-minigame-title').textContent;
const state = (m) => `${title(m)}|${containerLook(m)}|${boxLook(m)}|${m.container.classList.contains('notes-steady') ? 'steady' : 'loose'}`;
const OPENED = 'Note on the fridge|notice-paper||steady';

test('Next from an opened found note goes to the notebook, and back shows it stuck in', () => {
    const m = openFound();
    assert.equal(state(m), OPENED);
    m.container.querySelectorAll('.notes-minigame-nav-button')[1].click();
    assert.equal(state(m), 'Old note|notes-notebook|notes-stuck notice-aged|steady');
    m.navigateToNote(-1);
    assert.equal(state(m), 'Note on the fridge|notes-notebook|notes-stuck notice-paper|steady');
    m.navigateToNote(-1);
    assert.equal(state(m), 'Mission Brief|notes-notebook|notes-written|steady');
});

test('a search with no match leaves the page and its look; a match or a reset goes to the notebook', () => {
    const m = openFound();
    m.searchNotes('zzz');
    assert.equal(state(m), OPENED);
    m.searchNotes('radiator');
    assert.equal(state(m), 'Old note|notes-notebook|notes-stuck notice-aged|steady');
    const n = openFound();
    n.searchNotes('');
    assert.equal(state(n), 'Mission Brief|notes-notebook|notes-written|steady');
});

// The real notepad branch of handleObjectInteraction, run against the open reader
function clickInventoryNotepad(reader, index) {
    const src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
    const start = src.indexOf('if (sprite.scenarioData.type === "notepad") {');
    assert.ok(start > 0, 'notepad branch found');
    let depth = 0, i = src.indexOf('{', start);
    for (; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}' && --depth === 0) break;
    }
    const win = { startNotesMinigame: () => assert.fail('opened a second reader'), notepadStartIndex: () => index,
        MinigameFramework: { currentMinigame: reader } };
    new Function('sprite', 'window', src.slice(start, i + 1))({ scenarioData: { type: 'notepad' } }, win);
}

test('the inventory Notepad clicked over an open note switches it to the notebook', () => {
    const m = openFound();
    clickInventoryNotepad(m, 0);
    assert.equal(state(m), 'Mission Brief|notes-notebook|notes-written|steady');
    // over a searched reader the index is a place in the whole list
    const n = openFound();
    n.searchNotes('radiator');
    clickInventoryNotepad(n, 1);
    assert.equal(state(n), 'Note on the fridge|notes-notebook|notes-stuck notice-paper|steady');
    assert.equal(n.collectedNotes.length, 3);
});

const neverNotebook = (m) => {
    assert.equal(m.container.classList.contains('notes-notebook'), false);
    assert.equal(boxLook(m), '');
    assert.equal(m.getTestState().pageLook, null);
};

test('a hideNavigation reader never becomes the notebook', () => {
    const m = openFound({ hideNavigation: true });
    assert.equal(m.container.classList.contains('notes-steady'), false);
    m.navigateToNote(1);
    neverNotebook(m);
    m.searchNotes('radiator');
    neverNotebook(m);
    m.searchNotes('');
    clickInventoryNotepad(m, 0);
    assert.equal(title(m), 'Mission Brief');
    neverNotebook(m);
});

test('a filed page never becomes the notebook', () => {
    window.gameScenario = {};
    window.gameState = { notes: [] };
    window.addNote('Mission Brief', 'Get in.');
    window.addNote('Notepad', 'Use it.');
    const m = open({ type: 'notes', name: 'Filed memo', text: 'Filed.' }, { noteContent: 'Filed.', autoAddToNotes: false });
    assert.equal(containerLook(m), 'notice-paper');
    assert.equal(m.container.classList.contains('notes-steady'), false);
    m.navigateToNote(1);
    assert.equal(title(m), 'Filed memo');
    neverNotebook(m);
    // as before: the Notepad click only navigates
    clickInventoryNotepad(m, 0);
    assert.equal(title(m), 'Mission Brief');
    neverNotebook(m);
});

test('a container pager reader never becomes the notebook', () => {
    window.gameScenario = {};
    window.gameState = { notes: [] };
    window.addNote('Mission Brief', 'Get in.');
    addReadNoteToNotepad({ name: 'First' }, 'one');
    const data = { type: 'notes', name: 'First', text: 'one' };
    const session = { containerName: 'Suitcase', entries: [
        { key: 'a', name: 'First', text: 'one', read: true, item: data },
        { key: 'b', name: 'Second', text: 'two', read: true, item: { type: 'notes', name: 'Second', text: 'two' } }] };
    window.pendingContainerReturn = { itemToTake: data, pager: { session, key: 'a' } };
    const m = open(data, { noteContent: 'one' });
    window.pendingContainerReturn = null;
    assert.ok(m.pager);
    assert.equal(m.container.classList.contains('notes-steady'), true, 'a sheet among its pages, as before');
    m.pageContainer(1);
    assert.equal(title(m), 'Second');
    neverNotebook(m);
    clickInventoryNotepad(m, 0);
    assert.equal(title(m), 'Mission Brief');
    neverNotebook(m);
});

test('the notebook CSS: square corners, border images on the sheet and notebook only, no overhang', () => {
    const css = readFileSync(join(js, '../css/notes.css'), 'utf8');
    const from = css.indexOf("The player's Notepad: found notes stuck into its pages");
    assert.ok(from > 0);
    const section = css.slice(css.lastIndexOf('/*', from)).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(section, /border-radius|blur\(/);
    assert.doesNotMatch(section, /(^|[\s;{])(margin-)?right:\s*-/);
    const framed = [...section.matchAll(/([^{}]+)\{([^{}]*border-image[^{}]*)\}/g)].map(r => r[1].trim());
    assert.equal(framed.length, 2);
    assert.match(framed[0], /\.notes-notebook .*\.notes-minigame-notepad$/);
    assert.match(framed[1], /\.notes-notebook .*\.notes-stuck$/);
    // widths: the desktop notebook's minimum, and no container padding added to --np-left
    assert.match(section, /680px/);
    assert.match(section, /justify-content: flex-start; padding-left: 0; padding-right: 0;/);
});

test('turning from an opened note into the notebook is where the next Notepad click opens', () => {
    const m = openFound();
    m.navigateToNote(1);
    assert.equal(title(m), 'Old note');
    assert.equal(window.notepadStartIndex(), 2);
    m.navigateToNote(-1);
    m.navigateToNote(-1);
    assert.equal(window.notepadStartIndex(), 0);
});

test('the notebook\'s content area spans the page, and an aged sheet keeps its text off the burnt edge', () => {
    const css = readFileSync(join(js, '../css/notes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(r => r[1].trim().endsWith(sel)).map(r => r[2]);
    const area = rule('.minigame-container.notes-notebook .notes-minigame-game-container .notes-minigame-content-area')[0];
    assert.match(area, /left: 0;\s*right: 0;\s*padding: 0 2px 24px calc\(29 \* var\(--np-px\) \+ 4px\);/);
    const aged = rule('.notes-notebook .notes-minigame-text-box.notes-stuck.notice-aged');
    assert.ok(aged.length > 0 && aged.every(b => /padding[^;]*20px/.test(b)), aged.join('|'));
});
