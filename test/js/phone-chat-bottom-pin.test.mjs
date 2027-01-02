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
        fire(t, e) { listeners[t]?.(e); },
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
    const { addChoices } = new Function('document', 'displayDashes', 'numberedChoiceText', 'menuHasKinds', 'fillKindButton', 'choicesNeedGate', 'gateOf',
        `return { ${lift('phone-chat-ui.js', 'addChoices')} };`)({ activeElement: null, body: null, createElement: el }, (s) => s, (s) => s, () => false, () => {}, () => false, () => null);
    const log = [];
    const ui = (pin) => ({
        elements: { choicesContainer: { dataset: {}, contains: () => false, appendChild() {}, querySelector: () => null, setAttribute() {} } },
        syncPanelButtons() {}, syncSkipHint() {}, updateChoicesScrollCue() {}, syncInfluence() {},
        scrollToBottom: () => log.push('bottom'), _bottomPin: pin
    });
    addChoices.call(ui({ settle: () => log.push('settle') }), [{ text: 'Hi' }]);
    assert.deepEqual(log, ['settle']);
    addChoices.call(ui(null), [{ text: 'Hi' }]);
    assert.deepEqual(log, ['settle', 'bottom']);
});

// A tall arrival in an open chat starts at its beginning (bl1 hold_tall): a sideways phone's
// thread is 52-66 px and a feedback card about 101 px, so the card used to scroll off the top.
// Rows laid out top to bottom; the thread's scrollHeight follows them.
function chatThread(height = 60) {
    const thread = fakeThread({ content: 0, height });
    thread.offsetTop = 0;
    thread.dataset = {};
    const rows = [];
    const layout = () => { let y = 0; for (const r of rows) { r.offsetTop = y; y += r.h; } thread.scrollHeight = y + (thread.pad || 0); };
    Object.defineProperties(thread, {
        lastElementChild: { get: () => rows.at(-1) || null },
        firstElementChild: { get: () => rows[0] || null }
    });
    const add = (h) => {
        const r = { nodeType: 1, isConnected: true, h, get offsetHeight() { return r.h; }, get nextElementSibling() { return rows[rows.indexOf(r) + 1] || null; } };
        rows.push(r);
        layout();
        return r;
    };
    const grow = (r, h) => { r.h = h; layout(); };
    let t = 0;
    const { made, RO, MO } = fakeObservers();
    const seen = [];
    const pin = createBottomPin(thread, { ResizeObserver: RO, MutationObserver: MO, now: () => t, onUnseen: (b) => seen.push(b) });
    const end = () => thread.scrollHeight - thread.clientHeight;
    return { thread, rows, add, grow, pin, ro: made.ro[0], seen, end, at: (ms) => { t = ms; } };
}
/** The thread as the player last left it: some read lines, then the player's reply. */
function afterReply(height) {
    const c = chatThread(height);
    c.add(200);                          // earlier, read
    c.pin.pin(false);
    c.add(30);                           // the player's reply
    c.pin.pin(false, { follow: true });
    return c;
}

test('a feedback card taller than the area holds at its start with "▼ new"; the dots, the answer and the replies leave it there', () => {
    const c = afterReply(60);
    const card = c.add(101);
    c.ro.fire();                         // the new row's size observer (the card skips its own scroll)
    assert.equal(c.thread.scrollTop, card.offsetTop - 6);
    assert.equal(c.seen.at(-1), true, '"▼ new" shows');
    c.pin.follow(true);                  // the typing dots
    assert.equal(c.thread.scrollTop, card.offsetTop - 6);
    c.add(40);                           // the answer
    c.pin.follow(true);
    assert.equal(c.thread.scrollTop, card.offsetTop - 6);
    c.thread.clientHeight = 52;          // the replies fill in
    c.pin.settle();
    c.ro.fire();
    assert.equal(c.thread.scrollTop, card.offsetTop - 6);
    assert.equal(c.seen.at(-1), true);
    assert.equal(c.thread._smoothTarget, undefined, 'never sent to the end');
});

test('a reply sent while held goes to the end and clears "▼ new"', () => {
    const c = afterReply(60);
    c.add(101);
    c.add(40);
    c.pin.follow(false);
    assert.ok(c.thread.scrollTop < c.end());
    c.add(30);                           // the player's next reply
    c.pin.pin(false, { follow: true });
    assert.equal(c.thread.scrollTop, c.end());
    assert.equal(c.seen.at(-1), false);
    c.add(20);                           // a short answer: the end, as now
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, c.end());
});

test('a burst that fits goes to the end as now; the replies shrinking the area then hold at its first row', () => {
    const c = afterReply(200);
    const card = c.add(101);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, c.end());
    c.add(40);
    c.pin.follow(true);
    assert.equal(c.thread._smoothTarget, c.thread.scrollHeight, 'smooth to the end, as before');
    c.thread.scrollTop = c.end();        // the smooth scroll lands
    assert.deepEqual(c.seen, [], 'no "▼ new" while it all fits');
    c.thread.clientHeight = 60;          // the replies fill in: card and answer no longer fit
    c.pin.settle();
    assert.equal(c.thread.scrollTop, card.offsetTop - 6);
    assert.equal(c.seen.at(-1), true);
});

test('a long typed line follows the typing, then holds its start once taller than the area, without flipping', () => {
    const c = afterReply(60);
    const line = c.add(16);
    const tops = [];
    for (let h = 16; h <= 160; h += 16) {
        c.grow(line, h);
        c.pin.follow(false, { live: true });   // a typing tick
        tops.push(c.thread.scrollTop);
    }
    assert.equal(tops[0], c.end() - (160 - 16), 'first ticks follow the typing to the end');
    const start = line.offsetTop - 6;
    const firstHeld = tops.indexOf(start);
    assert.ok(firstHeld > 0, 'holds once too tall');
    assert.ok(tops.slice(firstHeld).every(t => t === start), 'stays on its start: no flip back to the end');
    assert.ok(tops.slice(0, firstHeld).every((t, i) => i === 0 || t >= tops[i - 1]), 'follows down until then');
});

test('a typed or spoken line is never held above: after a tall card it goes to the line, the card stays only if both fit', () => {
    const c = afterReply(60);
    const card = c.add(101);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, card.offsetTop - 6);
    const line = c.add(20);              // a terminal line starts typing (and speaking)
    c.pin.follow(false, { live: true });
    assert.equal(c.thread.scrollTop, c.end(), 'the line being spoken is in view');
    c.grow(line, 120);
    c.pin.follow(false, { live: true });
    assert.equal(c.thread.scrollTop, line.offsetTop - 6, 'taller than the area: its own start, not the card');
    const two = c.add(20);               // line 2 speaks while held on line 1
    c.pin.follow(false, { live: true });
    assert.ok(c.thread.scrollTop + c.thread.clientHeight >= two.offsetTop + two.h, 'line 2 in view');
    // Both fit: the card stays with the line
    const d = afterReply(200);
    const card2 = d.add(101);
    d.pin.follow(false);
    d.add(40);
    d.pin.follow(false, { live: true });
    assert.ok(d.thread.scrollTop <= card2.offsetTop, 'card and line both in view');
});

test('the player scrolling away is left there: a new line only updates "▼ new"; reaching the end starts a new run', () => {
    const c = afterReply(60);
    const card = c.add(101);
    c.pin.follow(false);
    c.thread.fire('touchstart');         // the player drags the thread up
    c.thread.scrollTop = 100;
    c.thread.fire('touchend');
    c.add(40);
    c.pin.follow(false);
    c.ro.fire();
    c.pin.settle();
    assert.equal(c.thread.scrollTop, 100, 'not moved');
    assert.equal(c.seen.at(-1), true, '"▼ new" says there is more');
    c.at(12000);
    c.thread.fire('wheel');
    c.thread.scrollTop = c.end();        // the answer is over: reads down to the end
    assert.equal(c.seen.at(-1), false);
    const next = c.add(101);             // the next arrival is the new start
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, next.offsetTop - 6);
    assert.ok(next.offsetTop > card.offsetTop);
    // A tap that does not scroll leaves the thread to follow once the finger lifts
    const d = afterReply(60);
    const before = d.thread.scrollTop;
    d.thread.fire('touchstart');
    d.add(20);
    d.pin.follow(false);
    assert.equal(d.thread.scrollTop, before, 'not moved under the finger');
    d.thread.fire('touchend');
    assert.equal(d.thread.scrollTop, d.end());
});

test('"▼ new" pages down from a hold; the dots after it do not pull the thread back', () => {
    const c = afterReply(60);
    c.add(101);
    c.add(40);
    c.pin.follow(false);
    const held = c.thread.scrollTop;
    c.pin.pageDown();
    c.thread.scrollTop = c.thread._smoothTarget;   // part way down
    c.pin.follow(true);                  // dots
    assert.equal(c.thread.scrollTop, held + 36);
    assert.equal(c.thread._smoothTarget, held + 36, 'no new scroll aimed at the end');
});

test('history drawn with markRead opens on its end; a call pins every line to the end as before', () => {
    const c = chatThread(60);
    c.pin.pin(false);                    // the thread is drawn afresh
    c.pin.markRead();
    c.add(101); c.add(101);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, c.end());
    assert.deepEqual(c.seen, []);
    const call = chatThread(60);
    call.pin.pin(false);
    call.add(101);
    call.pin.pin(false);
    call.ro.fire();
    assert.equal(call.thread.scrollTop, call.end());
    assert.equal(call.thread.dataset.pinFollow, undefined, 'pretext-chrome still scrolls a call');
    call.pin.follow(false);
    assert.equal(call.thread.dataset.pinFollow, '');
    call.pin.destroy();
    assert.equal(call.thread.dataset.pinFollow, undefined);
});

test('a hold that lands during a smooth scroll stops that scroll first, so its events do not end the hold', () => {
    const c = afterReply(60);
    c.at(0);
    const first = c.add(20);
    c.pin.follow(true);                  // smooth to the end, still under way
    c.at(100);
    c.thread._top = 200;                 // part way
    c.add(101);
    c.ro.fire();
    assert.equal(c.thread._smoothTarget, 200, 'stopped where it was');
    assert.equal(c.thread.scrollTop, first.offsetTop - 6, 'held on the first row since the reply');
    c.thread.scrollTop = c.thread.scrollTop + 2;   // a late event of its own
    c.ro.fire();
    assert.equal(c.thread.scrollTop, first.offsetTop - 6, 'still held');
});

// R1 fixes (bl1 hold_tall)
const inView = (c, r) => c.thread.scrollTop <= r.offsetTop && r.offsetTop + r.h <= c.thread.scrollTop + c.thread.clientHeight;

test('M1: a tap on a held card does not end the hold; a line arriving under the finger shows once it lifts', () => {
    const c = afterReply(60);
    const card = c.add(101);
    c.ro.fire();
    c.thread.fire('touchstart');         // the player taps the card, no scroll
    const line = c.add(20);              // a typed or spoken line starts
    c.pin.follow(false, { live: true });
    assert.equal(c.thread.scrollTop, card.offsetTop - 6, 'not moved while the finger is down');
    c.thread.fire('touchend');
    assert.ok(inView(c, line), 'the line is in view');
    const two = c.add(20);
    c.pin.follow(false, { live: true });
    assert.ok(inView(c, two), 'and the next one');
});

test('M2: leaving a hold by the scrollbar, then reaching the end, follows again', () => {
    const c = afterReply(60);
    c.add(101);
    c.add(40);
    c.pin.follow(false);
    c.at(12000);
    c.thread.scrollTop = c.thread.scrollTop + 20;   // a scrollbar drag: no wheel, no touch
    c.thread.scrollTop = c.end();
    assert.equal(c.seen.at(-1), false);
    const line = c.add(20);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, c.end());
    assert.ok(inView(c, line));
    assert.equal(c.seen.at(-1), false, 'no "▼ new" at the end');
});

test('M3: a chat that trickles in with no reply keeps moving, the new line in view', () => {
    const c = chatThread(300);
    c.pin.pin(false);
    for (let i = 1; i <= 9; i++) {
        c.at(i * 12000);
        const line = c.add(50);
        c.pin.follow(false);
        assert.ok(inView(c, line), `line ${i} in view`);
    }
    assert.ok(!c.seen.includes(true), 'no "▼ new"');
});

test('M3: a held thread moves on once what it held on was read; a tall card or a fresh one never counts as read', () => {
    const c = afterReply(60);
    const a = c.add(40);
    const b = c.add(40);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, a.offsetTop - 6, 'landing together: held at the first');
    c.at(12000);
    c.add(20);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, b.offsetTop - 6, 'the first was read: on to the second');
    const d = afterReply(60);
    const card = d.add(101);
    d.pin.follow(false);
    d.at(12000);
    d.add(40);
    d.pin.follow(false);
    assert.equal(d.thread.scrollTop, card.offsetTop - 6, 'never in full view: still held');
    d.at(12500);
    d.add(40);                           // a resize or a quick line does not move it either
    d.ro.fire();
    assert.equal(d.thread.scrollTop, card.offsetTop - 6);
});

test('G4: a five-bubble answer landing 1.4 s apart stays at its first bubble until the player moves', () => {
    // Sarah's answer in biometric_breach at 844x390: the area is 246 px while typing, 117 once the replies are back
    const c = afterReply(246);
    const t0 = 20000;                    // the player took a while to reply
    const heights = [91, 114, 91, 91, 114];
    let first = null;
    heights.forEach((h, i) => {
        c.at(t0 + i * 1400);
        const row = c.add(h);
        first ||= row;
        c.pin.follow(false);
        if (i >= 2) assert.equal(c.thread.scrollTop, first.offsetTop - 6, `bubble ${i + 1}: still at the first`);
    });
    c.thread.clientHeight = 117;
    c.pin.settle();
    c.ro.fire();
    assert.equal(c.thread.scrollTop, first.offsetTop - 6, 'the replies leave it there');
    assert.equal(c.seen.at(-1), true, '"▼ new" shows');
    c.at(t0 + 60000);                    // reading takes as long as it takes
    c.ro.fire();
    assert.equal(c.thread.scrollTop, first.offsetTop - 6);
});

test('G5: paging to the end while bubbles still land keeps the ones on screen; the later ones wait under "▼ new"', () => {
    const c = afterReply(246);
    const heights = [91, 114, 91, 91, 114];
    const rows = [];
    heights.forEach((h, i) => {
        c.at(20000 + i * 1400);
        rows.push(c.add(h));
        c.pin.follow(false);
        if (i === 2) {                   // held at the first by now: the tap reaches the end as it stands
            c.pin.pageDown();
            c.thread.scrollTop = c.end();
            c.thread.fire('scroll');
            assert.ok(inView(c, rows[1]) && inView(c, rows[2]), 'bubbles 2 and 3 on screen');
        }
        if (i > 2) assert.equal(c.thread.scrollTop, rows[1].offsetTop - 6, `bubble ${i + 1}: still at the second`);
    });
    assert.equal(c.seen.at(-1), true, '"▼ new" shows');
    c.at(60000);                         // read to the end long after the last: all of it is read
    c.thread.fire('wheel');
    c.thread.scrollTop = c.end();
    c.thread.fire('scroll');
    c.at(60500);
    const next = c.add(200);
    c.pin.follow(false);
    assert.ok(inView(c, next));
});

test('G5: a bubble a few px off the top after that tap still counts as on screen; a tall one read to its end does not', () => {
    const c = afterReply(200);
    const a = c.add(100);
    c.add(100);                          // 6 + 200: the tap moves the thread by the last few px
    c.pin.follow(false);
    c.pin.pageDown();
    c.thread.scrollTop = c.end();
    c.thread.fire('scroll');
    c.at(1400);
    c.add(100);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, a.offsetTop - 6);
    const d = afterReply(100);
    d.add(300);
    d.pin.follow(false);
    d.thread.fire('wheel');
    d.thread.scrollTop = d.end();
    d.thread.fire('scroll');
    d.at(1400);
    const next = d.add(60);
    d.pin.follow(false);
    assert.ok(inView(d, next), 'the tall one is not pulled back to its top');
});

test('G5: after that tap, a text landing much later is the new start, never held under a bubble already read', () => {
    const answer = () => {
        const c = afterReply(151);
        // 240 px in 151: after the tap the second bubble is 9 px off the top
        [80, 80, 80].forEach((h, i) => { c.at(20000 + i * 1400); c.add(h); c.pin.follow(false); });
        c.at(25000);
        c.pin.pageDown();
        c.thread.scrollTop = c.end();
        c.thread.fire('scroll');
        return c;
    };
    const c = answer();
    c.at(90000);
    const text = c.add(60);
    c.pin.follow(false);
    assert.ok(inView(c, text));
    assert.equal(c.thread.scrollTop, c.end());
    const d = answer();                  // a second answer's bubbles still hold at their own first
    d.at(90000);
    const one = d.add(100);
    d.pin.follow(false);
    d.at(91400);
    d.add(100);
    d.pin.follow(false);
    assert.equal(d.thread.scrollTop, one.offsetTop - 6);
    const e = answer();                  // reopened on an unread row: that row is not read by the earlier tap
    const row = e.add(100);
    e.add(100);
    e.pin.openAt(row);
    e.at(90000);
    e.add(100);
    e.pin.follow(false);
    assert.ok(e.thread.scrollTop <= row.offsetTop + 100 - 6, 'nothing unread skipped');
});

test('G4: rows landing together after a quiet spell are never counted as read themselves', () => {
    const c = chatThread(300);
    c.pin.pin(false);
    c.add(50);
    c.pin.follow(false);
    c.at(12000);
    const a = c.add(200);
    c.add(200);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, a.offsetTop - 6, 'past the read line, at the first new one');
    const d = chatThread(300);           // an empty thread: both landed just now
    d.at(20000);
    const one = d.add(200);
    d.add(200);
    d.pin.follow(false);
    assert.equal(d.thread.scrollTop, Math.max(0, one.offsetTop - 6));
});

test('G4: a row landing 9 s after the last one still leaves the hold alone', () => {
    const c = afterReply(120);
    const a = c.add(80);
    c.add(80);
    c.pin.follow(false);
    c.at(9000);
    c.add(80);
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, a.offsetTop - 6);
});

test('a flick lifted before its scroll event is not undone, though a line arrived under the finger', () => {
    for (const heldFirst of [true, false]) {
        const c = afterReply(60);
        if (heldFirst) { c.add(101); c.pin.follow(false); }
        c.thread.fire('touchstart');
        c.add(20);
        c.pin.follow(false);
        const top = c.thread.scrollTop - 40;
        c.thread._top = top;             // the browser moved it; the event comes later
        c.thread.fire('touchend');
        assert.equal(c.thread.scrollTop, top, heldFirst ? 'from a hold' : 'from the end');
        c.thread.fire('scroll');
        c.add(20);
        c.pin.follow(false);
        assert.equal(c.thread.scrollTop, top, 'a later line leaves it too');
    }
});

test('a tap while a line is still gliding in finishes the scroll, and later lines follow', () => {
    const c = afterReply(100);
    c.thread.scrollTop = c.end();
    c.add(50);
    c.pin.follow(true);                  // a smooth scroll starts
    c.thread._top = c.end() - 20;        // and the tap would stop it here
    c.thread.fire('touchstart');
    c.thread.fire('scroll');
    c.thread.fire('touchend');
    assert.equal(c.thread.scrollTop, c.end());
    const line = c.add(20);
    c.pin.follow(false);
    assert.ok(inView(c, line));
});

test('two fingers: the thread waits for the last to lift; a touch whose end is lost does not outlive a reply', () => {
    const c = afterReply(60);
    c.thread.fire('touchstart', { touches: [1] });
    const line = c.add(20);
    c.pin.follow(false);
    const top = c.thread.scrollTop;
    c.thread.fire('touchstart', { touches: [1, 2] });
    c.thread.fire('touchend', { touches: [2] });
    assert.equal(c.thread.scrollTop, top, 'one finger still down');
    c.thread.fire('touchend', { touches: [] });
    assert.ok(inView(c, line));
    c.thread.fire('touchstart', { touches: [1] });
    c.pin.pin(false, { follow: true });
    const next = c.add(20);
    c.pin.follow(false);
    assert.ok(inView(c, next));
});

test('only the thread\'s bottom margin is hidden: no "▼ new", until a line really is below', () => {
    const c = afterReply(100);
    c.thread.pad = 10;
    const card = c.add(50);
    c.pin.follow(false);
    c.add(40);                           // 6 + 50 + 40 shows whole; the margin under it does not
    c.pin.follow(false);
    assert.equal(c.thread.scrollTop, card.offsetTop - 6, 'the card keeps its top');
    assert.equal(c.seen.at(-1) ?? false, false, 'every word is in view');
    c.add(30);
    c.pin.follow(false);
    assert.equal(c.seen.at(-1), true);
});

test('a touch whose element is removed before it lifts still ends: the lines that waited are shown', () => {
    const c = afterReply(60);
    const on = {};
    const cursor = { addEventListener(t, fn) { on[t] = fn; } };
    c.thread.fire('touchstart', { target: cursor, touches: [1] });
    const line = c.add(20);
    c.pin.follow(false);
    on.touchend({ touches: [] });        // the thread itself never hears it
    assert.ok(inView(c, line));
    const top = c.thread.scrollTop;
    c.thread.fire('touchend', { touches: [] });   // heard twice when the element is still there
    const next = c.add(20);
    c.pin.follow(false);
    assert.ok(c.thread.scrollTop > top && inView(c, next), 'not taken for the player moving');
});
