// Play companion slice 1: companion/panel.js in jsdom. Keys typed in the open drawer never reach
// the game's listeners (document capture, document bubble, window bubble); Esc closes only the
// drawer; F8 opens and focuses; with the drawer closed every game key goes through; opening
// releases held walk keys without Phaser seeing the release; server and player text is text; a
// press outside, or a minigame opening over an empty field, gives the keys back to the game.
// Run with: node test/js/companion-panel.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createPanel, CHIPS, MINIGAME_CHECK_MS } from '../../public/break_escape/js/companion/panel.js';

// Closing each page stops the timers a focused field leaves running
const pages = [];
test.after(() => { for (const w of pages) w.close(); });

const realPresses = new WeakSet();
const implOf = (e) => e[Object.getOwnPropertySymbols(e).find(s => s.description === 'impl')];

/** A page with game-like listeners recording what they see. */
function setup({ onSubmit, narrow = false, minigame = false } = {}) {
    const dom = new JSDOM('<!doctype html><body><button id="chat-choice">Choice 1</button><canvas></canvas></body>');
    const win = dom.window;
    pages.push(win);
    const doc = win.document;
    // jsdom marks every dispatched event untrusted; press() asks for a real one here, first in line
    win.addEventListener('pointerdown', e => { if (realPresses.has(e)) implOf(e).isTrusted = true; }, true);
    const seen = { docCapture: [], docBubble: [], winBubble: [], pointer: [], cancelled: 0 };
    // The game's listeners are registered before the panel's (main.js loads first)
    doc.addEventListener('keydown', e => seen.docCapture.push(e.type + ':' + e.key), true);
    for (const t of ['keydown', 'keyup', 'keypress']) {
        doc.addEventListener(t, e => seen.docBubble.push(e.type + ':' + e.key + ':' + (e.target?.tagName || '')));
        win.addEventListener(t, e => seen.winBubble.push(e.type + ':' + e.key));
    }
    doc.addEventListener('mousedown', () => seen.pointer.push('mousedown'));
    doc.addEventListener('click', () => seen.pointer.push('click'));
    win.cancelClickToMove = () => { seen.cancelled++; };
    if (minigame) win.MinigameFramework = { currentMinigame: { id: 'person-chat' } };
    if (narrow) win.matchMedia = () => ({ matches: true });
    const submits = [];
    const panel = createPanel({
        doc, win,
        onSubmit: async (item) => { submits.push(item); return onSubmit ? onSubmit(item) : { ok: true, n: 7 }; }
    });
    // Listeners added after the panel (as player.js is, at game start) must not see panel keys either
    doc.addEventListener('keydown', e => seen.docBubble.push('late:' + e.key));
    const key = (target, type, key, opts = {}) => {
        const e = new win.KeyboardEvent(type, { key, bubbles: true, cancelable: true, ...opts });
        target.dispatchEvent(e);
        return e;
    };
    const type3 = (target, k) => { key(target, 'keydown', k); key(target, 'keypress', k); key(target, 'keyup', k); };
    const clear = () => { seen.docCapture.length = 0; seen.docBubble.length = 0; seen.winBubble.length = 0; seen.pointer.length = 0; };
    return { win, doc, panel, seen, key, type3, clear, submits };
}

const tick = () => new Promise(r => setTimeout(r, 0));

test('F8 opens the drawer and focuses the field; the game never sees F8', () => {
    const { doc, panel, seen, key } = setup();
    assert.equal(panel.isOpen(), false);
    assert.equal(panel.root.hidden, true);
    const e = key(doc.body, 'keydown', 'F8');
    assert.equal(panel.isOpen(), true);
    assert.equal(panel.root.hidden, false);
    assert.equal(doc.activeElement, panel.field);
    assert.equal(e.defaultPrevented, true);
    assert.deepEqual(seen.docCapture, []);
    assert.deepEqual(seen.winBubble.filter(s => s.includes('F8')), []);
    key(doc.body, 'keydown', 'F8', { repeat: true });
    assert.equal(panel.isOpen(), true, 'a held F8 does not toggle again');
});

test('keys typed in the open drawer never reach any game listener', () => {
    const { doc, panel, seen, type3, clear } = setup();
    panel.open();
    clear();
    for (const k of ['w', 'a', 's', 'd', 'e', 'f', 'q', ' ', 'ArrowUp', 'Tab', 'Shift', 'm', 'i']) type3(panel.field, k);
    assert.deepEqual(seen.docCapture, []);
    assert.deepEqual(seen.docBubble, []);
    assert.deepEqual(seen.winBubble, []);
});

test('Esc in the drawer closes only the drawer: no game menu (window bubble) or minigame (document) Esc', () => {
    const { doc, panel, seen, key, clear } = setup();
    const choice = doc.getElementById('chat-choice');
    choice.focus();
    panel.open();
    clear();
    const e = key(panel.field, 'keydown', 'Escape');
    assert.equal(panel.isOpen(), false);
    assert.equal(e.defaultPrevented, true);
    assert.deepEqual(seen.docCapture, []);
    assert.deepEqual(seen.winBubble, []);
    assert.deepEqual(seen.docBubble, []);
    assert.equal(doc.activeElement, choice, 'focus goes back to what had it (a chat choice)');
});

test('with the drawer closed, game keys go through untouched', () => {
    const { doc, panel, seen, key, clear } = setup();
    panel.open();
    panel.close();
    clear();
    for (const k of ['w', 'e', 'Escape', 'Enter']) {
        const e = key(doc.body, 'keydown', k);
        assert.equal(e.defaultPrevented, false);
    }
    assert.deepEqual(seen.docCapture, ['keydown:w', 'keydown:e', 'keydown:Escape', 'keydown:Enter']);
    assert.deepEqual(seen.winBubble, ['keydown:w', 'keydown:e', 'keydown:Escape', 'keydown:Enter']);
    assert.notEqual(doc.activeElement, panel.field);
});

test('X closes the drawer', () => {
    const { panel } = setup();
    panel.open();
    panel.root.querySelector('.be-companion-close').click();
    assert.equal(panel.isOpen(), false);
    assert.equal(panel.root.querySelector('.be-companion-close').textContent, 'X');
});

test('opening releases walking: tap walk cancelled, a release keyup reaches document but not Phaser (window)', () => {
    const { panel, seen, clear } = setup();
    clear();
    panel.open();
    assert.equal(seen.cancelled, 1);
    assert.deepEqual(seen.docBubble, ['keyup:Unidentified:TEXTAREA'], 'the player listener sees a key aimed at a text field');
    assert.deepEqual(seen.winBubble, []);
});

test('opening over a minigame changes nothing under it: no cancel, no release key', () => {
    const { panel, seen, clear } = setup({ minigame: true });
    clear();
    panel.open();
    assert.equal(seen.cancelled, 0);
    assert.deepEqual(seen.docBubble, []);
});

test('Enter saves and shows "Saved #n" from the reply; Shift+Enter does not save', async () => {
    const { panel, key, submits } = setup({ onSubmit: () => ({ ok: true, n: 12 }) });
    panel.open();
    panel.field.value = 'this door message makes no sense';
    key(panel.field, 'keydown', 'Enter', { shiftKey: true });
    await tick();
    assert.equal(submits.length, 0);
    const e = key(panel.field, 'keydown', 'Enter');
    assert.equal(e.defaultPrevented, true);
    await tick();
    assert.deepEqual(submits, [{ mode: 'feedback', kind: null, text: 'this door message makes no sense' }]);
    assert.equal(panel.root.querySelector('.be-companion-result').textContent, 'Saved #12');
    assert.equal(panel.field.value, '');
    assert.equal(panel.isOpen(), true, 'the drawer stays open on desktop');
});

test('a chip with an empty field saves a bare item; with text it sets the kind for Enter', async () => {
    const { panel, key, submits } = setup();
    assert.deepEqual(CHIPS.map(c => c[0]), ['bug', 'confusing', 'boring', 'looks_wrong', 'great', 'idea']);
    panel.open();
    panel.root.querySelector('[data-kind="great"]').click();
    await tick();
    assert.deepEqual(submits[0], { mode: 'feedback', kind: 'great', text: '' });
    panel.field.value = 'the badge clue';
    const chip = panel.root.querySelector('[data-kind="confusing"]');
    chip.click();
    assert.equal(chip.getAttribute('aria-pressed'), 'true');
    key(panel.field, 'keydown', 'Enter');
    await tick();
    assert.deepEqual(submits[1], { mode: 'feedback', kind: 'confusing', text: 'the badge clue' });
    assert.equal(chip.getAttribute('aria-pressed'), 'false', 'the kind resets after a save');
});

test('server and player text is shown as text, never markup', async () => {
    const evil = '<img src=x onerror="window.pwned=1"><b>bold</b>';
    const { win, panel, key } = setup({ onSubmit: () => ({ ok: false, message: evil }) });
    panel.setStatus(evil);
    panel.open();
    panel.field.value = evil;
    key(panel.field, 'keydown', 'Enter');
    await tick();
    assert.equal(panel.root.querySelector('.be-companion-result').textContent, evil);
    assert.equal(panel.status.textContent, evil);
    assert.equal(panel.root.querySelectorAll('img, b').length, 0);
    assert.equal(win.pwned, undefined);
    assert.ok(panel.root.querySelector('.be-companion-result').classList.contains('be-companion-result--error'));
});

test('taps in the drawer do not reach the page underneath', () => {
    const { panel, seen, clear } = setup();
    panel.open();
    clear();
    panel.field.dispatchEvent(new panel.field.ownerDocument.defaultView.MouseEvent('mousedown', { bubbles: true }));
    panel.root.querySelector('.be-companion-status').click();
    assert.deepEqual(seen.pointer, []);
});

test('the HUD button toggles and never keeps focus (Space still reaches the game)', () => {
    const { win, doc, panel } = setup();
    const md = new win.MouseEvent('mousedown', { bubbles: true, cancelable: true });
    panel.button.dispatchEvent(md);
    assert.equal(md.defaultPrevented, true);
    panel.button.click();
    assert.equal(panel.isOpen(), true);
    assert.equal(panel.button.getAttribute('aria-expanded'), 'true');
    panel.button.click();
    assert.equal(panel.isOpen(), false);
    assert.notEqual(doc.activeElement, panel.button);
});

test('a phone: after a save the drawer becomes a strip and the keyboard drops', async () => {
    const { doc, panel, key } = setup({ narrow: true });
    panel.open();
    panel.field.value = 'small text';
    key(panel.field, 'keydown', 'Enter');
    await tick();
    assert.ok(panel.root.classList.contains('be-companion--strip'));
    assert.notEqual(doc.activeElement, panel.field);
    panel.root.querySelector('.be-companion-more').click();
    assert.equal(panel.root.classList.contains('be-companion--strip'), false);
    assert.equal(doc.activeElement, panel.field);
});

test('destroy removes the listeners: F8 does nothing afterwards', () => {
    const { doc, panel, key, seen, clear } = setup();
    panel.destroy();
    clear();
    key(doc.body, 'keydown', 'F8');
    assert.equal(doc.getElementById('be-companion-panel'), null);
    assert.deepEqual(seen.docCapture, ['keydown:F8']);
});

test('the drawer taking focus ends a held guard (its Q release would never reach the game)', () => {
    const { win, panel } = setup();
    let ended = 0;
    win.playerCombat = { endBlock: () => { ended++; } };
    panel.open();
    assert.ok(ended >= 1);
    ended = 0;
    panel.root.querySelector('.be-companion-close').focus();
    assert.ok(ended >= 1, 'and again when focus comes back into the drawer');
});

test('Tab and Shift+Tab cycle inside the open drawer', () => {
    const { doc, panel, key } = setup();
    panel.open();
    const q = (s) => panel.root.querySelector(s);
    const tab = (shiftKey = false) => key(doc.activeElement, 'keydown', 'Tab', { shiftKey });
    assert.equal(tab().defaultPrevented, true);
    assert.equal(doc.activeElement, q('.be-companion-save'));
    tab();
    assert.equal(doc.activeElement, q('.be-companion-close'), 'wraps at the end');
    tab(true);
    assert.equal(doc.activeElement, q('.be-companion-save'), 'and at the start');
    for (let i = 0; i < 12; i++) {
        tab();
        assert.ok(panel.root.contains(doc.activeElement));
        assert.notEqual(doc.activeElement, q('.be-companion-more'), 'a button that is not shown');
    }
});

// --- focus leaves the field when the game is what the player is using ---

const press = (win, target, { real = true } = {}) => {
    const e = new win.Event('pointerdown', { bubbles: true, cancelable: true });
    if (real) realPresses.add(e);
    target.dispatchEvent(e);
    return e;
};
const wait = () => new Promise(r => setTimeout(r, MINIGAME_CHECK_MS * 2));

test('a press outside the panel takes focus from the field, even if a game handler stops it', () => {
    const { win, doc, panel, seen, key, clear } = setup();
    const canvas = doc.querySelector('canvas');
    let got = 0;
    canvas.addEventListener('pointerdown', e => { got++; e.stopPropagation(); });
    doc.addEventListener('pointerdown', e => e.stopPropagation(), true);
    panel.open();
    panel.field.value = 'half a thought';
    const e = press(win, canvas);
    assert.notEqual(doc.activeElement, panel.field);
    assert.equal(e.defaultPrevented, false);
    assert.equal(panel.field.value, 'half a thought');
    assert.equal(panel.isOpen(), true);
    clear();
    key(doc.body, 'keydown', '1');
    assert.deepEqual(seen.docCapture, ['keydown:1'], 'the game gets the keys again');
    assert.equal(got, 0, 'the document capture handler above swallowed it, not the panel');
});

test("the guide's own press leaves the player typing", () => {
    const { win, doc, panel } = setup();
    let trusted = null;
    const canvas = doc.querySelector('canvas');
    canvas.addEventListener('pointerdown', e => { trusted = e.isTrusted; });
    panel.open();
    panel.field.value = 'half a thought';
    press(win, canvas, { real: false });
    assert.equal(trusted, false);
    assert.equal(doc.activeElement, panel.field);
    press(win, canvas);
    assert.equal(trusted, true);
    assert.notEqual(doc.activeElement, panel.field);
});

test('the press reaches the game handler it was aimed at', () => {
    const { win, doc, panel } = setup();
    let got = 0;
    doc.querySelector('canvas').addEventListener('pointerdown', () => got++);
    panel.open();
    press(win, doc.querySelector('canvas'));
    assert.equal(got, 1);
});

test('presses inside the panel or on its button keep focus; other game fields are left alone', () => {
    const { win, doc, panel } = setup();
    panel.open();
    press(win, panel.field);
    press(win, panel.root.querySelector('.be-companion-status'));
    press(win, panel.button);
    assert.equal(doc.activeElement, panel.field);
    const other = doc.body.appendChild(doc.createElement('input'));
    other.focus();
    press(win, doc.querySelector('canvas'));
    assert.equal(doc.activeElement, other);
});

test('a minigame or conversation opening takes focus from an empty field only', async () => {
    for (const [text, kept] of [['', false], ['  ', false], ['unsent', true]]) {
        const { win, doc, panel } = setup();
        win.MinigameFramework = { currentMinigame: null };
        panel.open();
        panel.field.value = text;
        // As the framework does: the field is noted as the focus to give back on close
        win.MinigameFramework._focusOpener = panel.field;
        win.MinigameFramework.currentMinigame = { id: 'person-chat' };
        await wait();
        assert.equal(doc.activeElement === panel.field, kept, JSON.stringify(text));
        assert.equal(win.MinigameFramework._focusOpener === panel.field, kept, JSON.stringify(text));
        assert.equal(panel.field.value, text);
        panel.destroy();
    }
});

test('a scene that focuses its own control at once still loses the field as the focus to restore', () => {
    const { win, doc, panel } = setup();
    win.MinigameFramework = { currentMinigame: null };
    panel.open();
    win.MinigameFramework._focusOpener = panel.field;
    win.MinigameFramework.currentMinigame = { id: 'pin' };
    doc.getElementById('chat-choice').focus();
    assert.equal(win.MinigameFramework._focusOpener, null);
    assert.equal(doc.activeElement, doc.getElementById('chat-choice'));
    panel.destroy();
});

test('a drawer opened over a conversation keeps focus until the next one opens', async () => {
    const { win, doc, panel } = setup({ minigame: true });
    panel.open();
    await wait();
    assert.equal(doc.activeElement, panel.field);
    win.MinigameFramework.currentMinigame = { id: 'next' };
    await wait();
    assert.notEqual(doc.activeElement, panel.field);
    panel.destroy();
});

test('destroy removes the press listener and the watch', async () => {
    const { win, doc, panel } = setup();
    let cleared = 0;
    const clearInterval = win.clearInterval.bind(win);
    win.clearInterval = (id) => { cleared++; clearInterval(id); };
    panel.open();
    panel.destroy();
    assert.equal(cleared, 1);
    // Were the listener still there, it would blur the field of the re-attached panel
    doc.body.append(panel.root);
    panel.field.focus();
    press(win, doc.querySelector('canvas'));
    assert.equal(doc.activeElement, panel.field);
});
