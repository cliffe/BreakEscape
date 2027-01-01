// The M key for the hacking assistant (core/player.js, ui/mythos-button.js) and its tutorial step
// (systems/tutorial-manager.js). player.js's real setupKeyboardInput is lifted from its source.
// Run with: node test/js/mythos-key.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { mythosTmp } from './mythos-harness.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const { imp, root } = await mythosTmp();
const B = await imp('ui/mythos-button.js');
const src = (p) => readFileSync(join(root, p), 'utf8');
const playerSrc = src('core/player.js');
const grab = (re) => playerSrc.match(re)[0];

const dom = new JSDOM('<!doctype html><body><input id="i"></body>', { url: 'http://localhost/' });
const { window: w, window: { document } } = dom;
w.setInterval = () => 1;
w.clearInterval = () => {};
let modals = 0;
let paused = false;
new Function('openModalCount', 'window', 'document', 'paused', `
    let isKeyboardMoving = false;
    const keyboardInput = {};
    const console = { log() {} };
    ${grab(/function clearKeyboardMovement\(\) \{[\s\S]*?\n\}/)}
    ${grab(/const FOCUSABLE_CONTROL = [^\n]*\n[\s\S]*?\nfunction keysBelongToUi\(event\) \{[\s\S]*?\n\}/)}
    ${grab(/function setupKeyboardInput\(\) \{[\s\S]*?\n\}/).replace('if (keyboardPaused) {', 'if (paused()) {')}
    setupKeyboardInput();`)(() => modals, w, document, () => paused);

const press = (more = {}, target = document.body) => {
    const e = new w.KeyboardEvent('keydown', { key: 'm', bubbles: true, cancelable: true, ...more });
    target.dispatchEvent(e);
    return e;
};

test('no assistant: M does nothing and is not swallowed', () => {
    assert.equal(B.startMythosButton({ api: { mythosConfig: () => null }, doc: document, w }), null);
    assert.equal(press().defaultPrevented, false);
});

test('M switches it on and off, and is ignored where the other keys are', () => {
    const h = B.startMythosButton({ api: { mythosConfig: () => ({ name: 'Mythos', cry: '!', tokens: 5 }) }, doc: document, w });
    const armed = () => h.cast.armed();
    assert.equal(press().defaultPrevented, true);
    assert.equal(armed(), true);
    press({ key: 'M' });
    assert.equal(armed(), false);
    for (const more of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }]) press(more);
    press({}, document.getElementById('i'));
    w.MinigameFramework = { currentMinigame: {} }; press(); w.MinigameFramework = undefined;
    modals = 1; press(); modals = 0;
    paused = true; press(); paused = false;
    w.playerHealth = { isKO: () => true }; press(); w.playerHealth = undefined;
    w.getTutorialManager = () => ({ isPromptShowing: () => true }); press(); delete w.getTutorialManager;
    assert.equal(armed(), false);
    assert.equal(h.button.getAttribute('aria-keyshortcuts'), 'M');
    assert.equal(h.button.getAttribute('aria-label'), 'Mythos — M, 5 tokens left');
    h.destroy();
});

test('no keyboard: no key in the caption', () => {
    w.matchMedia = (q) => ({ matches: q === '(pointer: coarse)' });
    const h = B.startMythosButton({ api: { mythosConfig: () => ({ name: 'Mythos', cry: '!', tokens: 5 }) }, doc: document, w });
    assert.equal(h.button.getAttribute('aria-keyshortcuts'), null);
    assert.equal(h.button.getAttribute('aria-label'), 'Mythos, 5 tokens left');
    h.destroy();
    delete w.matchMedia;
});

// ---- the tutorial step ----

const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
globalThis.window = w;
globalThis.document = document;
globalThis.localStorage = w.localStorage;
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true });
const { TutorialManager } = await import(dataUrl(src('systems/tutorial-manager.js')
    .replace("'../ui/hud-lanes.js'", `'${dataUrl(src('ui/hud-lanes.js'))}'`)));

async function steps(width, assistant, extra = {}) {
    w.innerWidth = width;
    w.gameScenario = { ...extra, ...(assistant ? { networkView: { assistant } } : {}) };
    const t = new TutorialManager();
    await t.start(() => {});
    return t;
}
const titles = (t) => t.steps.map((s) => s.title);

for (const [mode, width] of [['keyboard', 1280], ['click/tap', 500]]) {
    test(`${mode}: a step after Combat Mode only with an assistant, completed by switching it on`, async () => {
        const without = await steps(width, null);
        assert.ok(!titles(without).includes('Mythos'));
        without.skip();
        const t = await steps(width, { name: 'Oracle' }, { objectives: [{}] });
        const at = titles(t).indexOf('Oracle');
        assert.equal(titles(t)[at - 1], 'Combat Mode');
        const step = t.steps[at];
        assert.equal(/\bM\b/.test(step.instruction + step.objective + step.short), mode === 'keyboard');
        assert.equal(step.checkComplete(), false);
        w.getTutorialManager = () => t;
        const h = B.startMythosButton({ api: { mythosConfig: () => ({ name: 'Oracle', cry: '!', tokens: 5 }) }, doc: document, w });
        h.button.click();   // on an earlier step: it must not use this step up
        h.button.click();
        assert.equal(step.checkComplete(), false);
        t.showStep(at);
        h.button.click();   // nothing in the room glows
        assert.equal(step.checkComplete(), true);
        h.destroy();
        t.skip();
    });
}

test('it is still there, and last, where attacks are off', async () => {
    const t = await steps(1280, true, { disableAttacks: true });
    assert.equal(titles(t).at(-1), 'Mythos');
    t.showStep(t.steps.length - 1);
    t.nextStep();
    assert.equal(t.active, false);
});
