// "Add Postit to notepad" on a PC login screen (eh/pc-return-friction, F2). It used to open
// the Notes minigame, which displaced the login (nothing ever brought it back). It now adds the
// note to the Notepad and leaves the login open, with the button reading "Added to notepad".
// The real password-minigame.js and base-minigame.js run against jsdom.
// Run with: node test/js/password-postit-stays.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'password-postit-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('config.js', 'export const ASSETS_PATH = "/break_escape/assets";\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
copy('utils/escape-html.js');
copy('utils/lock-scope-refusal.js');
copy('utils/dispense-on-unlock.js');
copy('minigames/container/container-item-image.js');
copy('utils/computer-keywords.js');
copy('utils/pc-monitor.js');
copy('utils/scroll-cue.js');
copy('utils/npc-headshot.js');
copy('utils/author-html.js');
copy('minigames/framework/base-minigame.js');
copy('utils/remote-host-text.js');
copy('minigames/password/password-minigame.js');
copy('minigames/text-file/text-file-minigame.js');
copy('minigames/vm-launcher/vm-launcher-minigame.js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { PasswordMinigame } = await import(pathToFileURL(join(dir, 'minigames/password/password-minigame.js')));
const { TextFileMinigame } = await import(pathToFileURL(join(dir, 'minigames/text-file/text-file-minigame.js')));
window.MinigameFramework = { registerMinigame() {} };
const { VmLauncherMinigame: VMLauncherMinigame } = await import(pathToFileURL(join(dir, 'minigames/vm-launcher/vm-launcher-minigame.js')));
const { PC_POSTIT_BUTTON_LABEL, PC_POSTIT_ADDED_LABEL, PC_POSTIT_ALREADY_LABEL } = await import(pathToFileURL(join(dir, 'utils/pc-monitor.js')));

const NOTE = 'Sam: sokafor / [code]';
let ended, notes, notesOpened, announced;

function open({ picker = 'accounts' } = {}) {
    ended = []; notes = []; notesOpened = 0;
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: (success, result) => ended.push([success, result]) };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.pcSessions = { signIn: async () => ({ ok: false }) };
    announced = [];
    window.announceNoteAdded = (name) => { announced.push(name); return true; };
    // As notes-minigame.js: one note per title and body (the part before "Observation:"); a repeat
    // marks the old one read and returns it
    window.addNote = (title, text, important) => {
        const base = String(text).split('\n\nObservation:')[0];
        const old = notes.find((n) => n.title === title && n.text.split('\n\nObservation:')[0] === base);
        if (old) { old.read = true; return old; }
        const n = { title, text, important, read: false };
        notes.push(n);
        return n;
    };
    window.startNotesMinigame = () => { notesOpened += 1; };
    const mg = new PasswordMinigame(document.getElementById('mg'), {
        title: 'Hot desk PC', lockable: { scenarioData: { id: 'hot_desk' } }, type: 'item',
        signIn: { pcId: 'hot_desk', pcName: 'Hot desk PC', picker, tiles: [{ username: 'sokafor', displayName: 'Sam Okafor', portrait: null, avatar: null }], current: null },
        postitNote: NOTE, showPostit: true
    });
    window.MinigameFramework.currentMinigame = mg;
    mg.init();
    mg.start();
    return mg;
}
const btn = () => document.getElementById('minigame-notebook-postit');

test('the button adds the note to the Notepad and leaves the login open', () => {
    const mg = open();
    assert.ok(btn(), 'the button is on the login screen');
    assert.match(btn().textContent.replace(/\s+/g, ' '), new RegExp(PC_POSTIT_BUTTON_LABEL));
    btn().click();
    assert.equal(notes.length, 1, 'one note added');
    assert.equal(notes[0].title, 'Postit Note - Hot desk PC');
    assert.ok(notes[0].text.includes(NOTE), 'the post-it text is in it');
    assert.equal(notesOpened, 0, 'the Notes minigame did not open');
    assert.equal(mg.gameState.isActive, true, 'the login is still active');
    assert.equal(ended.length, 0, 'nothing ended the minigame');
    assert.ok(document.getElementById('password-field') || document.querySelector('.signin-tile'), 'the login screen is still drawn');
});

test('the confirmation shows on the button: "Added to notepad", disabled, and it adds once', () => {
    const mg = open();
    btn().click();
    assert.match(btn().textContent.replace(/\s+/g, ' '), new RegExp(PC_POSTIT_ADDED_LABEL));
    assert.equal(btn().disabled, true);
    assert.equal(btn().getAttribute('aria-label'), 'Added to notepad');
    btn().click();
    mg.addPostitToNotebook(); // a direct second call is ignored too
    assert.equal(notes.length, 1, 'no second copy');
});

test('a rebuilt sign-in view keeps the "added" state: the button is there and disabled', () => {
    const mg = open();
    btn().click();
    assert.equal(mg.postitAdded, true);
    mg.initSignIn(); // the whole sign-in view is built again (a sign-out, a switch of user)
    const buttons = document.querySelectorAll('#minigame-notebook-postit');
    assert.equal(buttons.length, 1, 'the button is drawn again, once');
    for (const b of buttons) {
        assert.equal(b.disabled, true, 'and cannot add a second copy');
        assert.match(b.textContent.replace(/\s+/g, ' '), new RegExp(PC_POSTIT_ADDED_LABEL));
    }
    assert.equal(notes.length, 1);
});

const signInLine = () => document.getElementById('signin-message');

test('a new note says so on the screen\'s own line (a toast waits for the PC to close), with no late toast', () => {
    const mg = open();
    btn().click();
    assert.equal(signInLine().textContent, 'Added "Postit Note - Hot desk PC" to your notes.', 'the in-window cue');
    assert.ok(signInLine().dataset.kind === 'success', 'in the success look');
    assert.equal(announced.length, 0, 'no toast: it would be held until the PC closes');
    assert.ok(!/Date:/.test(notes[0].text), 'no date line in the body');
    mg.postitAdded = false; // a second add of the same note, as a rebuilt view would allow
    mg.addPostitToNotebook();
    assert.equal(notes.length, 1, 'still one note');
    assert.equal(signInLine().textContent, 'Already in your notes.', 'a repeat is not silent');
    assert.match(btn().textContent.replace(/\s+/g, ' '), new RegExp(PC_POSTIT_ALREADY_LABEL), 'the button says already');
    assert.equal(btn().getAttribute('aria-label'), 'Already in notepad');
    assert.equal(announced.length, 0);
});

test('a screen with no message line falls back to the toast, once', () => {
    const mg = open();
    mg.signInMessageEl = null;
    mg.passwordMessageEl = null;
    btn().click();
    assert.deepEqual(announced, ['Postit Note - Hot desk PC'], 'announced once, by toast');
    mg.postitAdded = false;
    mg.addPostitToNotebook();
    assert.equal(announced.length, 1, 'not announced again (the note was already there)');
});

test('with no Notepad, it says so and stays open', () => {
    const mg = open();
    window.addNote = undefined;
    btn().click();
    assert.equal(mg.gameState.isActive, true);
    assert.equal(notesOpened, 0);
    assert.equal(mg.postitAdded, undefined, 'not marked added');
});

test('an addNote that throws is caught: the screen stays open and the button stays usable', () => {
    const mg = open();
    window.addNote = () => { throw new Error('boom'); };
    console.error = () => {};
    btn().click();
    assert.equal(mg.gameState.isActive, true);
    assert.equal(mg.postitAdded, undefined);
    assert.equal(btn().disabled, false);
    assert.equal(announced.length, 0);
});

// ---- the same add for the share window's, the file reader's and the VM terminal's button

test('the shared helper: one note, announced once, the button disabled', async () => {
    const { addPostitInPlace } = await import(pathToFileURL(join(dir, 'utils/pc-monitor.js')));
    open();
    const b = document.createElement('button');
    document.body.appendChild(b);
    const args = { title: 'Postit Note - Desk', content: 'Postit Note:\n--\n\nhello', observations: 'seen', button: b, pcMonitor: true };
    const first = addPostitInPlace(args);
    assert.ok(first.ok === true && first.added === true, 'the first add is new');
    assert.equal(b.disabled, true);
    assert.equal(b.getAttribute('aria-label'), 'Added to notepad');
    assert.match(b.textContent.replace(/\s+/g, ' '), new RegExp(PC_POSTIT_ADDED_LABEL));
    const again = addPostitInPlace(args);
    assert.ok(again.ok === true && again.added === false, 'the repeat is not new');
    assert.equal(notes.length, 1, 'two adds, one note');
    assert.equal(announced.length, 1, 'announced once');
    assert.equal(b.getAttribute('aria-label'), 'Already in notepad', 'the repeat says already, not silence');
    assert.match(b.textContent.replace(/\s+/g, ' '), new RegExp(PC_POSTIT_ALREADY_LABEL));
    window.addNote = undefined;
    assert.deepEqual(addPostitInPlace(args), { ok: false, reason: 'unavailable' });
});

const moved = [
    ['the share window', 'minigames/container/container-minigame.js'],
    ['the text-file reader', 'minigames/text-file/text-file-minigame.js'],
    ['the VM terminal', 'minigames/vm-launcher/vm-launcher-minigame.js']
];
for (const [name, rel] of moved) {
    test(`${name}'s post-it button adds in place, through the shared helper, and no longer opens the Notes minigame`, () => {
        const src = readFileSync(join(js, rel), 'utf8');
        const fn = src.slice(src.indexOf('addPostitToNotebook() {'));
        const body = fn.slice(0, fn.search(/\n    [a-zA-Z]+\(.*\) \{|\n    async [a-zA-Z]+\(/ ) > 0 ? fn.search(/\n    [a-zA-Z]+\(.*\) \{|\n    async [a-zA-Z]+\(/) : 1500);
        assert.match(body, /addPostitInPlace\(/, 'uses the shared add');
        assert.ok(!/startNotesMinigame|openNotepadWith/.test(body), 'no Notes minigame');
        assert.match(body, /this\.postitAdded = true/, 'remembers the add');
    });
}

test('the added and already labels are shorter than the add label, so they fit the same chin room', () => {
    assert.ok(PC_POSTIT_ADDED_LABEL.length < PC_POSTIT_BUTTON_LABEL.length);
    assert.ok(PC_POSTIT_ALREADY_LABEL.length < PC_POSTIT_BUTTON_LABEL.length);
});

test('the helper: say gives the in-window cue and no toast; a throwing say falls back to the toast', async () => {
    const { addPostitInPlace } = await import(pathToFileURL(join(dir, 'utils/pc-monitor.js')));
    open();
    const said = [];
    const base = { title: 'Postit Note - Desk', content: 'Postit Note:\n--\n\nhello', observations: '' };
    assert.ok(addPostitInPlace({ ...base, say: (t) => said.push(t) }).added === true);
    assert.deepEqual(said, ['Added "Postit Note - Desk" to your notes.']);
    assert.equal(announced.length, 0, 'no toast when the line spoke');
    assert.ok(addPostitInPlace({ ...base, say: (t) => said.push(t) }).added === false);
    assert.equal(said[1], 'Already in your notes.');
    // a fresh note whose say throws still gets the toast
    const out = addPostitInPlace({ ...base, title: 'Postit Note - Other', say: () => { throw new Error('no line'); } });
    assert.ok(out.ok === true && out.added === true);
    assert.deepEqual(announced, ['Postit Note - Other'], 'fell back to the toast');
});

// Behaviour, not source text: the real add methods run with a stand-in window and their say
// callback must reach the window's own line, with no toast

test('the text-file reader\'s add speaks through its own notify line (no toast)', () => {
    const lines = [];
    announced = [];
    window.announceNoteAdded = (n) => { announced.push(n); return true; };
    window.addNote = () => ({ read: false });
    const fake = {
        pcScreen: { name: 'PC B', postitNote: 'a note' }, postitAdded: false, pcMonitor: null,
        gameContainer: null, notify: (t, ok) => lines.push([t, ok]), showFailure: () => { throw new Error('failed'); }
    };
    TextFileMinigame.prototype.addPostitToNotebook.call(fake);
    assert.equal(lines.length, 1);
    assert.match(lines[0][0], /^Added ".*" to your notes\.$/);
    assert.equal(lines[0][1], true);
    assert.equal(announced.length, 0);
    assert.equal(fake.postitAdded, true);
});

test('the VM terminal\'s add shows its cue in the window as plain text (no toast)', () => {
    announced = [];
    window.announceNoteAdded = (n) => { announced.push(n); return true; };
    window.addNote = () => ({ read: false });
    document.body.innerHTML = '<div id="msgs"></div>';
    const host = document.getElementById('msgs');
    const fake = {
        postitNote: 'a note', postitAdded: false, params: { title: '<b>Box</b>' }, vm: null,
        messageContainer: host, showFailure: () => { throw new Error('failed'); }
    };
    fake.sayInWindow = VMLauncherMinigame.prototype.sayInWindow;
    VMLauncherMinigame.prototype.addPostitToNotebook.call(fake);
    const line = host.firstElementChild;
    assert.ok(line, 'a line is in the window');
    assert.equal(line.getAttribute('role'), 'status');
    assert.match(line.textContent, /^Added "Postit Note - <b>Box<\/b>" to your notes\.$/);
    assert.equal(line.querySelector('b'), null, 'scenario text stays text');
    assert.equal(announced.length, 0);
});

for (const [name, rel] of [['the share window', 'minigames/container/container-minigame.js'],
    ['the text-file reader', 'minigames/text-file/text-file-minigame.js'],
    ['the login and sign-in screen', 'minigames/password/password-minigame.js']]) {
    test(`${name} passes its own message line to the shared add (the toast would wait for the PC to close)`, () => {
        const src = readFileSync(join(js, rel), 'utf8');
        const call = src.slice(src.indexOf('addPostitInPlace({'));
        assert.match(call.slice(0, 900), /say:/, 'say is passed');
    });
}
