// Casebook steps: the strip and the toast / clue card never cover the highlighted target. Boxes are
// stubbed at the two phone sizes (667x375, 844x390) with the target at the top, bottom and middle.
// Run with: node test/js/tutorial-casebook-placement.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (iPhone)' }, configurable: true, writable: true });
win.matchMedia = () => ({ matches: false });
const size = (w, h) => {
    Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
};

const { TutorialManager } = await import(dataUrl(readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8')
    .split("'../ui/hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const STRIP_H = 56;
const CARD_H = 60;

/** A manager with the strip drawn; the panel's and card's boxes follow where the code puts them. */
function setup(w, h, targetBox, { over = false, card = false } = {}) {
    size(w, h);
    document.body.innerHTML = '';
    win.tutorialCasebook = { inTutorialScene: () => over };
    const t = new TutorialManager();
    t.createTutorialOverlay();
    t.active = true;
    const overlay = t.tutorialOverlay;
    const panel = overlay.querySelector('.tutorial-panel');
    const strip = () => (overlay.dataset.place === 'bottom' ? rect(13, h - 4 - STRIP_H, w - 26, STRIP_H) : rect(13, 4, w - 26, STRIP_H));
    panel.getBoundingClientRect = strip;
    const target = document.body.appendChild(document.createElement('button'));
    target.getBoundingClientRect = () => targetBox;
    let cards = null;
    if (card) {
        const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'notification-container' }));
        cards = () => rect(60, el.classList.contains('tutorial-card-moved')
            ? parseFloat(el.style.getPropertyValue('--tutorial-card-top')) : 8, w - 120, CARD_H);
        el.getBoundingClientRect = cards;
    }
    const step = { casebookStep: 'review', target: () => target };
    const tick = () => { t.updateCasebookLayer(step); t.updateHighlight(step); };
    return { t, overlay, strip, target, cards, tick };
}

for (const [w, h] of [[667, 375], [844, 390]]) {
    const places = { top: rect(w - 70, 10, 48, 48), bottom: rect(w - 70, h - 56, 48, 48), middle: rect(w / 2, h / 2 - 20, 48, 40) };
    for (const [where, box] of Object.entries(places)) {
        for (const over of [false, true]) {
            test(`${w}x${h}, target at the ${where}, ${over ? 'over a scene' : 'in the room'}: strip and card stay off it`, () => {
                const s = setup(w, h, box, { over, card: true });
                for (let i = 0; i < 4; i++) {
                    s.tick();
                    assert.ok(!overlap(s.strip(), box), `strip on the target (${s.overlay.dataset.place}, tick ${i})`);
                    assert.ok(!overlap(s.cards(), box), `card on the target (tick ${i})`);
                    assert.ok(!overlap(s.cards(), s.strip()), `card on the strip (tick ${i})`);
                    assert.ok(s.cards().top >= 0 && s.cards().bottom <= h);
                }
                // The usual end unless the target is there
                const want = where === 'top' ? 'bottom' : where === 'bottom' ? 'top' : (over ? 'bottom' : 'top');
                assert.equal(s.overlay.dataset.place, want);
                s.t.removeKeyHandler();
            });
        }
    }
}

test('568x320: a strip that covers the target at both ends stays at the usual end, and moves once the target does', () => {
    const s = setup(568, 320, rect(202, 232, 68, 68));
    const panel = s.overlay.querySelector('.tutorial-panel');
    // The top end is below the top bar, so the foot's gap says nothing about it
    panel.getBoundingClientRect = () => (s.overlay.dataset.place === 'bottom' ? rect(13, 179, 542, 137) : rect(13, 112, 542, 137));
    const seen = [];
    for (let i = 0; i < 8; i++) { s.tick(); seen.push(s.overlay.dataset.place); }
    assert.deepEqual(seen.slice(2), Array(6).fill('top'));
    s.target.getBoundingClientRect = () => rect(202, 20, 68, 68);
    for (let i = 0; i < 3; i++) { s.tick(); assert.equal(s.overlay.dataset.place, 'top'); }
    s.t.removeKeyHandler();
});

test('opening the casebook: the strip takes the foot, not dodging the tray button now behind the scene', () => {
    let over = false;
    const s = setup(1366, 768, rect(600, 700, 64, 64));
    win.tutorialCasebook = { inTutorialScene: () => over };
    const step = { casebookStep: 'review', target: () => (over ? null : s.target) };
    const tick = () => { s.t.updateCasebookLayer(step); s.t.updateHighlight(step); };
    tick(); tick();
    over = true;
    for (let i = 0; i < 3; i++) { tick(); assert.equal(s.overlay.dataset.place, 'bottom', `tick ${i}`); }
    s.t.removeKeyHandler();
});

test('a card clear of both is left where the HUD put it; the run\'s end releases a moved one', () => {
    const s = setup(844, 390, rect(400, 180, 40, 40), { over: true, card: true });
    s.tick();
    const el = document.getElementById('notification-container');
    assert.ok(!el.classList.contains('tutorial-card-moved'));
    s.target.getBoundingClientRect = () => rect(400, 20, 40, 40);
    s.tick();
    assert.ok(el.classList.contains('tutorial-card-moved'));
    s.t.endCasebookSteps();
    assert.ok(!el.classList.contains('tutorial-card-moved'));
    s.t.removeKeyHandler();
});

test('over a scene the strip hides while a dialog or the key sheet is open in it, then returns', () => {
    const s = setup(667, 375, rect(300, 150, 48, 48), { over: true });
    const scene = document.body.appendChild(document.createElement('div'));
    win.MinigameFramework = { currentMinigame: { container: scene } };
    for (const html of ['<div class="ded-confirm-wrap"></div>', '<section role="dialog"></section>',
        '<div class="ded-icons ded-narrow"><section class="ded-key is-open"></section></div>',
        // a clue's card: the book view's, then the icon view's
        '<div class="ded-cluetip"></div>', '<div class="ded-tilepop"></div>']) {
        scene.innerHTML = html;
        s.tick();
        assert.equal(s.overlay.style.visibility, 'hidden', html);
        scene.innerHTML = '';
        s.tick();
        assert.equal(s.overlay.style.visibility, '');
    }
    scene.innerHTML = '<div class="ded-icons"><section class="ded-key is-open"></section></div>';
    s.tick();
    assert.equal(s.overlay.style.visibility, '', 'a wide board\'s key is part of the page');
    scene.innerHTML = '<div class="ded-cluetip" hidden></div>';
    s.tick();
    assert.equal(s.overlay.style.visibility, '', 'a closed clue card stays in the page, hidden');
    delete win.MinigameFramework;
    s.t.removeKeyHandler();
});

// Boxes measured on the live game (live2/phone shots) with a basics strip over the open casebook
const MEASURED = [
    { w: 667, h: 375, strip: rect(16, 6, 634, 120), x: rect(615, 19, 27, 27), clash: true },
    { w: 844, h: 390, strip: rect(103, 6, 637, 84), x: rect(774, 36, 27, 27), clash: false }
];

for (const m of MEASURED) {
    test(`${m.w}x${m.h}: a basics step waits while the casebook, laptop or a dialog is open`, async () => {
        size(m.w, m.h);
        document.body.innerHTML = '';
        assert.equal(overlap(m.strip, m.x), m.clash, 'the measured fault');
        const open = (scene) => { win.MinigameFramework = { currentMinigame: scene }; };
        const casebookScene = { _sceneType: 'intel-board' };
        win.tutorialCasebook = { inTutorialScene: () => !!win.MinigameFramework?.currentMinigame };
        const t = new TutorialManager();
        t.createTutorialOverlay();
        t.active = true;
        const overlay = t.tutorialOverlay;
        overlay.querySelector('.tutorial-panel').getBoundingClientRect = () => m.strip;
        t.steps = [
            { title: 'Movement', instruction: '', objective: '', checkComplete: () => false },
            { title: 'Running', instruction: '', objective: '', checkComplete: () => false }
        ];
        t.casebookRun = true;   // a run in a scenario with the casebook setting (start sets it)
        const tick = () => new Promise((r) => setTimeout(r, 250));
        const shown = () => overlay.style.visibility !== 'hidden';
        try {
            open(casebookScene);   // Continue was pressed over the casebook
            t.showStep(0);
            assert.equal(shown(), false, 'never starts over it');
            t.stepReady = true;
            t.onKeyDown({ key: 'Enter', preventDefault() {} });
            assert.equal(t.currentStep, 0, 'Enter does nothing while it waits');
            open(null);
            await tick();
            assert.equal(shown(), true, 'starts once it is closed');
            for (const scene of [casebookScene, { _sceneType: 'container' }]) {
                open(scene);
                await tick();
                assert.equal(shown(), false, `${scene._sceneType} opened during the step`);
                open(null);
                await tick();
                assert.equal(shown(), true);
            }
            const dialog = document.body.appendChild(document.createElement('div'));
            dialog.className = 'game-confirm-overlay';
            await tick();
            assert.equal(shown(), false, 'a dialog');
            dialog.remove();
            await tick();
            assert.equal(shown(), true);
        } finally {
            t.active = false;
            open(null);
        }
    });
}
