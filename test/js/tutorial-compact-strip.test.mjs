// BL1: on a phone the tutorial panel was 736x346 of an 844x390 screen and took the taps it asked
// for (step 1: tap the ground; step 3: tap an object). On hud-lanes' compact layout it
// is now a strip at one edge: the step and one short line, Continue and Skip at 44px. The top edge
// keeps the inventory and combat buttons clear; the Objectives step goes to the foot, clear of the
// panel. Desktop keeps the full panel.
// Run with: node test/js/tutorial-compact-strip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = readFileSync(join(here, '../../public/break_escape/css/tutorial.css'), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.confirm = () => true;
win.gameState = { globalVariables: {} };
const setUA = (ua) => Object.defineProperty(globalThis, 'navigator', { value: { userAgent: ua }, configurable: true, writable: true });
const setSize = (w, h) => {
    Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
};
// Hold the completion poll: these tests look at layout, not progress
globalThis.setInterval = () => 0;
globalThis.clearInterval = () => {};

const { TutorialManager } = await import(dataUrl(readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8')
    .split("'../ui/hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));

const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1';
const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36';

function start({ w, h, ua = PHONE_UA, objectives = false }) {
    document.body.innerHTML = '';
    setUA(ua);
    setSize(w, h);
    win.matchMedia = () => ({ matches: false });
    win.gameScenario = objectives ? { objectives: [{ aimId: 'a' }] } : {};
    win.objectivesPanel = null;
    const t = new TutorialManager();
    t.start(() => {});
    return { t, overlay: document.querySelector('.tutorial-overlay') };
}
const shortText = (o) => o.querySelector('.tutorial-short').textContent;

test('a landscape phone (844x390) gets the strip at the top edge, with one short line', () => {
    const { t, overlay } = start({ w: 844, h: 390 });
    assert.ok(overlay.classList.contains('tutorial-compact'));
    assert.equal(overlay.dataset.place, 'top');
    assert.equal(shortText(overlay), 'Tap the ground to walk there.');
    t.skip();
});

test('a portrait phone (390x844) gets the strip too', () => {
    const { t, overlay } = start({ w: 390, h: 844 });
    assert.ok(overlay.classList.contains('tutorial-compact'));
    t.skip();
});

test('desktop (1280x800) gets the strip too, so the panel never covers the player', () => {
    const { t, overlay } = start({ w: 1280, h: 800, ua: DESKTOP_UA });
    assert.ok(overlay.classList.contains('tutorial-compact'));
    const combat = t.steps.find(s => s.title === 'Combat Mode');
    assert.doesNotMatch(combat.instruction + combat.short, /touch|tap|button/i);
    t.skip();
});

test('every step has a short line that is not the objective again, and fits two strip lines', () => {
    for (const opts of [{ w: 844, h: 390 }, { w: 844, h: 390, ua: DESKTOP_UA, objectives: true }]) {
        const { t, overlay } = start(opts);
        assert.ok(t.steps.length >= 4);
        t.steps.forEach((step, i) => {
            t.showStep(i);
            assert.ok(step.short, `${step.title} has a short line`);
            assert.notEqual(step.short, step.objective);
            assert.ok(step.short.length <= 64, `${step.title}: "${step.short}" is short`);
            assert.equal(shortText(overlay), step.short);
        });
        t.skip();
    }
});

test('inventory and combat steps keep the strip at the top, clear of the bottom HUD; Objectives goes to the foot', () => {
    const { t, overlay } = start({ w: 844, h: 390, ua: DESKTOP_UA, objectives: true });
    const at = (title) => { t.showStep(t.steps.findIndex(s => s.title === title)); return overlay.dataset.place; };
    assert.equal(at('Inventory'), 'top');
    assert.equal(at('Combat Mode'), 'top');
    assert.equal(at('Objectives'), 'bottom');
    t.skip();
});

test('turning the phone or resizing the window keeps the strip; skip drops the listener', () => {
    const { t, overlay } = start({ w: 1280, h: 800, ua: DESKTOP_UA });
    setSize(844, 390);
    win.dispatchEvent(new win.Event('resize'));
    assert.ok(overlay.classList.contains('tutorial-compact'));
    setSize(1280, 800);
    win.dispatchEvent(new win.Event('resize'));
    assert.ok(overlay.classList.contains('tutorial-compact'));
    t.skip();
    assert.equal(t.resizeHandler, null);
});

test('the ready cue still shows in the strip, in place of the short line', () => {
    const { t, overlay } = start({ w: 844, h: 390 });
    const next = overlay.querySelector('.tutorial-next');
    next.style.display = 'inline-block';
    t.setStepReady(next);
    assert.equal(overlay.querySelector('.tutorial-ready').textContent, 'Done. Tap Continue.');
    assert.ok(next.classList.contains('tutorial-next-ready'));
    assert.match(css, /\.tutorial-compact \.tutorial-panel:has\(\.tutorial-ready:not\(:empty\)\) \.tutorial-short\s*\{\s*display:\s*none/);
    t.skip();
});

// ---- CSS
const rule = (sel) => {
    const i = css.indexOf(sel + ' {');
    assert.ok(i >= 0, `rule ${sel}`);
    return css.slice(i, css.indexOf('}', i));
};

test('CSS: the strip sits at an edge, never scrolls, and hides the long text', () => {
    const p = rule('.tutorial-overlay.tutorial-compact .tutorial-panel');
    assert.match(p, /top:\s*calc\(4px \+ var\(--tutorial-top-clear, 0px\)\)/);
    assert.match(p, /max-height:\s*none/);
    assert.match(p, /overflow:\s*visible/);
    // 426px wide on a 390px phone when the frame and padding were added to the width
    assert.match(p, /box-sizing:\s*border-box/);
    assert.match(p, /background-color:\s*var\(--ui-surface-opaque/);
    // one upright-phone layout: a second, wider media rule used to win and squeeze the line beside the buttons
    assert.match(css, /@media \(max-width: 600px\) \{\s*\.tutorial-overlay\.tutorial-compact \.tutorial-panel \{\s*grid-template-areas:\s*"prog  next  skip"\s*"short short short"/);
    assert.equal((css.match(/grid-template-areas:/g) || []).length, 6);
    // a computer: the bottom left corner, above the tray, clear of the player in the middle
    assert.match(css, /@media \(min-width: 1001px\) and \(min-height: 561px\) \{\s*\.tutorial-overlay\.tutorial-compact:not\(\.tutorial-over-minigame\) \.tutorial-panel \{\s*top: auto;\s*bottom: 112px;\s*left: 8px;/);
    // the caption at the bottom centre moves right of that box, which hid its first words
    assert.match(css, /:not\(\.tutorial-over-minigame\) \.tutorial-panel\) #hud-info-label \{\s*left: calc\(\(568px \+ 100vw/);
    assert.match(css, /\.tutorial-skip-rest \{ display: none; \}/);
    assert.match(css, /\.tutorial-progress \{ white-space: nowrap; \}/);
    assert.match(rule('.tutorial-overlay.tutorial-compact[data-place="bottom"] .tutorial-panel'), /bottom:\s*4px/);
    assert.match(css, /\.tutorial-compact \.tutorial-title,\s*\n\s*\.tutorial-overlay\.tutorial-compact \.tutorial-instruction,\s*\n\s*\.tutorial-overlay\.tutorial-compact \.tutorial-objective\s*\{\s*display:\s*none/);
});

test('CSS: a sideways phone in the room has a narrow box at the left edge, toasts and caption right of it', () => {
    const at = css.indexOf('@media (min-height: 341px) and (max-height: 560px) and (orientation: landscape)');
    assert.ok(at >= 0);
    const block = css.slice(at, css.indexOf('/* Casebook steps', at));
    // never over a minigame, never the strip at the foot
    const scope = '.tutorial-overlay.tutorial-compact:not(.tutorial-over-minigame):not([data-place="bottom"])';
    assert.ok(block.includes(`${scope} .tutorial-panel {`));
    assert.match(block, /left:\s*8px;\s*transform:\s*none;[^}]*width:\s*230px/);
    assert.match(block, /max-height:\s*calc\(\(100dvh - 142px\) \/ var\(--hud-zoom, 1\) - 4px - var\(--tutorial-top-clear, 0px\)\)/);
    assert.match(block, /grid-template-rows:\s*auto minmax\(0, 1fr\);\s*grid-template-areas:\s*"prog {2}next {2}skip"\s*"short short short"/);
    // a long line scrolls inside the box, which keeps the buttons on screen
    assert.match(block, /:is\(\.tutorial-short, \.tutorial-ready\) \{[^}]*min-height:\s*0;\s*overflow-y:\s*auto/);
    // 8 + 230 + 8
    assert.match(block, /#notification-container,\s*body[^{]*#npc-bark-container,\s*body[^{]*#clue-popup-layer \{\s*left:\s*246px !important;\s*width:\s*calc\(100vw \/ var\(--hud-zoom, 1\) - 262px\) !important/);
    assert.match(block, /#hud-info-label \{\s*left: auto;\s*right: 16px;\s*transform: none;/);
    assert.match(block, /#hud-info-label\.hud-caption-wide \{\s*left: 246px;/);
});

test('CSS: in the narrow box Continue gives the step a row of its own; the shortest phones get a thin strip', () => {
    assert.match(css, /\.tutorial-panel:has\(\.tutorial-next-ready\) \{\s*grid-template-rows: auto auto minmax\(0, 1fr\);\s*grid-template-areas:\s*"prog {2}prog {2}prog"\s*"next {2}next {2}skip"/);
    // after the upright-phone rule, which also matches a 568px wide phone held sideways
    const short = css.indexOf('@media (max-height: 340px) and (orientation: landscape)');
    assert.ok(short > css.indexOf('/* Phone portrait: the line gets the full width'));
    const block = css.slice(short, css.indexOf('/* Casebook steps', short));
    assert.match(block, /border-width: var\(--ui-square-px, 2px\)/);
    assert.match(block, /"prog {2}next skip"\s*"short next skip"/);
});

test('CSS: Continue and Skip are 44px in the strip; pixel-art corners', () => {
    const b = rule('.tutorial-overlay.tutorial-compact .tutorial-skip,\n.tutorial-overlay.tutorial-compact .tutorial-next');
    assert.match(b, /min-height:\s*44px/);
    assert.match(b, /min-width:\s*44px/);
    for (const m of css.matchAll(/border-radius:\s*([^;]+);/g)) assert.equal(m[1].trim(), '0');
});

test('CSS: only the strip takes taps (the overlay lets them through)', () => {
    assert.match(rule('.tutorial-overlay'), /pointer-events:\s*none/);
    assert.match(rule('.tutorial-panel'), /pointer-events:\s*all/);
});

test('CSS: chat choices and a notification\'s button are finger-sized on touch', () => {
    const read = (n) => readFileSync(join(here, '../../public/break_escape/css', n), 'utf8');
    assert.match(read('person-chat-minigame.css'), /@media \(pointer: coarse\) \{\s*\.person-chat-choice-button \{\s*box-sizing: border-box;\s*min-height: 40px/);
    assert.match(read('notifications.css'), /@media \(pointer: coarse\) \{\s*\.notification-action \{\s*box-sizing: border-box;\s*min-height: 44px/);
});
