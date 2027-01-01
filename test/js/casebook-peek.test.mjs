// Owner point 15: the casebook over a choose-one-clue screen (ui/casebook-peek.js).
// The button exists only with a casebook; the layer opens once, over the screen, read-only (blocked runtime calls),
// keeps keys from the screen underneath, closes on Esc / X back to the button, and shifts the scenario timers.
// The PC log's pick list and the chats' ask menu carry the button (source checks).
// Run with: node test/js/casebook-peek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="screen"><button id="choice">Pick</button></div></body></html>');
const w = dom.window;
globalThis.window = w;
globalThis.document = w.document;
console.log = () => {};

const peek = await import(join(js, 'ui/casebook-peek.js'));

function casebookWorld({ held = true } = {}) {
    w.gameScenario = { social: { deduction: { suspects: ['a'] } } };
    w.gameState = { globalVariables: {} };
    w.inventory = { items: held ? [{ scenarioData: { type: 'case-file', minigameData: { mode: 'deduction' } } }] : [] };
    const calls = [];
    w.deductionRuntime = {
        getState: () => ({ case: {} }),
        submitFinal: () => { calls.push('submitFinal'); return Promise.resolve(true); },
        openRite: () => { calls.push('openRite'); return true; },
        setMark: (x) => { calls.push(`setMark:${x}`); return true; }
    };
    const shifts = [];
    w.scenarioTimerDispatcher = { shiftTimers: (ms) => shifts.push(ms) };
    w.__casebookPeekOpen = null;
    return { calls, shifts };
}

// A stand-in DeductionBoard: records what the peek gives it, draws a root with the close control
function fakeModules(log) {
    class DeductionBoard {
        constructor(scene, model) { this.scene = scene; this.model = model; log.board = this; }
        mount() {
            const root = w.document.createElement('div');
            root.tabIndex = -1;
            root.className = 'ded-root';
            root.appendChild(this.scene.buildCloseControl());
            const inside = w.document.createElement('button');
            inside.id = 'inside';
            root.appendChild(inside);
            this.scene.root = root;
            this.scene.gameContainer.appendChild(root);
        }
        requestClose() { log.requested = (log.requested || 0) + 1; this.scene.close(); }
        leaving() { log.left = true; }
        destroy() { log.destroyed = true; }
    }
    return () => Promise.resolve([{ model: true }, { DeductionBoard }]);
}

const esc = (target = w.document.body) => target.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

test('no casebook, no button; a casebook gives one button that is not a choice', () => {
    casebookWorld({ held: false });
    assert.equal(peek.makeCasebookPeekButton({ doc: w.document, w }), null);
    casebookWorld();
    const btn = peek.makeCasebookPeekButton({ doc: w.document, w, className: 'ol-btn' });
    assert.equal(btn.tagName, 'BUTTON');
    assert.equal(btn.type, 'button');
    assert.equal(btn.textContent, 'Casebook');
    assert.ok(btn.classList.contains('casebook-peek-button') && btn.classList.contains('ol-btn'));
    assert.equal(btn.getAttribute('data-control'), 'casebook-peek');
});

test('opens once over the screen, read-only runtime, Esc closes back to the same screen, no timer or clock touched', async () => {
    const { calls, shifts } = casebookWorld();
    const log = {};
    const focusBack = w.document.getElementById('choice');
    const h = await peek.openCasebookPeek({ doc: w.document, w, returnFocus: focusBack, loadModules: fakeModules(log) });
    assert.ok(h && w.__casebookPeekOpen === h);
    assert.ok(w.document.getElementById('casebook-peek'), 'the layer is in the page');
    assert.ok(w.document.getElementById('screen'), 'the screen underneath stays');
    assert.equal(await peek.openCasebookPeek({ doc: w.document, w, loadModules: fakeModules({}) }), null, 'a second open does nothing');
    const sc = log.board.scene;
    assert.equal(sc.params.allowSubmit, false);
    assert.equal(sc.params.view, 'board');
    assert.equal(await sc.params.runtime.submitFinal(), false);
    assert.equal(await sc.params.runtime.openRite(), false);
    assert.equal(sc.params.runtime.setMark('x'), true, 'marks still work');
    assert.deepEqual(calls, ['setMark:x'], 'blocked calls never reach the runtime');
    // a board layer takes Esc first
    let layerClosed = 0;
    const pop = sc.pushLayer(() => { layerClosed++; pop(); });
    esc();
    assert.equal(layerClosed, 1);
    assert.ok(w.__casebookPeekOpen, 'still open after the layer');
    esc();
    assert.equal(log.requested, 1);
    assert.equal(w.__casebookPeekOpen, null);
    assert.equal(w.document.getElementById('casebook-peek'), null);
    assert.ok(log.left && log.destroyed);
    assert.deepEqual(shifts, [], 'no scenario timer and no game clock is moved');
    assert.equal(w.document.activeElement, focusBack, 'focus back on the screen');
});

test('the X closes it; keys outside it never reach the screen, keys inside stop at its edge', async () => {
    casebookWorld();
    const log = {};
    const seen = [];
    const onKey = (e) => seen.push(e.key);
    w.addEventListener('keydown', onKey);
    const h = await peek.openCasebookPeek({ doc: w.document, w, loadModules: fakeModules(log) });
    w.document.getElementById('choice').dispatchEvent(new w.KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }));
    w.document.getElementById('inside').dispatchEvent(new w.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    assert.deepEqual(seen, [], 'the chat underneath hears nothing');
    h.element.querySelector('.se-overlay-close').click();
    assert.equal(w.__casebookPeekOpen, null);
    w.document.getElementById('choice').dispatchEvent(new w.KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }));
    assert.deepEqual(seen, ['1'], 'keys reach the screen again once closed');
    w.removeEventListener('keydown', onKey);
});

test('the PC log pick list and both chats\' ask menus carry the button', () => {
    const log = readFileSync(join(js, 'minigames/ops-log/ops-log-minigame.js'), 'utf8');
    const pick = log.slice(log.indexOf('    _renderPick() {'), log.indexOf('    _pickFocusNow() {'));
    assert.match(pick, /makeCasebookPeekButton\(/);
    const ask = readFileSync(join(js, 'minigames/helpers/ask-chat.js'), 'utf8');
    assert.doesNotMatch(ask, /this\.io\.render\((?!items\);\n)/, 'every level render goes through _render');
    assert.match(ask, /_render\(items\) \{[\s\S]*?makeCasebookPeekButton/);
    for (const f of ['minigames/person-chat/person-chat-minigame.js', 'minigames/phone-chat/phone-chat-minigame.js']) {
        assert.match(readFileSync(join(js, f), 'utf8'), /box: \(\) => box\(\),\n\s+peekClass: '/, f);
    }
});

test('the real casebook board mounts in the layer and closes by its X', async () => {
    casebookWorld();
    const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));
    w.gameScenario = { social: FX.B };
    globalThis.getComputedStyle = w.getComputedStyle.bind(w);
    globalThis.MutationObserver = w.MutationObserver;
    w.stateSync = { sync: () => {} };
    const h = await peek.openCasebookPeek({ doc: w.document, w,
        loadModules: () => Promise.all([import(join(js, 'minigames/intel-board/deduction-model.js')), import(join(js, 'minigames/intel-board/deduction-view.js'))]) });
    assert.ok(h);
    assert.equal(h.element.querySelectorAll('.ded-root').length, 1);
    assert.equal(h.board.view, 'board');
    assert.equal(h.element.querySelector('[data-control="final-call"], .ded-submit'), null, 'no final call from here');
    h.element.querySelector('.se-overlay-close').click();
    assert.equal(w.__casebookPeekOpen, null);
    assert.equal(w.document.getElementById('casebook-peek'), null);
});

test('owner point 27: the book key stacks one line per row, and the sentence says so plainly', async () => {
    const css = readFileSync(join(js, '../css/intel-board-casebook-book.css'), 'utf8');
    assert.match(css, /\.ded-book-keylines \{ display: flex; flex-direction: column; flex-wrap: nowrap;/);
    assert.doesNotMatch(css, /\.ded-book-keyline(-any)? \{ flex: [12] 1/, 'no line shares a row by flex-basis');
    const { deductionStrings } = await import(join(js, 'systems/deduction-strings.js'));
    assert.equal(deductionStrings().bookKeyIntro, 'Someone fits if they match all of one line.');
});

const key = (target, k, extra = {}) => {
    const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
    target.dispatchEvent(e);
    return e;
};

test('a board that fails to open puts everything back: no layer, keys work, focus on the button, one message', async () => {
    for (const where of ['mount', 'constructor', 'load']) {
        casebookWorld();
        const said = [];
        w.gameAlert = (text) => said.push(text);
        const button = w.document.getElementById('choice');
        const seen = [];
        const onKey = (e) => seen.push(e.key);
        w.addEventListener('keydown', onKey);
        class DeductionBoard {
            constructor() { if (where === 'constructor') throw new Error('boom'); }
            mount() { throw new Error('boom'); }
            leaving() {}
            destroy() {}
        }
        const loadModules = where === 'load' ? () => Promise.reject(new Error('boom')) : () => Promise.resolve([{}, { DeductionBoard }]);
        w.document.activeElement?.blur();
        assert.equal(await peek.openCasebookPeek({ doc: w.document, w, returnFocus: button, loadModules }), null, where);
        assert.equal(w.document.getElementById('casebook-peek'), null, where);
        assert.equal(w.__casebookPeekOpen, null, where);
        assert.equal(w.document.activeElement, button, where);
        assert.deepEqual(said, [peek.PEEK_FAILED], where);
        assert.equal(key(button, '1').defaultPrevented, false);
        esc(button);
        assert.deepEqual(seen, ['1', 'Escape'], `${where}: keys and Esc reach the screen (no modal left)`);
        w.removeEventListener('keydown', onKey);
        delete w.gameAlert;
    }
});

test('Tab stays in the layer; a pop-up and a call banner above it are usable from the keyboard', async () => {
    casebookWorld();
    const h = await peek.openCasebookPeek({ doc: w.document, w, loadModules: fakeModules({}) });
    const first = h.element.querySelector('.se-overlay-close');
    const last = w.document.getElementById('inside');
    last.focus();
    assert.equal(key(last, 'Tab').defaultPrevented, true);
    assert.equal(w.document.activeElement, first, 'wraps to the first control');
    key(first, 'Tab', { shiftKey: true });
    assert.equal(w.document.activeElement, last);
    const outside = w.document.getElementById('choice');
    outside.focus();
    key(outside, 'Tab');
    assert.equal(w.document.activeElement, first, 'stray focus comes back in');

    const banner = w.document.createElement('div');
    banner.setAttribute('data-focus-trap-include', '');
    banner.innerHTML = '<button id="answer">Answer</button>';
    w.document.body.appendChild(banner);
    last.focus();
    key(last, 'Tab');
    assert.equal(w.document.activeElement.id, 'answer', 'the banner is in the Tab cycle');
    assert.equal(key(w.document.activeElement, 'Enter').defaultPrevented, false);

    const pop = w.document.createElement('div');
    pop.className = 'game-confirm-overlay';
    pop.setAttribute('aria-modal', 'true');
    pop.innerHTML = '<button id="ok">OK</button>';
    w.document.body.appendChild(pop);
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(w.__casebookPeekOpen, 'a pop-up does not close the casebook');
    last.focus();
    key(last, 'Tab');
    const ok = w.document.getElementById('ok');
    assert.equal(w.document.activeElement, ok);
    let heard = 0;
    const under = () => { heard++; };
    let own = 0;
    ok.addEventListener('keydown', () => { own++; });
    w.addEventListener('keydown', under);
    assert.equal(key(ok, 'Enter').defaultPrevented, false);
    assert.deepEqual([own, heard], [1, 0], 'the pop-up hears it, the screen underneath does not');
    w.removeEventListener('keydown', under);
    pop.remove();
    banner.remove();
    h.close();
});

test('the screen underneath ending, or something else opening, closes the casebook and leaves focus there', async () => {
    const handlers = new Map();
    w.eventDispatcher = { on: (n, f) => handlers.set(n, f), off: (n) => handlers.delete(n) };
    for (const what of ['ended', 'minigame', 'rite', 'endscreen']) {
        casebookWorld();
        const button = w.document.getElementById('choice');
        await peek.openCasebookPeek({ doc: w.document, w, returnFocus: button, loadModules: fakeModules({}) });
        w.document.activeElement?.blur();
        const next = w.document.createElement('div');
        if (what === 'minigame') next.className = 'minigame-container';
        if (what === 'rite') next.setAttribute('aria-modal', 'true');
        if (what === 'endscreen') next.setAttribute('data-blocks-ring', '');
        if (what === 'ended') handlers.get('minigame_ended')({});
        else w.document.body.appendChild(next);
        await new Promise((r) => setTimeout(r, 0));
        assert.equal(w.__casebookPeekOpen, null, what);
        assert.equal(w.document.getElementById('casebook-peek'), null, what);
        assert.equal(handlers.size, 0, what);
        assert.notEqual(w.document.activeElement, button, `${what}: focus is not pulled back`);
        next.remove();
    }
    delete w.eventDispatcher;
});

test('the break-in picker has the button with a casebook, not without; pressing it picks nothing', async () => {
    const P = await import(join(js, 'minigames/helpers/breakin-picker.js'));
    const view = { breakIns: { s1: { object: 'o', used: false } } };
    let calls = 0;
    const runtime = { breakIn: async () => { calls++; return { ok: true }; } };
    for (const held of [false, true]) {
        casebookWorld({ held });
        const host = w.document.createElement('div');
        const panel = P.mountBreakInPicker(host, { suspect: 's1', view, runtime });
        const btn = panel.querySelector('[data-control="casebook-peek"]');
        assert.equal(!!btn, held);
        if (btn) assert.ok(!btn.classList.contains('breakin-choice'));
    }
    assert.equal(calls, 0);
});

test('a lodge that words its own key sentence keeps it', async () => {
    const { deductionStrings } = await import(join(js, 'systems/deduction-strings.js'));
    assert.equal(deductionStrings({ bookKeyIntro: 'Our own sentence.' }).bookKeyIntro, 'Our own sentence.');
});

// ---- live findings: layout rules ----
const css = readFileSync(join(here, '../../public/break_escape/css/intel-board-casebook-book.css'), 'utf8');

test('the peek layer is solid, so nothing under the open casebook shows through', async () => {
    casebookWorld();
    const h = await peek.openCasebookPeek({ doc: w.document, w, loadModules: fakeModules({}) });
    assert.equal(h.element.style.background, 'rgb(6, 8, 12)');
    esc(h.element);
});

test('a column head word wraps and is never cut on a desktop', () => {
    const rule = css.match(/\.ded-book-head \.ded-slot-short \{ position: static; grid-row: 2;[^}]*\}/)[0];
    assert.match(rule, /height: auto/);
    assert.match(rule, /white-space: normal/);
    assert.match(rule, /overflow: visible/);
    assert.doesNotMatch(rule, /nowrap|hidden|ellipsis/);
});

test('on a very short screen the tabs are trimmed, topic cases included', () => {
    const block = css.match(/@media \(max-height: 420px\) \{\n([\s\S]*?)\n\}/)[1];
    assert.match(block, /\.ded-book\.ded-topic\.ded-narrow \.ded-book-tab \{ min-height: 48px/);
    assert.ok(css.indexOf('@media (max-height: 420px)') > css.indexOf('min-height: 72px'), 'after the 72px rule it overrides');
});
