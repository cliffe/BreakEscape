// Person-chat: a Skip pressed while a fresh line is still waiting for its voice is kept (and never skips two
// lines), and Space / Continue / a tap closes the chat on its final "Conversation ended" line.
// Methods are lifted out of the source and run on a fake `this`.
// Run with: node test/js/person-chat-skip-queue-and-close.test.mjs
// (PC_SRC=<path> reads another copy of the source, to prove the tests fail on an older one.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

console.log = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(process.env.PC_SRC || join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js'), 'utf8');
function method(name, params = {}) {
    const m = src.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}(?=\\n|\\s*/\\*\\*)`));
    assert.ok(m, `${name} found`);
    return new Function(...Object.keys(params), `return function (${m[1]}) {\n${m[2]}\n};`)(...Object.values(params));
}

const schedule = method('scheduleDialogueAdvance', {
    DIALOGUE_AUTO_ADVANCE_DELAY: 3000, isSessionOverlayShowing: () => false, onSessionOverlayClosed: () => () => {}
});
const skip = method('handleContinueButtonClick', { LINE_PRESS_GUARD_MS: 280 });
const advanceNow = method('_advanceNow');

// A fake chat. showLine() is what displayDialogueBlocksSequentially does right after it shows a line.
function chat(extra = {}) {
    const self = {
        pendingContinueCallback: null, autoAdvanceTimer: null, isClickThroughMode: false,
        _lineSeq: 0, _awaitingAdvanceSeq: null, _skipQueuedFor: null, _conversationOverAt: 0,
        params: {}, gameState: { isActive: true }, choices: 0, calls: [],
        ttsManager: { stop() {} },
        ui: { getChoiceButtons: () => new Array(self.choices) },
        closeByPlayer() { self.calls.push('closeByPlayer'); },
        complete(v) { self.calls.push('complete:' + v); },
        showLine() { self._lineSeq++; self._awaitingAdvanceSeq = self._lineSeq; self._conversationOverAt = 0; },
        schedule(cb, d) { return schedule.call(self, cb, d); },
        skip() { return skip.call(self); },
        _advanceNow() { return advanceNow.call(self); },
        ...extra
    };
    return self;
}
const realSetTimeout = global.setTimeout;
const realClearTimeout = global.clearTimeout;
function withFakeTimers(fn) {
    const armed = [];
    global.setTimeout = (f, d) => { armed.push({ f, d }); return armed.length; };
    global.clearTimeout = () => {};
    try { return fn(armed); } finally { global.setTimeout = realSetTimeout; global.clearTimeout = realClearTimeout; }
}

test('a Skip pressed before the line is scheduled runs its advance at once, with no timer', () => withFakeTimers((armed) => {
    const c = chat(); let ran = 0;
    c.showLine();
    c.skip();
    assert.equal(ran, 0);
    c.schedule(() => ran++, 3000);
    assert.equal(ran, 1);
    assert.equal(armed.length, 0, 'no timer armed');
    assert.equal(c.pendingContinueCallback, null);
}));

test('the queued Skip also runs at once in click-through mode', () => withFakeTimers((armed) => {
    const c = chat({ isClickThroughMode: true }); let ran = 0;
    c.showLine(); c.skip();
    c.schedule(() => ran++, 3000);
    assert.equal(ran, 1);
    assert.equal(c.pendingContinueCallback, null);
}));

test('two quick Skips before scheduling run the advance once, and the next line is not skipped', () => withFakeTimers((armed) => {
    const c = chat(); let ran = 0, nextRan = 0;
    c.showLine();
    c.skip(); c.skip();
    c.schedule(() => { ran++; c.showLine(); c.schedule(() => nextRan++, 3000); }, 3000);
    assert.equal(ran, 1);
    assert.equal(nextRan, 0, 'the next line waits for its own press');
    assert.equal(armed.length, 1, 'the next line arms its timer normally');
    assert.equal(typeof c.pendingContinueCallback, 'function');
}));

test('a Skip with the advance already scheduled still just runs it', () => withFakeTimers((armed) => {
    const c = chat(); let ran = 0;
    c.showLine();
    c.schedule(() => ran++, 3000);
    c.skip();
    assert.equal(ran, 1);
}));

test('a schedule that comes with no new line neither spends nor creates a queued Skip', () => withFakeTimers((armed) => {
    const c = chat(); let closed = 0, ran = 0;
    c.showLine();
    c.schedule(() => ran++, 3000);      // line 1 scheduled normally
    c.pendingContinueCallback = null;   // ...and its timer has fired
    c.skip();                           // a press with nothing waiting is not queued for later
    c.schedule(() => closed++, 100);    // e.g. the exit_conversation close: no new line
    assert.equal(closed, 0);
    assert.equal(armed.length, 2, 'the close arms its own timer');
    c.pendingContinueCallback = null;   // (the close timer is still pending: the next line replaces it)
    c.showLine(); c.skip();             // a new line's own Skip is still kept
    c.schedule(() => ran++, 3000);
    assert.equal(ran, 1);
}));

test('a queued Skip never fires on a later line after the chat moved on', () => withFakeTimers((armed) => {
    const c = chat(); let ran = 0;
    c.showLine(); c.skip();      // line 1 skipped, then cleaned up before it was scheduled
    c.showLine();                // line 2 shown
    c.schedule(() => ran++, 3000);
    assert.equal(ran, 0, 'line 2 is not skipped by a press made on line 1');
    assert.equal(armed.length, 1);
}));

test('a schedule with no line shown at all does not turn a press into a skip', () => withFakeTimers((armed) => {
    const c = chat(); let ran = 0;
    c.skip();                    // nothing shown, nothing awaiting
    c.schedule(() => ran++, 3000);
    assert.equal(ran, 0);
    assert.equal(armed.length, 1);
}));

// ---- the real line flow: displayDialogueBlocksSequentially + the real scheduleDialogueAdvance / handleContinueButtonClick ----
// (jsdom + the real module, a fake `this` on the real prototype, a fake ttsManager whose play() resolves on demand)
import { JSDOM } from 'jsdom';
import { pathToFileURL } from 'node:url';
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = function () { return anything(); };
const { PersonChatMinigame } = await import(pathToFileURL(process.env.PC_SRC || join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js')).href);
const flush = () => new Promise(r => setImmediate(r));

async function realFlow(fn) {
    const realNow = Date.now; let clock = 1_000_000;
    Date.now = () => clock;
    const armed = [];
    global.setTimeout = (f, d) => { armed.push({ f, d }); return armed.length; };
    global.clearTimeout = () => {};
    try {
        const shown = [], plays = [], stops = [];
        const self = Object.create(PersonChatMinigame.prototype);
        Object.assign(self, {
            _cleanedUp: false, _lineSeq: 0, _awaitingAdvanceSeq: null, _skipQueuedFor: null, _lineShownAt: 0,
            _skipWake: null, _conversationOverAt: 0, isClickThroughMode: false, pendingContinueCallback: null,
            autoAdvanceTimer: null, params: {}, gameState: { isActive: true }, npcId: 'n', npc: { id: 'n', displayName: 'N', voice: { name: 'Kore' } },
            characters: {}, isProcessingDialogue: false,
            ui: { showDialogue: (t) => shown.push(t), getChoiceButtons: () => [] },
            ttsManager: {
                stop: () => stops.push(clock),
                preload() {},
                play(_id, text, opts) { return new Promise(res => plays.push({ text, opts, res })); }
            }
        });
        const blocks = [{ speaker: 'n', text: 'one\ntwo\nthree\nfour' }];
        const start = () => self.displayDialogueBlocksSequentially(blocks, {}, 0, 0, '');
        await fn({ self, shown, plays, stops, armed, start, tick: (ms) => { clock += ms; }, flush });
    } finally {
        Date.now = realNow; global.setTimeout = realSetTimeout; global.clearTimeout = realClearTimeout;
    }
}

test('a second press just after a new line appears does not skip that line', () => realFlow(async (t) => {
    t.start(); await t.flush();
    t.plays[0].res(1000); await t.flush();          // line 1 voiced, advance scheduled
    assert.equal(t.armed.length, 1);
    t.tick(3000); t.self.handleContinueButtonClick();   // press 1: shows line 2
    assert.equal(t.shown.length, 2);
    t.tick(80); t.self.handleContinueButtonClick();     // press 2, 80 ms later: meant for line 1
    await t.flush();
    t.plays[1].res(1000); await t.flush();          // line 2's voice starts
    assert.equal(t.shown.length, 2, 'line 2 is not skipped');
    assert.equal(t.armed.length, 2, 'line 2 armed its own advance');
    t.tick(400); t.self.handleContinueButtonClick();    // a deliberate press later does skip it
    assert.equal(t.shown.length, 3);
}));

test('a Skip pressed while the voice is loading advances at once, cuts the voice and skips exactly one line', () => realFlow(async (t) => {
    t.start(); await t.flush();
    assert.equal(t.plays.length, 1, 'line 1 voice requested');
    t.tick(500); t.self.handleContinueButtonClick();    // play() still pending
    await t.flush();
    assert.equal(t.shown.length, 2, 'advanced before play() resolved');
    assert.ok(t.stops.length >= 1, 'the voice was stopped');
    assert.equal(t.plays[0].opts.cancelled(), true, 'a clip still loading is dropped unplayed (read after the schedule ran)');
    t.plays[0].res(null); await t.flush();            // the stale load finishes
    assert.equal(t.shown.length, 2, 'the stale flow advances nothing more');
    t.plays[1].res(1000); await t.flush();
    assert.equal(t.shown.length, 2, 'line 2 is not skipped');
    assert.equal(t.armed.length, 1, 'line 2 armed its own advance');
}));

test('a Skip on a voiced last line keeps its late-loading voice silent after the advance runs into choices', () => realFlow(async (t) => {
    t.self.displayDialogueBlocksSequentially = PersonChatMinigame.prototype.displayDialogueBlocksSequentially;
    const blocks = [{ speaker: 'n', text: 'only' }];
    t.self.showCurrentDialogue = () => {};
    let choicesShown = 0;
    // the continuation after the last line shows choices: _lineSeq does not change
    const real = t.self.displayDialogueBlocksSequentially;
    t.self.displayDialogueBlocksSequentially = function (b, r, bi, li, acc) {
        if (li >= 1) { choicesShown++; return; }
        return real.call(this, b, r, bi, li, acc);
    };
    t.self.displayDialogueBlocksSequentially(blocks, {}, 0, 0, '');
    await t.flush();
    assert.equal(t.plays.length, 1, 'the last line asked for its voice');
    const seq = t.self._lineSeq;
    t.tick(500); t.self.handleContinueButtonClick();    // Skip while the fetch is pending
    await t.flush();
    assert.equal(choicesShown, 1, 'the advance ran into the choices');
    assert.equal(t.self._lineSeq, seq, 'the choices left _lineSeq unchanged');
    // the fetch finishes: play() would now start audio, and asks cancelled() first
    assert.equal(t.plays[0].opts.cancelled(), true, 'the skipped line stays silent');
    t.plays[0].res(1000); await t.flush();
    assert.equal(choicesShown, 1, 'nothing advances twice');
}));

test('a flow made stale by a newer line returns without using up a skip or running its callback', () => realFlow(async (t) => {
    t.start(); await t.flush();                        // line 1 waiting on play()
    t.self.pendingContinueCallback = null;
    t.self.displayDialogueBlocksSequentially([{ speaker: 'n', text: 'jump\nmore' }], {}, 0, 0, '');   // a knot jump shows another line
    await t.flush();
    t.tick(500); t.self.handleContinueButtonClick();    // press aimed at the jumped-to line
    t.plays[0].res(1000); await t.flush();            // the old flow wakes up
    assert.ok(!t.shown.includes('one\ntwo'), 'the old flow showed nothing');
}));

test('a held Space is one press: repeats neither close the chat nor reach the player', () => {
    const onKey = method('onChatKeydown');
    const c = { gameState: { isActive: true }, calls: 0, ui: { getChoiceButtons: () => [] }, handleContinueButtonClick() { c.calls++; } };
    const ev = (repeat) => { const r = { key: ' ', code: 'Space', repeat, target: { tagName: 'DIV' }, stopped: 0, prevented: 0 }; r.preventDefault = () => r.prevented++; r.stopPropagation = () => r.stopped++; return r; };
    const a = ev(false), b = ev(true);
    onKey.call(c, a); onKey.call(c, b);
    assert.equal(c.calls, 1);
    assert.deepEqual([b.prevented, b.stopped], [1, 1], 'the repeat is still swallowed');
});

// ---- the final line ----
const NOW = 1_000_000;
function withClock(t, fn) { const real = Date.now; Date.now = () => t; try { return fn(); } finally { Date.now = real; } }

test('Space or Continue on the conversation-over line, after a beat, closes like the X', () => {
    const c = chat({ _conversationOverAt: NOW });
    withClock(NOW + 500, () => c.skip());
    assert.deepEqual(c.calls, ['closeByPlayer']);
});

test('with disableClose the conversation-over line completes the chat as a success', () => {
    const c = chat({ _conversationOverAt: NOW, params: { disableClose: true } });
    withClock(NOW + 500, () => c.skip());
    assert.deepEqual(c.calls, ['complete:true']);
    const idle = chat({ _conversationOverAt: NOW, params: { disableClose: true }, gameState: { isActive: false } });
    withClock(NOW + 500, () => idle.skip());
    assert.deepEqual(idle.calls, []);
});

test('within 400 ms of the conversation-over line, a press does nothing', () => {
    const c = chat({ _conversationOverAt: NOW });
    withClock(NOW + 399, () => c.skip());
    assert.deepEqual(c.calls, []);
});

test('on the conversation-over line, a pending callback or visible choices behave as before', () => {
    let ran = 0;
    const a = chat({ _conversationOverAt: NOW, pendingContinueCallback: () => ran++ });
    withClock(NOW + 500, () => a.skip());
    assert.equal(ran, 1);
    assert.deepEqual(a.calls, []);
    const b = chat({ _conversationOverAt: NOW, choices: 2 });
    withClock(NOW + 500, () => b.skip());
    assert.deepEqual(b.calls, []);
});

test('a later line shown clears the conversation-over state, so Skip no longer closes', () => {
    const c = chat({ _conversationOverAt: NOW });
    c.showLine();
    withClock(NOW + 500, () => c.skip());
    assert.deepEqual(c.calls, []);
});

test('the conversation-over line is stamped when shown, and the button reads Close', () => {
    const shown = [];
    const self = { _pretext: null, params: {}, ui: { showDialogue: (t, s) => shown.push([t, s]), setContinueLabel: (t) => shown.push(['label', t]), setSkipAllVisible: () => {} }, _conversationOverAt: 0 };
    withClock(NOW, () => method('showConversationOverMessage', { whenSessionOverlayClosed: () => new Promise(() => {}), END_PROMPT: 'Tap Close or press Space.', endPromptFor: () => 'Tap Close or press Space.' })
        .call(self, 'Tap Close or press Space.'));
    assert.equal(self._conversationOverAt, NOW);
    assert.deepEqual(shown, [['Tap Close or press Space.', 'system'], ['label', 'Close']]);
    assert.match(src, /export const END_PROMPT = 'Tap Close or press Space\.'/);
    assert.doesNotMatch(src, /\('\([^']*press (Space or )?ESC to (close|exit)/, 'no old engine line left');
});
