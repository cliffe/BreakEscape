// Phone thread stays on its last bubble while the choices panel fills in or changes
// height, and while the window resizes; the player scrolling up is left alone
// (engine round 7, m06 M2).
// Run with: node --test test/js/phone-chat-bottom-pin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const { createBottomPin, isAtBottom } =
    await import(dataUrl(readFileSync(join(dir, 'phone-chat-scroll.js'), 'utf8')));

// A scrolling box: scrollTop is clamped like a browser's
function fakeThread({ content = 1000, height = 300 } = {}) {
    const listeners = {};
    const el = {
        nodeType: 1, children: [], scrollHeight: content, clientHeight: height, _top: 0,
        get scrollTop() { return this._top; },
        set scrollTop(v) { this._top = Math.max(0, Math.min(v, this.scrollHeight - this.clientHeight)); listeners.scroll?.(); },
        scrollTo({ top }) { this._smoothTarget = top; },   // a smooth scroll still under way
        addEventListener(t, fn) { listeners[t] = fn; },
        removeEventListener(t) { delete listeners[t]; },
        fire(t) { listeners[t]?.(); },
        listeners
    };
    return el;
}

function fakeObservers() {
    const made = { ro: [], mo: [] };
    class RO { constructor(cb) { this.cb = cb; this.watched = []; made.ro.push(this); } observe(e) { this.watched.push(e); } disconnect() { this.off = true; } fire() { this.cb([]); } }
    class MO { constructor(cb) { this.cb = cb; made.mo.push(this); } observe(e) { this.target = e; } disconnect() { this.off = true; } }
    return { made, RO, MO };
}

test('isAtBottom allows a few px of rounding', () => {
    assert.equal(isAtBottom({ scrollTop: 700, clientHeight: 300, scrollHeight: 1000 }), true);
    assert.equal(isAtBottom({ scrollTop: 697, clientHeight: 300, scrollHeight: 1000 }), true);
    assert.equal(isAtBottom({ scrollTop: 674, clientHeight: 300, scrollHeight: 1000 }), false);
    assert.equal(isAtBottom({ scrollTop: 0, clientHeight: 300, scrollHeight: 200 }), true);
});

test('the choices panel taking height after the scroll started puts the thread back at the bottom', () => {
    const thread = fakeThread();
    const { made, RO, MO } = fakeObservers();
    let t = 0;
    const pin = createBottomPin(thread, { watch: [{ nodeType: 1 }], ResizeObserver: RO, MutationObserver: MO, now: () => t });
    pin.pin(true);                       // smooth scroll aimed at the old height
    assert.equal(thread._smoothTarget, 1000);
    thread.clientHeight = 160;           // choices fill in under the thread (the M2 case)
    thread.scrollTop = 814;              // the smooth scroll ends 26 px short
    t = 100;                             // its scroll events are not the player's
    assert.equal(pin.isPinned(), true);
    made.ro[0].fire();                   // the thread's size changed
    assert.equal(thread.scrollTop, 840);
    assert.equal(isAtBottom(thread), true);
});

test('a window resize keeps a pinned thread on its last bubble', () => {
    const thread = fakeThread();
    const { made, RO, MO } = fakeObservers();
    const pin = createBottomPin(thread, { ResizeObserver: RO, MutationObserver: MO, now: () => 0 });
    pin.pin(false);
    assert.equal(thread.scrollTop, 700);
    thread.clientHeight = 150;
    made.ro[0].fire();
    assert.equal(thread.scrollTop, 850);
});

test('the player scrolling up is not undone by a resize; scrolling back down pins again', () => {
    const thread = fakeThread();
    const { made, RO, MO } = fakeObservers();
    let t = 0;
    const pin = createBottomPin(thread, { ResizeObserver: RO, MutationObserver: MO, now: () => t });
    pin.pin(false);
    t = 5000;
    thread.scrollTop = 400;              // the player scrolls up
    assert.equal(pin.isPinned(), false);
    thread.clientHeight = 200;
    made.ro[0].fire();
    assert.equal(thread.scrollTop, 400);
    thread.scrollTop = 800;              // back to the bottom
    assert.equal(pin.isPinned(), true);
    thread.clientHeight = 300;
    made.ro[0].fire();
    assert.equal(thread.scrollTop, 700);
});

test('the wheel mid smooth scroll counts as the player at once', () => {
    const thread = fakeThread();
    const { RO, MO } = fakeObservers();
    const pin = createBottomPin(thread, { ResizeObserver: RO, MutationObserver: MO, now: () => 0 });
    pin.pin(true);
    thread.scrollTop = 300;              // inside the smooth window: still pinned
    assert.equal(pin.isPinned(), true);
    thread.fire('wheel');
    thread.scrollTop = 250;
    assert.equal(pin.isPinned(), false);
});

test('watches the choices panel, every bubble and bubbles added later; destroy stops it all', () => {
    const thread = fakeThread();
    const bubble = { nodeType: 1 };
    thread.children = [bubble];
    const choices = { nodeType: 1 };
    const { made, RO, MO } = fakeObservers();
    const pin = createBottomPin(thread, { watch: [choices, null], ResizeObserver: RO, MutationObserver: MO });
    const ro = made.ro[0];
    assert.deepEqual(ro.watched, [thread, choices, bubble]);
    const later = { nodeType: 1 };
    made.mo[0].cb([{ addedNodes: [later, { nodeType: 3 }] }]);
    assert.equal(ro.watched.at(-1), later);
    assert.equal(made.mo[0].target, thread);
    pin.destroy();
    assert.equal(ro.off, true);
    assert.equal(made.mo[0].off, true);
    assert.equal(thread.listeners.scroll, undefined);
});

test('works without ResizeObserver (old browser, node): pin still scrolls', () => {
    const thread = fakeThread();
    const pin = createBottomPin(thread, { ResizeObserver: null, MutationObserver: null });
    pin.pin(false);
    assert.equal(thread.scrollTop, 700);
    pin.destroy();
});

// Opening a thread on its first unread message (m03 phone play, 23 Dec)
// The row and the thread share an offset parent (the thread itself is not positioned)
function heldThread(rowTop, opts) {
    const thread = fakeThread(opts);
    thread.offsetTop = 50;
    return { thread, row: { nodeType: 1, isConnected: true, offsetTop: 50 + rowTop } };
}
const holdPin = (thread) => {
    const { made, RO, MO } = fakeObservers();
    const seen = [];
    return { pin: createBottomPin(thread, { ResizeObserver: RO, MutationObserver: MO, now: () => 0, onUnseen: (b) => seen.push(b) }), ro: made.ro[0], seen };
};

test('openAt puts the first unread row at the top, and the replies filling in leave it there', () => {
    const { thread, row } = heldThread(500);
    const { pin, ro } = holdPin(thread);
    pin.pin(false);
    pin.openAt(row);
    assert.equal(thread.scrollTop, 494);
    thread.clientHeight = 120;           // the choices panel fills in under the thread
    pin.settle();
    ro.fire();
    assert.equal(thread.scrollTop, 494);
    assert.equal(pin.isPinned(), false);
});

test('openAt with everything unread in view goes to the end, then shows the row once the panel shrinks the thread', () => {
    const { thread, row } = heldThread(800);
    const { pin, ro } = holdPin(thread);
    pin.openAt(row);
    assert.equal(thread.scrollTop, 700);
    thread.clientHeight = 120;           // the last rows no longer fit
    ro.fire();
    assert.equal(thread.scrollTop, 794);
    thread.clientHeight = 300;           // the browser pulls the thread back by itself
    thread.scrollTop = 700;
    ro.fire();
    assert.equal(thread.scrollTop, 700);
});

test('the player scrolling, or a new line, ends the hold', () => {
    for (const release of ['touchstart', 'wheel', 'drag']) {
        const { thread, row } = heldThread(400);
        const { pin, ro } = holdPin(thread);
        pin.openAt(row);
        if (release !== 'drag') thread.fire(release);
        thread.scrollTop = 550;
        ro.fire();
        assert.equal(thread.scrollTop, 550, `${release}: left where the player put it`);
    }
    const { thread, row } = heldThread(400);
    const { pin, ro } = holdPin(thread);
    pin.openAt(row);
    pin.pin(false);                      // a line arrives
    assert.equal(thread.scrollTop, 700);
    ro.fire();
    assert.equal(thread.scrollTop, 700);
});

test('settle without a hold goes to the last bubble, as a choices change always did', () => {
    const { thread } = heldThread(400);
    const { pin } = holdPin(thread);
    pin.pin(false);
    thread.clientHeight = 200;
    pin.settle();
    assert.equal(thread._smoothTarget, 1000);
    assert.equal(pin.isPinned(), true);
});

test('unread lines left below the fold are reported until the player reaches the last', () => {
    const { thread, row } = heldThread(800);
    const { pin, ro, seen } = holdPin(thread);
    pin.openAt(row);
    assert.equal(seen.at(-1), false, 'everything unread fits');
    thread.clientHeight = 120;           // the replies fill in: the last rows go below the fold
    ro.fire();
    assert.equal(seen.at(-1), true);
    pin.pageDown();
    assert.equal(thread._smoothTarget, 794 + 96);
    thread.scrollTop = 850;
    assert.equal(seen.at(-1), true, 'still some below');
    thread.scrollTop = 880;
    assert.equal(seen.at(-1), false);
    const n = seen.length;
    thread.scrollTop = 200;              // reading back up later says nothing
    assert.equal(seen.length, n);
});

test('a new line or a redrawn thread ends the unread report and the hold', () => {
    const { thread, row } = heldThread(400);
    const { pin, ro, seen } = holdPin(thread);
    pin.openAt(row);
    assert.equal(seen.at(-1), true);
    pin.pin(false);
    assert.equal(seen.at(-1), false);
    pin.openAt(row);
    row.isConnected = false;
    thread.scrollTop = 397;
    ro.fire();
    assert.equal(thread.scrollTop, 397, 'left alone, not sent to a row that is gone');
});

test('a thread never opened on unread lines reports nothing', () => {
    const { thread } = heldThread(400);
    const { pin, ro, seen } = holdPin(thread);
    pin.pin(false);
    thread.fire('wheel');
    thread.scrollTop = 100;
    ro.fire();
    assert.deepEqual(seen, []);
});

const source = (f) => readFileSync(join(dir, f), 'utf8');
/** Lift one real method out of a class file. */
function lift(file, name) {
    const src = source(file);
    const start = src.search(new RegExp(`^    (async )?${name}\\(`, 'm'));
    assert.ok(start >= 0, `${name} found`);
    return src.slice(start, src.indexOf('\n    }\n', start) + 6).trim();
}

test('the real addMessages opens on opts.openAt, and on the last bubble without it', () => {
    const { addMessages } = new Function(`return { ${lift('phone-chat-ui.js', 'addMessages')} };`)();
    const run = (openAt) => {
        const rows = [], log = [];
        const box = { get lastElementChild() { return rows.at(-1); } };
        addMessages.call({
            elements: { messagesContainer: box },
            addMessage: (type, text) => { rows.push(text); },
            scrollToBottom: () => log.push('bottom'),
            _bottomPin: { openAt: (row) => log.push(row) }
        }, msgs, { openAt });
        return log;
    };
    const msgs = ['one', 'two', 'three'].map(text => ({ type: 'npc', text }));
    assert.deepEqual(run(msgs[1]), ['two']);
    assert.deepEqual(run(null), ['bottom']);
});

test('the real _drawOpenedHistory asks for the first unread NPC row, taken before it is marked read', () => {
    const { draw } = new Function('isVoicedCall', 'threadSpeaks', 'window',
        `return { ${lift('phone-chat-minigame.js', '_drawOpenedHistory').replace('_drawOpenedHistory', 'draw')} };`)(() => false, () => false, {});
    const ask = (rows) => {
        let got;
        draw.call({
            params: {}, ui: { addMessages: (h, o) => { got = o.openAt; } },
            history: { markAllRead: () => rows.forEach(r => { r.read = true; }) }
        }, rows, { conversationHistory: rows, wasPreloadedFirstOpen: false, explicitStartKnot: null, callScreenOnly: false, conversation: {} });
        return got;
    };
    const rows = [
        { type: 'npc', text: 'old', read: true }, { type: 'player', text: 'mine', read: true },
        { type: 'npc', text: 'new 1', read: false }, { type: 'npc', text: 'new 2', read: false }];
    assert.equal(ask(rows)?.text, 'new 1');
    assert.equal(ask(rows), null, 'nothing unread: the last bubble');
});

test('the real addChoices settles the thread, so a hold survives the replies', () => {
    const el = () => ({ dataset: {} });
    const { addChoices } = new Function('document', 'displayDashes', 'numberedChoiceText',
        `return { ${lift('phone-chat-ui.js', 'addChoices')} };`)({ activeElement: null, body: null, createElement: el }, (s) => s, (s) => s);
    const log = [];
    const ui = (pin) => ({
        elements: { choicesContainer: { contains: () => false, appendChild() {}, querySelector: () => null, setAttribute() {} } },
        syncPanelButtons() {}, syncSkipHint() {}, updateChoicesScrollCue() {},
        scrollToBottom: () => log.push('bottom'), _bottomPin: pin
    });
    addChoices.call(ui({ settle: () => log.push('settle') }), [{ text: 'Hi' }]);
    assert.deepEqual(log, ['settle']);
    addChoices.call(ui(null), [{ text: 'Hi' }]);
    assert.deepEqual(log, ['settle', 'bottom']);
});
