// The bridge's press helpers must refuse a control a player cannot press. Their synthetic
// pointer events reach the handlers of a disabled button, which a real click never does, so a
// script could press "Cut the link" before the game allowed it and report a fault, or a pass,
// that no player could meet.
// Run with: node test/js/test-bridge-disabled-controls.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
// Copy list: minigames.js and its static imports (keep in step with its import lines)
const dir = mkdtempSync(join(tmpdir(), 'bridge-disabled-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'systems/test-bridge'), { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
for (const f of ['systems/test-bridge/minigames.js', 'systems/test-bridge/input.js', 'utils/display-dashes.js', 'utils/overlay-open.js']) {
    writeFileSync(join(dir, f), readFileSync(join(js, f), 'utf8'));
}
writeFileSync(join(dir, 'systems/test-bridge/state.js'), 'export const activeMinigameSummary = () => null;\n');
writeFileSync(join(dir, 'systems/test-bridge/log.js'), 'export const logAction = () => {};\n');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.PointerEvent = dom.window.PointerEvent || dom.window.MouseEvent;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;

const { minigameBridge } = await import(pathToFileURL(join(dir, 'systems/test-bridge/minigames.js')));
const { MinigameScene } = await import(pathToFileURL(join(js, 'minigames/framework/base-minigame.js')));

// Layout stand-in: everything not display:none has a size; the fixed X has no offsetParent.
const proto = window.HTMLElement.prototype;
Object.defineProperty(proto, 'offsetParent', {
    get() { return (this.id === 'minigame-close' || this.id.startsWith('fx')) ? null : this.parentNode; }, configurable: true
});
proto.getBoundingClientRect = function () {
    const shown = this.style.display !== 'none' && this.style.visibility !== 'hidden';
    return { width: shown ? 20 : 0, height: shown ? 20 : 0, left: 0, top: 0, right: 20, bottom: 20, x: 0, y: 0 };
};

const { disabledState } = await import(pathToFileURL(join(dir, 'systems/test-bridge/input.js')));

// jsdom has no innerText; the bridge matches labels on it.
if (!('innerText' in window.HTMLElement.prototype)) {
    Object.defineProperty(window.HTMLElement.prototype, 'innerText', { configurable: true, get() { return this.textContent; } });
}

let heard = [];
function open(html) {
    heard = [];
    document.body.innerHTML = '<div id="mg"></div>';
    const mg = new MinigameScene(document.getElementById('mg'), { title: 'Panel' });
    mg.init();
    const body = document.createElement('div');
    body.innerHTML = html;
    mg.container.appendChild(body);
    for (const type of ['pointerdown', 'mousedown', 'click']) {
        body.querySelectorAll('[id]').forEach((el) => el.addEventListener(type, () => heard.push(`${el.id}:${type}`)));
    }
    window.MinigameFramework = { currentMinigame: mg };
    return mg;
}
const refused = (res, by) => {
    assert.equal(res.ok, false, JSON.stringify(res));
    assert.equal(res.reason, 'button is disabled');
    assert.equal(res.disabledBy, by);
    assert.deepEqual(heard, [], 'no event of any kind reached the page');
};

const DISABLED = {
    'the disabled attribute': ['<button id="cut" disabled>Cut the link</button>', 'disabled'],
    'aria-disabled': ['<button id="cut" aria-disabled="true">Cut the link</button>', 'aria-disabled'],
    'a disabled fieldset': ['<fieldset disabled><button id="cut">Cut the link</button></fieldset>', 'disabled'],
    'an aria-disabled group': ['<div aria-disabled="true"><button id="cut">Cut the link</button></div>', 'aria-disabled']
};
for (const [name, [html, by]] of Object.entries(DISABLED)) {
    test(`clickText, clickControl and clickSelector refuse a button disabled by ${name}`, async () => {
        open(html);
        const res = await minigameBridge.clickText('Cut the link');
        refused(res, by);
        assert.equal(res.control, 'Cut the link');
        refused(await minigameBridge.clickText('cut the LINK', { exact: true }), by);
        refused(await minigameBridge.clickControl('Cut the link'), by);
        refused(await minigameBridge.clickSelector('#cut'), by);
    });
}

test('an enabled button is still pressed, aria-disabled="false" and an enabled fieldset included', async () => {
    for (const html of ['<button id="cut">Cut the link</button>', '<button id="cut" aria-disabled="false">Cut the link</button>',
        '<fieldset><button id="cut">Cut the link</button></fieldset>']) {
        for (const press of [() => minigameBridge.clickText('Cut'), () => minigameBridge.clickControl('Cut'), () => minigameBridge.clickSelector('#cut')]) {
            open(html);
            const res = await press();
            assert.equal(res.ok, true, JSON.stringify(res));
            assert.ok(heard.includes('cut:click'), html);
        }
    }
});

test('the picture inside a disabled button counts as the button', async () => {
    open('<button id="b" disabled><img id="icon"></button>');
    assert.equal(disabledState(document.getElementById('icon')), 'disabled');
    refused(await minigameBridge.clickSelector('#icon'), 'disabled');
});

test('a disabled first match is refused, not swapped for a later one', async () => {
    open('<button id="a" disabled>Send</button><button id="b">Send report</button>');
    refused(await minigameBridge.clickText('Send'), 'disabled');
});

test('allowGreyed presses an aria-disabled control, never a disabled one', async () => {
    open('<button id="grey" aria-disabled="true">Restore</button>');
    assert.equal((await minigameBridge.clickText('Restore', { allowGreyed: true })).ok, true);
    assert.ok(heard.includes('grey:click'));
    open('<button id="grey" disabled aria-disabled="true">Restore</button>');
    refused(await minigameBridge.clickText('Restore', { allowGreyed: true }), 'disabled');
    refused(await minigameBridge.clickControl('Restore', { allowGreyed: true }), 'disabled');
    refused(await minigameBridge.clickSelector('#grey', { allowGreyed: true }), 'disabled');
});

test('type with submit leaves a disabled submit button alone and names it', async () => {
    open('<input id="f"><button id="go" disabled>Submit</button>');
    const res = await minigameBridge.type(0, 'abc', { submit: true });
    assert.equal(res.submittedVia, 'enter');
    assert.equal(res.submitDisabled, 'Submit');
    assert.ok(!heard.some((h) => h.startsWith('go:')), heard.join());
    open('<input id="f"><button id="go">Submit</button>');
    const ok = await minigameBridge.type(0, 'abc', { submit: true });
    assert.equal(ok.submittedVia, 'button:Submit');
    assert.equal('submitDisabled' in ok, false);
});

test('take refuses a slot with nothing to take or open', async () => {
    open('<div class="container-content-slot" aria-disabled="true"><img id="mug" class="container-content-item" title="Mug"></div>');
    const res = await minigameBridge.take('mug');
    refused(res, 'aria-disabled');
    assert.equal(res.control, 'Mug');
});

test('only the helpers that take allowGreyed suggest it', async () => {
    open('<button id="cut" aria-disabled="true">Cut the link</button>');
    assert.match((await minigameBridge.clickText('Cut')).hint, /allowGreyed/);
    open('<div class="container-content-slot" aria-disabled="true"><img class="container-content-item" title="Mug"></div>');
    assert.doesNotMatch((await minigameBridge.take('mug')).hint, /allowGreyed/);
});

test('close refuses a greyed X with the reason', async () => {
    const mg = open('');
    const x = mg.container.querySelector('.minigame-close-button');
    assert.ok(x, 'the minigame has an X');
    x.setAttribute('aria-disabled', 'true');
    const res = await minigameBridge.close();
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'button is disabled');
});

test('pickFilter refuses a greyed category', async () => {
    open('<div class="lf-filter-category" aria-disabled="true">USER</div>');
    const res = await minigameBridge.pickFilter('USER');
    assert.equal(res.reason, 'button is disabled');
});
