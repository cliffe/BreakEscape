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

test('mashing never locks the replies: quick taps are dropped for 1500 ms after they appear, then one picks', () => {
    for (const gap of [250, 400, 490]) {
        const run = [[990]];
        while (run.at(-1)[0] + gap < 2500) run.push([run.at(-1)[0] + gap]);
        assert.equal(after(run).isStray(), true, `${gap} ms apart, inside the cap`);
        assert.equal(after([...run, [run.at(-1)[0] + gap]]).isStray(), false, `${gap} ms apart, past the cap`);
    }
});

test('a run that starts on something over the chat is timed from that press, however old the replies are', () => {
    const g = new ChoiceTapGuard();
    g.choicesNow(['1. Yes'], 1000);
    g.press(X, Y, 9000, true);
    for (const at of [9300, 9600, 9900, 10200, 10490]) {
        g.press(X, Y, at);
        assert.equal(g.isStray(), true, `${at}`);
    }
    g.press(X, Y, 10700);
    assert.equal(g.isStray(), false);
});

test('a tap elsewhere soon after Skip picks once the replies have been up a moment', () => {
    assert.equal(after([[990], [1300, X + 200, Y]]).isStray(), false);
});

test('a single tap as the line runs on by itself does not pick; a read one does', () => {
    assert.equal(after([[950]]).isStray(), true, 'began before the replies');
    assert.equal(after([[1150]]).isStray(), true, 'too soon to have seen them');
    assert.equal(after([[1300]]).isStray(), false);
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
function rig(t) {
    const real = globalThis.performance;
    let now = 1000;
    Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true, writable: true });
    document.body.innerHTML = '<div id="c"><button id="skip"></button><div id="box"></div></div><button id="keep"></button>';
    const container = document.getElementById('c'), box = document.getElementById('box');
    const picks = [], added = [];
    guardChoiceTaps({ container, addEventListener: (el, ty, h, o) => { added.push([el, ty, h, o]); el.addEventListener(ty, h, o); } }, box, '.r');
    box.addEventListener('click', (e) => picks.push(e.target.textContent));
    t.after(() => {
        added.forEach(([el, ty, h, o]) => el.removeEventListener(ty, h, o));
        Object.defineProperty(globalThis, 'performance', { value: real, configurable: true, writable: true });
    });
    const fire = (el, type, detail, landed) => {
        const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: X, clientY: Y, detail });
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
    for (const [file, sel, rep] of [
        ['minigames/person-chat/person-chat-minigame.js', '.person-chat-choice-button', /if \(e\.repeat\) return;[^\n]*\s+\/\/ numKey/],
        ['minigames/phone-chat/phone-chat-minigame.js', '.choice-button', /if \(event\.repeat\) break;[^\n]*\s+this\._chooseOnce/]
    ]) {
        const src = readFileSync(join(js, file), 'utf8');
        assert.ok(src.includes(`guardChoiceTaps(this, this.ui.elements.choicesContainer, '${sel}')`), file);
        assert.match(src, rep, file);
    }
});

// Late taps, part 2: a finger gets 500 ms, and a run of taps on the lines carries on onto the replies for a while
const shown = (at = 1000) => { const g = new ChoiceTapGuard(); g.choicesNow(['1. Yes', '2. No'], at); return g; };

test('a finger on a reply in its first 500 ms is stray; a mouse or pen keeps 250 ms', () => {
    const touch = (ms) => { const g = shown(); g.press(X, Y, 1000 + ms, false, { touch: true }); return g.isStray(); };
    const mouse = (ms) => { const g = shown(); g.press(X, Y, 1000 + ms); return g.isStray(); };
    assert.equal(touch(499), true);
    assert.equal(touch(500), false);
    assert.equal(mouse(249), true);
    assert.equal(mouse(250), false);
});

test('habit: taps on the lines carry on onto the replies, never past 1500 ms after they appear', () => {
    const g = new ChoiceTapGuard();
    const lines = { touch: true, lines: true };
    g.press(X, Y, 300, false, lines);
    g.press(X, Y, 975, false, lines);              // 25 ms before the replies
    g.choicesNow(['1. Yes', '2. No'], 1000);
    g.press(X, Y, 1674, false, { touch: true });    // on reply 1, 674 ms after: the old habit
    assert.equal(g.isStray(), true, '674 ms');
    g.press(X, Y, 2374, false, { touch: true });    // the run goes on
    assert.equal(g.isStray(), true, '1374 ms');
    g.press(X, Y, 2500, false, { touch: true });    // 126 ms later, but the cap is reached
    assert.equal(g.isStray(), false, 'released at 1500 ms');
});

test('habit: a pause of 900 ms ends the run', () => {
    const g = new ChoiceTapGuard();
    g.press(X, Y, 950, false, { touch: true, lines: true });
    g.choicesNow(['1. Yes', '2. No'], 1000);
    g.press(X, Y, 1850, false, { touch: true });
    assert.equal(g.isStray(), false);
});

test('habit: a deliberate pick more than 48 px from the habit tap is judged by time alone', () => {
    const g = new ChoiceTapGuard();
    g.press(X, Y, 975, false, { touch: true, lines: true });
    g.choicesNow(['1. Yes', '2. No'], 1000);
    g.press(X, Y + 49, 1600, false, { touch: true });
    assert.equal(g.isStray(), false);
});

test('habit: a press before on a reply, on Skip or over the chat starts no run', () => {
    for (const [what, opts] of [['reply or Skip', { touch: true }], ['over the chat', { touch: true, lines: true }]]) {
        const g = new ChoiceTapGuard();
        g.press(X, Y, 400, what === 'over the chat', opts);
        g.choicesNow(['1. Yes', '2. No'], 1000);
        g.press(X, Y, 1050 + 500, false, { touch: true });
        assert.equal(g.isStray(), false, what);
    }
});

test('wired up: a finger is read from pointerType; a tap on the lines then on the reply is habit; keyboard passes', async (t) => {
    const r = rig(t);
    const lines = document.createElement('div');
    lines.id = 'lines';
    r.el('c').prepend(lines);
    const down = (el, pointerType) => {
        const e = new dom.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: X, clientY: Y });
        Object.defineProperty(e, 'pointerType', { value: pointerType });
        el.dispatchEvent(e);
    };
    r.at(1000); await r.offer('<button class="r">1. Yes</button>');
    const reply = r.box.querySelector('.r');
    r.at(1400); down(reply, 'touch'); r.fire(reply, 'click', 1);
    assert.deepEqual(r.picks, [], 'touch, 400 ms');
    r.at(1400); down(reply, 'mouse'); r.fire(reply, 'click', 1);
    assert.deepEqual(r.picks, ['1. Yes'], 'mouse, 400 ms');
    r.at(1980); down(lines, 'touch');
    r.at(2000); await r.offer('<button class="r">1. No</button>');
    const next = r.box.querySelector('.r');
    r.at(2700); down(next, 'touch'); r.fire(next, 'click', 1);
    assert.deepEqual(r.picks, ['1. Yes'], 'habit run from the lines');
    r.fire(next, 'click', 0);
    assert.deepEqual(r.picks, ['1. Yes', '1. No'], 'keyboard');
});

test('wired up: a tap on the phone Skip slot (a span with its own tap area) starts no habit run', async (t) => {
    const r = rig(t);
    const slot = document.createElement('span');
    slot.className = 'phone-skip-slot';
    r.el('c').prepend(slot);
    r.at(1980); r.fire(slot, 'pointerdown', 0);
    r.at(2000); await r.offer('<button class="r">1. Yes</button>');
    const reply = r.box.querySelector('.r');
    r.at(2600); r.press(reply);
    assert.deepEqual(r.picks, ['1. Yes']);
});

test('wired up: a tap on "more choices" or "new" starts no habit run, and ends one', async (t) => {
    for (const cls of ['choices-more-cue', 'thread-more-cue']) {
        const r = rig(t);
        const lines = document.createElement('div'), cue = document.createElement('div');
        cue.className = cls;
        r.el('c').prepend(lines, cue);
        r.at(1980); r.fire(cue, 'pointerdown', 0);
        r.at(2000); await r.offer('<button class="r">1. Yes</button>');
        r.at(2600); r.press(r.box.querySelector('.r'));
        assert.deepEqual(r.picks, ['1. Yes'], `${cls} starts none`);
        r.at(4900); r.fire(lines, 'pointerdown', 0);
        r.at(5000); await r.offer('<button class="r">1. No</button>');
        r.at(5300); r.fire(cue, 'pointerdown', 0);
        r.at(5900); r.press(r.box.querySelector('.r'));
        assert.deepEqual(r.picks, ['1. Yes', '1. No'], `${cls} ends one`);
    }
});
