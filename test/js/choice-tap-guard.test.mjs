// A tap meant for Skip must not pick the reply that appears under it (person and phone chat).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.getComputedStyle = (el) => dom.window.getComputedStyle(el);
const { ChoiceTapGuard, guardChoiceTaps, holdChoicesWhileAsking } = await import(pathToFileURL(join(js, 'minigames/helpers/chat-helpers.js')).href);

const X = 100, Y = 350;
function after(presses, shownAt = 1000) {
    const g = new ChoiceTapGuard();
    let shown = false;
    for (const [at, x = X, y = Y] of presses) {
        if (!shown && at >= shownAt) { g.choicesNow(['1. Yes', '2. No'], shownAt); shown = true; }
        g.press(x, y, at);
    }
    if (!shown) g.choicesNow(['1. Yes', '2. No'], shownAt);
    return g;
}

test('a double tap on Skip does not pick, at any double-tap speed', () => {
    for (const gap of [120, 200, 300, 450]) assert.equal(after([[990], [990 + gap]]).isStray(), true, `${gap} ms`);
});

test('mashing: every tap of the run is dropped, the first tap after a pause picks', () => {
    assert.equal(after([[990], [1300], [1600], [1900], [2200]]).isStray(), true);
    assert.equal(after([[990], [1300], [1600], [2200]]).isStray(), false);
});

test('a tap elsewhere soon after Skip picks once the replies have been up a moment', () => {
    assert.equal(after([[990], [1300, X + 200, Y]]).isStray(), false);
});

test('a single tap as the line runs on by itself does not pick; a read one does', () => {
    assert.equal(after([[950]]).isStray(), true, 'began before the replies');
    assert.equal(after([[1150]]).isStray(), true, 'too soon to have seen them');
    assert.equal(after([[1300]]).isStray(), false);
});

const SPOT = { left: 60, right: 140, top: 330, bottom: 374 };
/** One press `ms` after the replies are drawn, where Skip was unless told otherwise. */
function onSpot(ms, { touch = true, x = X, y = Y, spot = SPOT } = {}) {
    const g = new ChoiceTapGuard();
    g.spot = spot;
    g.choicesNow(['1. Yes'], 1000);
    g.press(x, y, 1000 + ms, false, touch);
    return g.isStray();
}

test('a late single tap where Skip was does not pick; the same tap anywhere else does', () => {
    for (const ms of [100, 300, 600, 900]) assert.equal(onSpot(ms), true, `${ms} ms`);
    assert.equal(onSpot(1000), false, 'a second later the spot belongs to the reply');
    assert.equal(onSpot(300, { x: X + 60 }), false, 'beside it');
    assert.equal(onSpot(300, { y: Y + 40 }), false, 'below it');
    assert.equal(onSpot(300, { spot: null }), false, 'a chat that names no button');
});

test('a mouse waits half as long there', () => {
    assert.equal(onSpot(450, { touch: false }), true);
    assert.equal(onSpot(500, { touch: false }), false);
});

test('replies that follow replies, with no Skip in between, have no old spot', () => {
    const g = new ChoiceTapGuard();
    g.spot = SPOT;
    g.choicesNow(['1. Yes'], 1000);
    g.spot = null;
    g.choicesNow([], 5000);
    g.choicesNow(['1. Sure'], 5000);
    g.press(X, Y, 5400, false, true);
    assert.equal(g.isStray(), false);
});

test('answering the ending question does not bring the old spot back', () => {
    const g = new ChoiceTapGuard();
    g.spot = SPOT;
    g.choicesNow(['1. Finish'], 1000);
    g.uncovered(9000);
    g.press(X, Y, 9300, false, true);
    assert.equal(g.isStray(), false);
});

test('the same replies drawn again keep their time; a new set starts a new one', () => {
    const g = after([[2000]]);
    g.choicesNow(['1. Yes', '2. No'], 1990);
    assert.equal(g.isStray(), false, 'refresh');
    g.choicesNow([], 2010);
    g.choicesNow(['1. Yes', '2. No'], 2020);
    assert.equal(g.isStray(), true, 'emptied, then offered again');
});

/** The guard on a real document, with the clock in hand. `press` is a finger down and its click. */
function rig(t, { replaced = false } = {}) {
    const real = globalThis.performance;
    let now = 1000;
    Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true, writable: true });
    document.body.innerHTML = '<div id="c"><button id="skip"></button><div id="box"></div></div><button id="keep"></button>';
    const container = document.getElementById('c'), box = document.getElementById('box');
    const picks = [], added = [];
    const skip = document.getElementById('skip');
    guardChoiceTaps({ container, addEventListener: (el, ty, h, o) => { added.push([el, ty, h, o]); el.addEventListener(ty, h, o); } }, box, '.r', replaced ? skip : null);
    box.addEventListener('click', (e) => picks.push(e.target.textContent));
    t.after(() => {
        added.forEach(([el, ty, h, o]) => el.removeEventListener(ty, h, o));
        Object.defineProperty(globalThis, 'performance', { value: real, configurable: true, writable: true });
    });
    const fire = (el, type, detail, landed, pointerType) => {
        const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: X, clientY: Y, detail });
        if (pointerType) Object.defineProperty(e, 'pointerType', { value: pointerType });
        if (landed) Object.defineProperty(e, 'timeStamp', { value: landed });
        el.dispatchEvent(e);
    };
    return {
        box, picks, fire,
        at: (ms) => { now = ms; },
        press: (el, detail = 1) => { fire(el, 'pointerdown', 0); fire(el, 'click', detail); },
        offer: async (html) => { box.innerHTML = html; await new Promise(r => setImmediate(r)); },
        el: (id) => document.getElementById(id)
    };
}

test('wired up: a stray tap never reaches the pick handler, keyboard and later taps do', async (t) => {
    const r = rig(t);
    r.press(r.el('skip'));
    r.at(1020); await r.offer('<button class="r">1. Yes</button>');
    const reply = r.box.querySelector('.r');
    r.at(1320); r.press(reply, 2);
    assert.deepEqual(r.picks, [], 'second tap of a double tap');
    r.fire(reply, 'click', 0);
    assert.deepEqual(r.picks, ['1. Yes'], 'keyboard or scripted click');
    r.at(1900); r.press(reply);
    assert.equal(r.picks.length, 2, 'a tap of its own');
});

test('wired up: the spot is where Skip was last drawn, not where the new line put it', async (t) => {
    const real = globalThis.ResizeObserver;
    let moved = null;
    const watched = [];
    globalThis.ResizeObserver = class { constructor(cb) { moved = cb; } observe(el) { watched.push(el.id); } };
    t.after(() => { globalThis.ResizeObserver = real; });
    const r = rig(t, { replaced: true });
    const skip = r.el('skip');
    const box = (top, size = 44) => { skip.getBoundingClientRect = () => ({ left: 60, right: 60 + size, top, bottom: top + size, width: size, height: size }); };
    assert.deepEqual(watched, ['skip']);
    box(330); moved();                 // drawn over the tap spot
    box(100);                          // the new line moves it, and it is hidden before anything is drawn
    r.at(1000); await r.offer('<button class="r">1. Yes</button>');
    box(0, 0); moved();
    const reply = r.box.querySelector('.r');
    const down = (type) => {
        const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 });
        reply.dispatchEvent(e);
        return e.defaultPrevented;
    };
    r.at(1700); r.fire(reply, 'pointerdown', 0, 1700, 'pen');
    assert.deepEqual([down('touchend'), down('mousedown')], [false, true], 'and does not focus the reply; Phaser still sees the finger lift');
    r.fire(reply, 'click', 1);
    assert.deepEqual(r.picks, [], 'late tap on the old spot');
    r.fire(reply, 'click', 0);
    assert.equal(r.picks.length, 1, 'keyboard');
    r.at(2300); r.fire(reply, 'pointerdown', 0, 2300, 'touch');
    assert.deepEqual([down('touchend'), down('mousedown')], [false, false]);
    r.fire(reply, 'click', 1);
    assert.equal(r.picks.length, 2, 'the next tap picks');
});

test('wired up: a scroll moves the spot; a Skip nobody could see leaves none', async (t) => {
    const real = globalThis.ResizeObserver;
    let moved = null;
    globalThis.ResizeObserver = class { constructor(cb) { moved = cb; } observe() {} };
    t.after(() => { globalThis.ResizeObserver = real; });
    const r = rig(t, { replaced: true });
    const skip = r.el('skip'), panel = r.el('c');
    const box = (top) => { skip.getBoundingClientRect = () => ({ left: 60, right: 104, top, bottom: top + 44, width: 44, height: 44 }); };
    const late = async (at) => {
        r.at(at); await r.offer(''); await r.offer('<button class="r">1. Yes</button>');
        const had = r.picks.length;
        r.at(at + 700); const reply = r.box.querySelector('.r');
        r.fire(reply, 'pointerdown', 0, at + 700, 'touch'); r.fire(reply, 'click', 1);
        return r.picks.length - had;
    };
    box(100); moved();
    box(330); r.box.dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(await late(1000), 0, 'scrolled under the tap');
    panel.style.visibility = 'hidden'; panel.className = 'held';
    await new Promise(res => setImmediate(res));
    // The replies come and the panel is revealed together
    r.at(5000); r.box.innerHTML = ''; await new Promise(res => setImmediate(res));
    r.box.innerHTML = '<button class="r">1. Yes</button>'; panel.style.visibility = ''; panel.className = '';
    await new Promise(res => setImmediate(res));
    const reply = r.box.querySelector('.r'), had = r.picks.length;
    r.at(5700); r.fire(reply, 'pointerdown', 0, 5700, 'touch'); r.fire(reply, 'click', 1);
    assert.equal(r.picks.length - had, 1, 'Skip was never seen');
    // Revealed on a line instead: Skip is seen, and then replaced
    panel.style.visibility = 'hidden'; panel.className = 'held'; await new Promise(res => setImmediate(res));
    panel.style.visibility = ''; panel.className = ''; await new Promise(res => setImmediate(res));
    assert.equal(await late(9000), 0, 'revealed, then replaced');
});

test('a double tap on "Keep going" does not pick the reply under the ending question', async (t) => {
    const r = rig(t);
    await r.offer('<button class="r">1. Finish</button>');
    holdChoicesWhileAsking(r.box, true);
    r.at(9000); r.press(r.el('keep'));
    r.at(9010); holdChoicesWhileAsking(r.box, false);
    r.at(9310); r.press(r.box.querySelector('.r'), 2);
    assert.deepEqual(r.picks, []);
    r.at(9900); r.press(r.box.querySelector('.r'));
    assert.deepEqual(r.picks, ['1. Finish']);
});

test('a question opened over the chat by something else (an objective, the credits) is covered too', async (t) => {
    const r = rig(t);
    await r.offer('<button class="r">1. Finish</button>');
    const reply = r.box.querySelector('.r');
    r.at(9000); r.press(r.el('keep'));
    r.at(9300); r.press(reply, 2);
    assert.deepEqual(r.picks, [], 'the menu was up all along and nothing held it');
    r.at(9900); r.press(reply);
    r.at(10200); r.press(reply, 2);
    assert.equal(r.picks.length, 2, 'two quick taps on the chat itself are both picks');
});

test('on a busy page the tap counts from when the finger landed', async (t) => {
    const r = rig(t);
    r.at(1000); await r.offer('<button class="r">1. Yes</button>');
    const reply = r.box.querySelector('.r');
    r.at(2000); r.fire(reply, 'pointerdown', 0, 900); r.fire(reply, 'click', 1);
    assert.deepEqual(r.picks, [], 'landed before the replies, handled long after');
    r.at(3000); r.fire(reply, 'pointerdown', 0, 2900); r.fire(reply, 'click', 1);
    assert.deepEqual(r.picks, ['1. Yes']);
});

test('taking the full call panel away counts as showing the replies again; the held strip covered nothing', () => {
    const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-ui.js'), 'utf8');
    const body = (name) => src.match(new RegExp(`\\n    ${name}\\(\\) \\{([\\s\\S]*?)\\n    \\}`))[1];
    for (const covers of [true, false]) {
        let shown = 0;
        const ui = { _incomingCallPanel: { remove() {} }, incomingCallCoversThread: () => covers,
            elements: { choicesContainer: { choiceTaps: { uncovered: () => { shown++; } } } } };
        new Function(body('hideIncomingCall')).call(ui);
        assert.equal(shown, covers ? 1 : 0);
        assert.equal(ui._incomingCallPanel, null);
    }
});

test('both chats use the guard, and ignore a repeated number key', () => {
    for (const [file, sel, rep, more = ''] of [
        ['minigames/person-chat/person-chat-minigame.js', '.person-chat-choice-button', /if \(e\.repeat\) return;[^\n]*\s+\/\/ numKey/, ', this.ui.elements.skipRow'],
        ['minigames/phone-chat/phone-chat-minigame.js', '.choice-button', /if \(event\.repeat\) break;[^\n]*\s+this\._chooseOnce/]
    ]) {
        const src = readFileSync(join(js, file), 'utf8');
        assert.ok(src.includes(`guardChoiceTaps(this, this.ui.elements.choicesContainer, '${sel}'${more})`), file);
        assert.match(src, rep, file);
    }
});
