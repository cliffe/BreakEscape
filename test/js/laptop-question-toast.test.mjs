// A question to work out that first opens is toasted as well as badged (lodge FIX3 item 1), once per
// question ever. BE0's conditions, one test each (or more):
//   - once per question, after a reload or a resumed game too; an older save with questions already
//     open toasts nothing, yet a question first opening later in that save does
//   - two or more opening together: one toast
//   - in a conversation or a full-screen view it waits until the player is out, and is dropped if
//     the Notebook was opened meanwhile
//   - it never says what the question is about
//   - only while the laptop is carried
// Real laptop-badges.js and real notifications.js (its hold behind open screens); the minigame
// framework is a stub that holds toasts on start as minigame-manager.js does.
// Run with: node test/js/laptop-question-toast.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const appended = [];
const el = () => ({
    classList: { add() {}, remove() {}, toggle() {} }, style: {}, dataset: {},
    set innerHTML(v) { this.html = v; },
    querySelector: () => ({ style: {}, addEventListener() {}, appendChild() {} }),
    hasAttribute: () => false, remove() {}
});
globalThis.window = { gameState: { globalVariables: {} }, addEventListener() {}, removeEventListener() {} };
globalThis.document = {
    addEventListener() {}, removeEventListener() {}, visibilityState: 'visible',
    getElementById: (id) => (id === 'notification-container' ? {
        appendChild: (n) => appended.push(n),
        querySelectorAll: () => appended.slice(),
        children: appended
    } : null),
    createElement: el, createTextNode: (text) => ({ text }),
    querySelector: () => null, querySelectorAll: () => []
};

const notifSrc = read('systems/notifications.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../ui/modal-stack.js'").join(`'${dataUrl('export const registerModal = () => () => {};')}'`)
    .split("'../utils/overlay-open.js'").join(`'${dataUrl(read('utils/overlay-open.js'))}'`);
const T = await import(dataUrl(notifSrc));
const mod = await import(pathToFileURL(join(js, 'systems/laptop-badges.js')));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const paint = () => wait(T.RECENT_TOAST_MS + 30);   // info toasts defer their first paint
const settle = () => wait(450);                      // a hold poll after a close, and its release
const toasts = (from = 0) => appended.slice(from).filter((n) => n._toast?.message === mod.QUESTION_TOAST);

const framework = {
    currentMinigame: null,
    open(type) {
        this.currentMinigame = { _sceneType: type, params: {} };
        window.holdRecentNotifications?.();   // as minigame-manager.js does on start
    },
    close() { this.currentMinigame = null; }
};

const LAPTOP = { scenarioData: { id: 'laptop', laptopDesktop: true, contents: [] } };
const q = (id) => ({ id, prompt: `Which technique fits ${id}?`, options: [{ id: `${id}_a`, label: `Option for ${id}` }] });

/**
 * One browser: `store` is its localStorage (pass the same one to stand for a reload). `open` is the
 * server's open-question list, changed by the test as evidence comes in.
 */
function browser(store = new Map()) {
    mod.resetForTests();
    framework.close();
    appended.length = 0;   // the stub never removes a painted toast: start each test with none
    const page = { open: [] };
    Object.assign(window, {
        breakEscapeConfig: { gameId: 7 },
        localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) },
        refreshInventoryTray: () => {},
        inventory: { items: [LAPTOP] },
        laptopNotebook: { openQuestions: async () => page.open.slice() },
        MinigameFramework: framework,
        gameAlert: T.gameAlert
    });
    return { page, store, look: () => mod.noteQuestions(window) };
}

test.afterEach(async () => {
    framework.close();
    await settle();
});

test('a new question toasts once; seen already, and nothing open, stay quiet', async () => {
    const b = browser();
    assert.equal(await b.look(), 0);
    b.page.open = [q('lodge_maint_job')];
    assert.equal(await b.look(), 1);
    assert.ok(mod.count('techniques', window) >= 1, 'still badged');
    assert.equal(await b.look(), 0, 'seen already');
    await paint();
    assert.equal(toasts().length, 1);
});

test('once ever: a reload with the same question open says nothing again', async () => {
    const b = browser();
    await b.look();
    b.page.open = [q('lodge_maint_job')];
    await b.look();
    await paint();
    const mark = appended.length;
    const again = browser(b.store);          // a reload: same localStorage, state loaded afresh
    again.page.open = [q('lodge_maint_job')];
    assert.equal(await again.look(), 0);
    await paint();
    assert.equal(toasts(mark).length, 0);
});

test('an older save or a resumed game in another browser: questions already open set off no toast', async () => {
    const b = browser();                     // nothing stored for this game in this browser
    b.page.open = [q('a'), q('b'), q('c')];
    assert.equal(await b.look(), 3, 'still badged, as before');
    await paint();
    assert.equal(toasts().length, 0, 'no toast for questions that were open already');
    // ...and a question that first opens later in that save does toast
    b.page.open.push(q('d'));
    assert.equal(await b.look(), 1);
    await paint();
    assert.equal(toasts().length, 1);
    // ...and a reload after that still knows all four
    const mark = appended.length;
    const again = browser(b.store);
    again.page.open = [q('a'), q('b'), q('c'), q('d')];
    assert.equal(await again.look(), 0);
    await paint();
    assert.equal(toasts(mark).length, 0);
});

test('two or more opening together: one toast', async () => {
    const b = browser();
    await b.look();
    b.page.open = [q('a'), q('b'), q('c')];
    assert.equal(await b.look(), 3);
    await paint();
    assert.equal(toasts().length, 1);
});

test('in a conversation it waits until the player is out, then shows once (two openings meanwhile)', async () => {
    const b = browser();
    await b.look();
    framework.open('person-chat');
    b.page.open = [q('a')];
    await b.look();
    b.page.open.push(q('b'));
    await b.look();
    await paint();
    assert.equal(toasts().length, 0, 'not over the conversation');
    framework.close();
    await settle();
    assert.equal(toasts().length, 1, 'shown once after the conversation');
});

test('in a full-screen view (the network view) it waits too', async () => {
    const b = browser();
    await b.look();
    framework.open('network-view');
    b.page.open = [q('a')];
    await b.look();
    await paint();
    assert.equal(toasts().length, 0);
    framework.close();
    await settle();
    assert.equal(toasts().length, 1);
});

test('the Notebook opened meanwhile: the held toast is dropped unseen', async () => {
    const b = browser();
    await b.look();
    framework.open('network-view');
    b.page.open = [q('a')];
    await b.look();
    // The player goes to the Notebook: its seen() clears the badge and drops the question news
    framework.open('laptop-notebook');
    window.laptopBadges.clear('techniques');
    window.laptopBadges.dropNews('question');
    framework.close();
    await settle();
    assert.equal(toasts().length, 0);
});

test('never says what the question is about', async () => {
    const b = browser();
    await b.look();
    b.page.open = [q('lodge_maint_job')];
    const said = [];
    window.gameAlert = (...args) => { said.push(args); return T.gameAlert(...args); };
    await b.look();
    assert.equal(said.length, 1);
    const [message, type, title] = said[0];
    assert.equal(message, mod.QUESTION_TOAST);
    assert.equal(type, 'info');
    assert.equal(title, 'Notebook');
    const words = JSON.stringify([message, title]);
    for (const bit of ['lodge_maint_job', 'Which technique', 'Option for']) assert.ok(!words.includes(bit), bit);
    await paint();
});

test('no laptop carried: no ask, no toast', async () => {
    const b = browser();
    let asked = 0;
    window.laptopNotebook = { openQuestions: async () => { asked++; return [q('a')]; } };
    window.inventory.items = [];
    assert.equal(await b.look(), 0);
    assert.equal(asked, 0);
    await paint();
    assert.equal(toasts().length, 0);
});

test('the laptop put down while the toast waits: dropped unseen', async () => {
    const b = browser();
    await b.look();
    framework.open('person-chat');
    b.page.open = [q('a')];
    await b.look();
    window.inventory.items = [];
    framework.close();
    await settle();
    assert.equal(toasts().length, 0);
});
