// The shared "Captured passwords" button and list (ui/captured-passwords.js), against jsdom with a
// stub ApiClient. All passwords here are made up.
// Run with: node test/js/captured-passwords.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const { window } = dom;
const { document } = window;
globalThis.window = window;
globalThis.document = document;

const mod = await import(pathToFileURL(join(js, 'ui/captured-passwords.js')));
const { mountCapturedPasswordsButton, loadCapturedPasswords, capturedPasswordsEnabled } = mod;

const ROWS = [
    { id: 'a', value: 'Kettle-Orbit-42', source: 'captured', where: 'Captured', owner: 'Sam Example' },
    { id: 'b', value: '4821', source: 'found', where: '<img src=x>' },
    { id: 'c', value: 'garden gnome', source: 'wifi', where: 'Desk note' },
];
const tick = () => new Promise((r) => setTimeout(r, 0));
const key = (node, k, extra = {}) => {
    const e = new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
    node.dispatchEvent(e);
    return e;
};

async function setup(options = {}, answer = { rows: ROWS }) {
    document.body.innerHTML = '<div id="frame"><div id="row"></div><input id="field"><button id="go">Submit</button></div>';
    window.breakEscapeConfig = { gameId: 1, capturedPasswords: { text: true, pin: true } };
    const asked = [];
    const state = { answer };
    const api = { async get(url) { asked.push(url); if (state.answer instanceof Error) throw state.answer; return state.answer; } };
    const picks = [];
    const handle = mountCapturedPasswordsButton(document.getElementById('row'), {
        screen: 'password', target: 'cab', type: 'object', panelHost: document.getElementById('frame'),
        onPick: (value, row) => { picks.push([value, row]); },
        submitControl: () => document.getElementById('go'),
        deps: { ApiClient: api, stateSync: null },
        ...options,
    });
    await tick();
    return { handle, asked, state, picks };
}
const panel = () => document.querySelector('.captured-pw-panel');
const rowNodes = () => [...document.querySelectorAll('.captured-pw-row')];
const hasValue = (text) => ROWS.some((r) => text.includes(r.value));

test('nothing is drawn or asked when the mission can never hold anything', async () => {
    document.body.innerHTML = '<div id="row"></div>';
    for (const flags of [undefined, {}, { text: false, pin: true }]) {
        window.breakEscapeConfig = { gameId: 1, capturedPasswords: flags };
        assert.equal(mountCapturedPasswordsButton(document.getElementById('row'), { screen: 'wifi', target: 'ap' }), null);
    }
    assert.equal(document.getElementById('row').children.length, 0);
    assert.equal(capturedPasswordsEnabled('pin', { capturedPasswords: { pin: true } }), true);
    assert.equal(capturedPasswordsEnabled('signin', { capturedPasswords: { pin: true } }), false);
});

test('the button counts, and no value is in the page or the test state until the list opens', async () => {
    const { handle } = await setup();
    assert.equal(handle.element.type, 'button');
    assert.equal(handle.element.querySelector('.captured-pw-count').textContent, '(3)');
    assert.equal(handle.element.getAttribute('aria-label'), 'Captured passwords, 3 saved');
    assert.equal(hasValue(document.body.innerHTML), false);
    assert.equal(hasValue(JSON.stringify(handle.testState())), false);
    handle.open();
    assert.equal(hasValue(JSON.stringify(handle.testState())), false);
    for (const node of document.querySelectorAll('*')) {
        for (const attr of node.attributes) {
            if (attr.name !== 'data-value') assert.equal(hasValue(attr.value), false, attr.name);
        }
    }
    assert.equal(document.querySelector('.captured-pw-panel img'), null, 'labels are text');
    handle.close();
    assert.equal(panel(), null);
    assert.equal(hasValue(document.body.innerHTML), false);
});

test('rows show value, source and owner; own kind first, then the server order', async () => {
    const { handle } = await setup({ screen: 'signin', target: 'pc' });
    handle.open();
    assert.deepEqual(handle.testState().rows.map((r) => r.id), ['a', 'b', 'c']);
    assert.equal(rowNodes()[0].querySelector('.captured-pw-value').dataset.value, 'Kettle-Orbit-42');
    assert.equal(rowNodes()[0].textContent, 'CapturedAccount: Sam Example', 'the value is in no text');
    assert.equal(rowNodes()[2].querySelector('.captured-pw-meta').textContent, 'Wi-Fi: Desk note');
    handle.close();
    const wifi = await setup({ screen: 'wifi', target: 'ap' });
    assert.deepEqual(wifi.handle.testState().rows.map((r) => r.id), ['c', 'a', 'b']);
    const first = await setup({ first: (row) => row.id === 'b' });
    assert.deepEqual(first.handle.testState().rows.map((r) => r.id), ['b', 'a', 'c']);
});

test('the PIN screen lists only digits of the pad length', async () => {
    const rows = [...ROWS, { id: 'd', value: '12', source: 'found', where: 'n' }, { id: 'e', value: '48211', source: 'found', where: 'n' }];
    const { handle } = await setup({ screen: 'pin', pinLength: 4 }, { rows });
    assert.deepEqual(handle.testState().rows.map((r) => r.id), ['b']);
    assert.equal(handle.testState().count, 1);
});

test('a digits-only pad: "Codes you\'ve found", hidden at none, no letters or wrong lengths', async () => {
    const btn = (h) => h.element;
    // none at all
    const none = await setup({ screen: 'pin', pinLength: 4 }, { rows: [] });
    assert.equal(btn(none.handle).hidden, true);
    none.handle.open();
    assert.equal(panel(), null, 'a hidden button opens nothing');
    // wrong length only
    const short = await setup({ screen: 'pin', pinLength: 4 }, { rows: [{ id: 'd', value: '12', source: 'found', where: 'n' }, { id: 'e', value: '48211', source: 'found', where: 'n' }] });
    assert.equal(btn(short.handle).hidden, true);
    assert.equal(short.handle.testState().count, 0);
    // letters only
    const letters = await setup({ screen: 'pin', pinLength: 4 }, { rows: [{ id: 'f', value: 'ab12', source: 'found', where: 'n' }, { id: 'g', value: 'Kettle', source: 'captured', where: 'n' }] });
    assert.equal(btn(letters.handle).hidden, true);
    // a mix: only the four-digit code is listed and counted
    const mix = await setup({ screen: 'pin', pinLength: 4 }, { rows: [...ROWS, { id: 'h', value: '0042', source: 'captured', where: 'n' }, { id: 'i', value: '12a4', source: 'found', where: 'n' }] });
    const b = btn(mix.handle);
    assert.equal(b.hidden, false);
    assert.equal(b.style.display, '');
    assert.equal(b.querySelector('.captured-pw-label').textContent, "Codes you've found");
    assert.equal(b.querySelector('.captured-pw-count').textContent, '(2)');
    assert.equal(b.getAttribute('aria-label'), "Codes you've found, 2 saved");
    assert.deepEqual(mix.handle.testState().rows.map((r) => r.id).sort(), ['b', 'h']);
    mix.handle.open();
    assert.equal(panel().querySelector('.captured-pw-title').textContent, "Codes you've found");
    assert.equal(panel().querySelector('.captured-pw-close').getAttribute('aria-label'), "Close codes you've found");
    assert.equal(rowNodes().length, 2);
    assert.equal(document.body.textContent.includes('0042'), false, 'a code is never page text');
    mix.handle.close();
    // compact
    mix.handle.setCompact(true);
    assert.equal(b.querySelector('.captured-pw-label').textContent, 'Codes');
    // a refetch that finds none hides the button and closes the list
    mix.handle.open();
    mix.state.answer = { rows: [] };
    await mix.handle.refresh();
    assert.equal(b.hidden, true);
    assert.equal(panel(), null);
});

test('a pad or screen that takes letters keeps "Captured passwords" and its full list', async () => {
    const { handle } = await setup({ screen: 'password' });
    assert.equal(handle.element.hidden, false);
    assert.equal(handle.element.querySelector('.captured-pw-label').textContent, 'Captured passwords');
    assert.equal(handle.testState().count, 3);
    handle.open();
    assert.equal(panel().querySelector('.captured-pw-title').textContent, 'Captured passwords');
    assert.equal(panel().querySelector('.captured-pw-close').getAttribute('aria-label'), 'Close captured passwords');
    handle.close();
    const empty = await setup({ screen: 'password' }, { rows: [] });
    assert.equal(empty.handle.element.hidden, false, 'shown at none, as before');
});

test('the query carries the screen, target and route, and hints only when on', async () => {
    const urls = [];
    const ApiClient = { async get(url) { urls.push(url); return { rows: [] }; } };
    await loadCapturedPasswords({ screen: 'signin', target: 'pc 1', route: { foothold: 'f', relay: null } }, { ApiClient, stateSync: null });
    await loadCapturedPasswords({ screen: 'pin', target: 's', type: 'door', hints: true }, { ApiClient, stateSync: null });
    assert.deepEqual(urls, [
        '/captured_passwords?screen=signin&target=pc+1&foothold=f',
        '/captured_passwords?screen=pin&target=s&type=door&hints=1',
    ]);
    await assert.rejects(loadCapturedPasswords({ screen: 'pin' }, { ApiClient: { get: async () => ({}) }, stateSync: null }));
});

test('badge: words as well as colour, only with hints on, following the setting', async () => {
    window.bePasswordHints = false;
    const { handle, asked, state } = await setup({}, { rows: ROWS, available: true });
    const button = handle.element;
    assert.equal(button.querySelector('.captured-pw-badge').textContent, 'AVAILABLE');
    assert.equal(button.classList.contains('is-available'), false);
    assert.equal(button.classList.contains('has-hints'), false);
    const change = () => window.dispatchEvent(new window.CustomEvent('be:display-settings-changed'));
    window.bePasswordHints = true;
    change();
    await tick();
    assert.match(asked.at(-1), /hints=1/);
    assert.equal(button.classList.contains('is-available'), true);
    assert.equal(button.getAttribute('aria-label'), 'Captured passwords, 3 saved, one of them works here');
    assert.equal(handle.testState().available, true);
    state.answer = { rows: ROWS, available: false };
    await handle.refresh();
    assert.equal(button.classList.contains('is-available'), false);
    assert.equal(button.classList.contains('has-hints'), true, 'the badge keeps its space');
    state.answer = { rows: ROWS, available: true };
    await handle.refresh();
    window.bePasswordHints = false;
    change();
    assert.equal(button.classList.contains('is-available'), false);
    assert.equal(button.getAttribute('aria-label'), 'Captured passwords, 3 saved');
});

test('keyboard: focus goes in, stays in, Escape closes the list only and returns to the button', async () => {
    const { handle } = await setup();
    let reached = 0;
    const listener = () => { reached += 1; };
    document.addEventListener('keydown', listener);
    assert.equal(handle.handleEscapeKey(), false);
    handle.element.focus();
    key(handle.element, 'Enter');
    assert.equal(reached, 0, 'Enter on the button does not reach the screen');
    handle.element.click();
    assert.equal(panel().getAttribute('role'), 'dialog');
    assert.equal(panel().getAttribute('aria-modal'), 'true');
    assert.equal(document.activeElement, rowNodes()[0]);
    key(document.activeElement, 'ArrowDown');
    assert.equal(document.activeElement, rowNodes()[1]);
    key(document.activeElement, 'ArrowUp');
    key(document.activeElement, 'Tab', { shiftKey: true });
    assert.equal(document.activeElement.className, 'captured-pw-close');
    key(document.activeElement, 'Tab', { shiftKey: true });
    assert.equal(document.activeElement, rowNodes()[2]);
    key(document.activeElement, 'Tab');
    assert.equal(document.activeElement.className, 'captured-pw-close');
    key(document.activeElement, '7');
    key(document.activeElement, 'Escape');
    assert.equal(reached, 0);
    assert.equal(panel(), null);
    assert.equal(document.activeElement, handle.element);
    handle.open();
    assert.equal(handle.handleEscapeKey(), true);
    handle.open();
    panel().querySelector('.captured-pw-close').click();
    assert.equal(handle.isOpen(), false);
    assert.equal(document.activeElement, handle.element);
    document.removeEventListener('keydown', listener);
});

test('a pick hands over the value, closes, focuses Submit and fills nothing itself', async () => {
    const { handle, picks } = await setup();
    handle.open();
    assert.deepEqual(picks, []);
    rowNodes()[0].click();
    assert.deepEqual(picks, [['4821', { id: 'b', source: 'found', where: '<img src=x>', owner: '' }]]);
    assert.equal(panel(), null);
    assert.equal(document.activeElement.id, 'go');
    assert.equal(document.getElementById('field').value, '');
});

test('an ignored pick returns to the button, and a disabled button will not open', async () => {
    const { handle } = await setup({ onPick: () => false });
    handle.open();
    rowNodes()[0].click();
    assert.equal(document.activeElement, handle.element);
    handle.open();
    handle.setDisabled(true);
    assert.equal(panel(), null);
    handle.open();
    assert.equal(panel(), null);
    handle.setDisabled(false);
    handle.setCompact(true);
    assert.equal(handle.element.querySelector('.captured-pw-label').textContent, 'Captured');
    assert.equal(handle.element.getAttribute('aria-label'), 'Captured passwords, 3 saved');
});

test('loading, empty and failed states; a list open while loading fills in', async () => {
    document.body.innerHTML = '<div id="row"></div>';
    window.breakEscapeConfig = { gameId: 1, capturedPasswords: { text: true } };
    let answer;
    const slow = { get: () => new Promise((r) => { answer = r; }) };
    const handle = mountCapturedPasswordsButton(document.getElementById('row'), { screen: 'wifi', target: 'ap', deps: { ApiClient: slow, stateSync: null } });
    assert.equal(handle.element.querySelector('.captured-pw-count').textContent, '(…)');
    handle.open();
    assert.equal(document.querySelector('.captured-pw-note').textContent, 'Loading…');
    assert.equal(document.activeElement.className, 'captured-pw-close');
    await tick();
    answer({ rows: ROWS });
    await tick();
    assert.equal(document.activeElement, rowNodes()[0]);
    handle.destroy();

    const empty = await setup({}, { rows: [] });
    assert.equal(empty.handle.element.querySelector('.captured-pw-count').textContent, '(0)');
    empty.handle.open();
    assert.equal(document.querySelector('.captured-pw-note').textContent, 'None yet. Passwords you capture or find are listed here.');

    const failed = await setup({}, new Error('offline'));
    assert.equal(failed.handle.element.querySelector('.captured-pw-count').textContent, '(?)');
    failed.state.answer = new Error('still offline');
    failed.handle.open();
    await tick();
    assert.match(document.querySelector('.captured-pw-note').textContent, /Couldn't load your captured passwords/);
    failed.handle.close();
    failed.state.answer = { rows: ROWS };
    failed.handle.open();
    await tick();
    assert.equal(rowNodes().length, 3, 'opening again retries');
    failed.state.answer = new Error('offline');
    await failed.handle.refresh();
    assert.equal(failed.handle.testState().count, 3, 'a failed refetch keeps the list');
});

test('destroy, by call or signal, removes the button and panel and stops listening', async () => {
    const controller = new AbortController();
    const { handle, asked } = await setup({ signal: controller.signal });
    handle.open();
    const before = asked.length;
    controller.abort();
    assert.equal(panel(), null);
    assert.equal(document.querySelector('.captured-pw-btn'), null);
    window.bePasswordHints = true;
    window.dispatchEvent(new window.CustomEvent('be:display-settings-changed'));
    await tick();
    assert.equal(asked.length, before);
    window.bePasswordHints = false;
});

test('the stylesheet is linked, square-cornered and 2px', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/captured-passwords.css'), 'utf8');
    assert.doesNotMatch(css, /border-radius:(?!\s*0)/);
    assert.doesNotMatch(css, /border(-\w+)?:\s*(1|3)px/);
    assert.match(readFileSync(join(root, 'app/views/break_escape/games/show.html.erb'), 'utf8'), /css\/captured-passwords\.css/);
});
