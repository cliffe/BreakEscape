// A password lock on a phone held sideways: the on-screen keyboard leaves about 70px of the page, so
// Submit moves onto the field's own row while it is up (bindKeyboardRow, .soft-keyboard-open). The real
// password-minigame.js runs against jsdom with a made-up visual viewport; the layout itself is
// measured on a real soft keyboard, not here.
// Run with: node test/js/password-keyboard-row.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const dir = mkdtempSync(join(tmpdir(), 'password-kb-row-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(pub, 'js', rel), 'utf8'));
put('config.js', 'export const ASSETS_PATH = "/break_escape/assets";\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
[
    'utils/escape-html.js', 'utils/scroll-cue.js', 'utils/lock-scope-refusal.js', 'utils/dispense-on-unlock.js',
    'minigames/container/container-item-image.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js',
    'utils/npc-headshot.js', 'utils/display-dashes.js', 'minigames/framework/base-minigame.js',
    'utils/remote-host-text.js', 'minigames/password/password-minigame.js'
].forEach(copy);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { PasswordMinigame } = await import(pathToFileURL(join(dir, 'minigames/password/password-minigame.js')));

let vv, seen;
const frame = () => new Promise((r) => window.requestAnimationFrame(() => r()));
function open({ touch = true, points = 0, type = 'safe', height = 308 } = {}) {
    document.body.innerHTML = '<div id="mg"></div>';
    vv = new window.EventTarget();
    Object.assign(vv, { height, width: 866, scale: 1, offsetTop: 0 });
    window.visualViewport = vv;
    window.innerHeight = height;
    Object.defineProperty(window.navigator, 'maxTouchPoints', { value: points, configurable: true });
    window.matchMedia = (q) => ({ matches: touch && q === '(any-pointer: coarse)', addEventListener() {}, removeEventListener() {} });
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.playUISound = () => {};
    seen = [];
    window.HTMLElement.prototype.scrollIntoView = function () { seen.push(this.id); };
    const mg = new PasswordMinigame(document.getElementById('mg'), {
        title: 'Test box', requiresKeyboardInput: true, showHint: true, passwordHint: 'Made up.', maxAttempts: 3,
        lockable: { name: 'Test box', scenarioData: { type, name: 'Test box' }, texture: { key: type } }
    });
    window.MinigameFramework.currentMinigame = mg;
    mg.init();
    mg.start();
    mg.passwordField.focus();
    return mg;
}
const visible = (h) => { vv.height = h; vv.dispatchEvent(new window.Event('resize')); };
const row = () => document.querySelector('.soft-keyboard-open');

for (const type of ['safe', 'pc']) {
    test(`${type}: sideways with the keyboard up, one row holds the field, Submit and the message`, () => {
        const mg = open({ type });
        assert.equal(row(), null, 'no keyboard: the screen is as it was');
        visible(71);
        assert.ok(row(), 'the keyboard is up');
        const kids = [...row().children];
        assert.ok(kids.some((k) => k.matches('.password-input-container') && k.contains(mg.passwordField)));
        assert.ok(kids.some((k) => k.matches('.hint-controls') && k.contains(mg.submitBtn)));
        assert.ok(kids.includes(mg.passwordMessageEl));
        visible(308);
        assert.equal(row(), null, 'the keyboard is down: back as it was');
    });
}

test('an upright phone with its keyboard up has room for both and does not change', () => {
    open({ height: 786 });
    visible(426);
    assert.equal(row(), null);
});

test('upright, Submit and the field are brought into view when the keyboard opens and after a wrong answer', async () => {
    const mg = open({ height: 786 });
    await frame();
    seen.length = 0;
    visible(426);
    await frame();
    assert.deepEqual(seen, ['submit-password', 'password-field']);
    seen.length = 0;
    mg.showScreenMessage('Incorrect password. 2 attempts remaining.');
    await frame();
    assert.deepEqual(seen.slice(-3), ['password-message', 'submit-password', 'password-field']);
    assert.equal(row(), null);
});

test('with no keyboard up nothing is scrolled', async () => {
    open({ touch: false, height: 786 });
    await frame();
    seen.length = 0;
    visible(780);
    await frame();
    assert.deepEqual(seen, []);
});

test('with no touch screen nothing changes, however short the window', () => {
    open({ touch: false });
    window.innerHeight = 71;
    visible(71);
    assert.equal(row(), null);
});

test('a phone whose browser reports no coarse pointer still counts: most of the page is covered', () => {
    open({ touch: false });
    visible(71);
    assert.ok(row());
});

test('a browser that shrinks the page itself for the keyboard counts on a touch screen', () => {
    open();
    window.innerHeight = 71;
    visible(71);
    assert.ok(row());
});

test('the same with no coarse pointer reported, when the browser counts touch points', () => {
    open({ touch: false, points: 5 });
    window.innerHeight = 71;
    visible(71);
    assert.ok(row());
});

test('without the focus in the field a short view changes nothing', () => {
    const mg = open();
    mg.passwordField.blur();
    visible(71);
    assert.equal(row(), null);
});

test('the keyboard closing while the page is zoomed still puts the layout back', () => {
    open();
    visible(71);
    assert.ok(row());
    vv.scale = 2;
    visible(154);
    assert.equal(row(), null);
});

test('a pinch-zoom is not a keyboard', async () => {
    open();
    await frame();
    seen.length = 0;
    vv.scale = 3;
    visible(100);
    await frame();
    assert.equal(row(), null);
    assert.deepEqual(seen, [], 'and nothing is scrolled under a zoomed player');
});

test('a tap on Submit takes the focus first and still finds Submit where it was', () => {
    const mg = open();
    visible(71);
    mg.passwordField.blur();
    visible(120);
    assert.ok(row(), 'still in place while the keyboard slides down');
    visible(308);
    assert.equal(row(), null);
});

test('a message is brought into view, and the field after it so the field wins', async () => {
    const mg = open();
    visible(71);
    await frame();
    seen.length = 0;
    mg.showScreenMessage('Incorrect password. 2 attempts remaining.');
    await frame();
    assert.deepEqual(seen.slice(-3), ['password-message', 'submit-password', 'password-field']);
});

test('Enter on the keyboard submits once', () => {
    const mg = open();
    visible(71);
    let sent = 0;
    mg.submitPassword = () => { sent++; };
    mg.passwordField.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    assert.equal(sent, 1);
});

test('the row styles: Submit beside the field, the message directly above', () => {
    const css = readFileSync(join(pub, 'css/password-minigame.css'), 'utf8');
    const rule = (sel) => { const i = css.indexOf(`${sel} {`); assert.ok(i >= 0, sel); return css.slice(i, css.indexOf('}', i)); };
    // two classes, to beat the PC card's own column (.pc-screen-area .pc-lock-panel)
    assert.match(rule('\n.password-minigame-area .soft-keyboard-open'), /flex-flow: row wrap/);
    assert.match(rule('.soft-keyboard-open > .password-input-container'), /order: 0;\s*flex: 1 1 0;/);
    assert.match(rule('.soft-keyboard-open > .hint-controls'), /order: 0;\s*flex: 0 0 auto;/);
    assert.match(rule('.password-minigame-area .soft-keyboard-open > .password-message'), /order: -1;/);
    assert.match(rule('.password-minigame-area .soft-keyboard-open .submit-btn'), /height: 40px;/);
});
