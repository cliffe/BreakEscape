// The "Captured passwords" button on the PIN pad: only where the mission says a PIN can be found, a pick puts the
// digits on the display and sends nothing, and a locked pad has it off. All codes here are made up.
// Run with: node test/js/pin-captured-passwords.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug', 'error']) console[k] = () => {};
const pub = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const root = mkdtempSync(join(tmpdir(), 'pin-captured-'));
cpSync(join(pub, 'js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const { window } = dom;
const { document } = window;
globalThis.window = window;
globalThis.document = document;
window.matchMedia = () => ({ matches: false });
const sent = [];
const asked = [];
window.ApiClient = {
    async get(url) {
        asked.push(url);
        return { rows: [
            { id: 'a', value: '4821', source: 'found', where: 'Desk card' },
            { id: 'b', value: '48210', source: 'found', where: 'Too long' },
            { id: 'c', value: 'gnome', source: 'wifi', where: 'Note' }
        ] };
    },
    async unlock(type, id, code) { sent.push(code); throw Object.assign(new Error('422'), { status: 422, body: {} }); }
};
window.breakEscapeConfig = { gameId: 1 };
// jsdom has no innerText, which the test state reads: textContent stands in
Object.defineProperty(window.HTMLElement.prototype, 'innerText', { configurable: true, get() { return this.textContent; } });
const { PinMinigame } = await import(pathToFileURL(join(root, 'js/minigames/pin/pin-minigame.js')).href);

const tick = () => new Promise((r) => setTimeout(r, 0));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (node, k) => node.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

async function open({ flag = true, ...params } = {}) {
    document.body.innerHTML = '<div id="c"></div>';
    window.breakEscapeConfig = { gameId: 1, capturedPasswords: flag ? { pin: true, text: true } : { text: true } };
    sent.length = 0;
    asked.length = 0;
    const pin = new PinMinigame(document.getElementById('c'), {
        type: 'object', lockable: { scenarioData: { id: 'safe' } }, pinLength: 4, ...params
    });
    pin.init();
    pin.start();
    await pin.capturedReady;
    await tick();
    return pin;
}
const button = () => document.querySelector('.captured-pw-btn');
const rows = () => [...document.querySelectorAll('.captured-pw-row')];

test('no row, button or request where no PIN can be found', async () => {
    const pin = await open({ flag: false });
    assert.equal(button(), null);
    assert.equal(document.querySelector('.pin-minigame-captured-row'), null);
    assert.equal(asked.length, 0);
    assert.equal('capturedPasswords' in pin.getTestState(), false);
    assert.equal(pin.handleEscapeKey(), false);
    pin.cleanup();
});

test('the button sits above the keys and asks for this lock, listing only codes of the right length', async () => {
    const pin = await open();
    const row = button().parentNode;
    assert.equal(row.className, 'pin-minigame-captured-row');
    assert.ok(row.compareDocumentPosition(pin.keypadElement) & window.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.match(asked[0], /screen=pin&target=safe&type=object/);
    button().click();
    assert.equal(rows().length, 1);
    assert.ok(JSON.stringify(pin.getTestState()).includes('Desk card'), 'the state does read the open list');
    assert.ok(!JSON.stringify(pin.getTestState()).includes('4821'), 'and no code in it');
    pin.captured.close();
    assert.ok(!JSON.stringify(pin.getTestState()).includes('4821'));
    pin.cleanup();
    assert.equal(button(), null);
    assert.equal(document.querySelector('.captured-pw-panel'), null);
});

test('a pick fills the display, focuses ENTER and sends nothing; ENTER sends it', async () => {
    const pin = await open();
    pin.handleNumberInput('9');
    pin.showPinMessage('Wrong PIN.', 'wrong');
    button().click();
    rows()[0].click();
    assert.equal(pin.currentInput, '4821');
    assert.equal(pin.displayElement.textContent, '4821');
    assert.equal(pin.messageLineElement.textContent, '');
    assert.equal(document.activeElement, pin.enterButtonElement);
    await wait(350);
    assert.deepEqual(sent, []);
    pin.enterButtonElement.click();
    await wait(10);
    assert.deepEqual(sent, ['4821']);
    pin.cleanup();
});

test('a timed submit left by typed digits does not send a picked code', async () => {
    const pin = await open();
    for (const d of '1111') pin.handleNumberInput(d);
    button().click();
    rows()[0].click();
    await wait(350);
    assert.deepEqual(sent, []);
    pin.cleanup();
});

test('a pick is ignored while a check is pending', async () => {
    const pin = await open();
    pin.checkPending = true;
    button().click();
    rows()[0].click();
    assert.equal(pin.currentInput, '');
    assert.equal(document.activeElement, button());
    pin.cleanup();
});

test('while the list is open the pad takes no keys, and Esc closes the list first', async () => {
    const pin = await open();
    button().click();
    key(document.body, '5');
    key(document.body, 'Enter');
    assert.equal(pin.currentInput, '');
    assert.equal(pin.handleEscapeKey(), true);
    assert.equal(document.querySelector('.captured-pw-panel'), null);
    assert.equal(pin.handleEscapeKey(), false);
    key(document.body, '5');
    assert.equal(pin.currentInput, '5');
    pin.cleanup();
});

test('the button is off while a code is checked, on again after a wrong one, off after the right one', async () => {
    const pin = await open();
    const real = window.ApiClient.unlock;
    for (const [success, offAfter] of [[false, false], [true, true]]) {
        let answer;
        window.ApiClient.unlock = () => new Promise((r) => { answer = r; });
        pin.currentInput = '4821';
        const sending = pin.handleEnter();
        await tick();
        assert.equal(button().disabled, true, 'off during the check');
        answer({ success });
        await sending;
        assert.equal(button().disabled, offAfter);
    }
    window.ApiClient.unlock = real;
    pin.cleanup();
});

test('a lockout closes the list and turns the button off', async () => {
    const pin = await open({ maxAttempts: 1 });
    pin.currentInput = '0000';
    button().click();
    await pin.handleEnter();
    assert.equal(pin.isLocked, true);
    assert.equal(document.querySelector('.captured-pw-panel'), null);
    assert.equal(button().disabled, true);
    pin.cleanup();
});

test('closing the pad before the module arrives leaves no button', async () => {
    document.body.innerHTML = '<div id="c"></div>';
    window.breakEscapeConfig = { gameId: 1, capturedPasswords: { pin: true } };
    const pin = new PinMinigame(document.getElementById('c'), { type: 'object', lockable: { scenarioData: { id: 'safe' } } });
    pin.init();
    pin.cleanup();
    await pin.capturedReady;
    assert.equal(button(), null);
});

test('the row holds the button\'s height', () => {
    const css = readFileSync(join(pub, 'css/pin.css'), 'utf8');
    assert.match(css, /\n\.pin-minigame-captured-row \{[^}]*min-height: 44px;/);
});

// jsdom lays nothing out, so the boxes are given: the shell is the window, the pad's frame a box inside it
const box = (node, left, top, width, height) => {
    node.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height });
};
const placed = (panel) => ['left', 'top', 'width', 'height'].map(k => panel.style[k]);

test('the list covers the pad\'s frame, not the window, and follows a scrolled or resized shell', async () => {
    const pin = await open();
    box(pin.container, 0, 0, 1280, 720);
    box(pin.gameContainer, 340, 60, 600, 600);
    box(pin.keypadElement, 490, 250, 300, 300);   // upright: the keys are in the middle
    button().click();
    const panel = document.querySelector('.captured-pw-panel');
    assert.equal(panel.parentNode, pin.container, 'in the shell, so it moves with the shell\'s scroll');
    assert.deepEqual(placed(panel), ['340px', '60px', '600px', '600px']);
    // A shell already scrolled when the list opens: the frame is higher on screen, the same place in the shell
    pin.captured.close();
    let scrolled = 40;   // jsdom keeps no scroll of its own
    Object.defineProperty(pin.container, 'scrollTop', { get: () => scrolled, configurable: true });
    box(pin.gameContainer, 340, 20, 600, 600);
    button().click();
    assert.equal(document.querySelector('.captured-pw-panel').style.top, '60px');
    scrolled = 0;
    box(pin.gameContainer, 100, 10, 400, 500);
    box(pin.keypadElement, 150, 200, 300, 300);
    window.dispatchEvent(new window.Event('resize'));
    assert.deepEqual(placed(document.querySelector('.captured-pw-panel')), ['100px', '10px', '400px', '500px']);
    pin.cleanup();
});

test('sideways, the list stops short of the keys\' column', async () => {
    const pin = await open();
    box(pin.container, 0, 0, 844, 390);
    box(pin.gameContainer, 122, 12, 600, 366);
    box(pin.keypadElement, 430, 80, 260, 250);
    button().click();
    assert.deepEqual(placed(document.querySelector('.captured-pw-panel')), ['122px', '12px', '308px', '366px']);
    pin.cleanup();
});

test('the list is stacked above the pad\'s X', () => {
    const z = (file, selector) => Number(readFileSync(join(pub, file), 'utf8')
        .split(`\n${selector} {`)[1]?.split('}')[0].match(/z-index:\s*(\d+)/)?.[1]);
    assert.ok(z('css/captured-passwords.css', '.minigame-container > .captured-pw-panel')
        > z('css/minigames-framework.css', '.minigame-close-button'));
});
