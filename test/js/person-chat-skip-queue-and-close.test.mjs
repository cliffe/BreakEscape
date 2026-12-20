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
const skip = method('handleContinueButtonClick');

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
        ...extra
    };
    return self;
}
const realSetTimeout = global.setTimeout;
function withFakeTimers(fn) {
    const armed = [];
    global.setTimeout = (f, d) => { armed.push({ f, d }); return armed.length; };
    global.clearTimeout = () => {};
    try { return fn(armed); } finally { global.setTimeout = realSetTimeout; }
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

test('the voice is not started for a line whose Skip is already queued', () => {
    const at = src.indexOf('await whenSessionOverlayClosed();\n            if (this._cleanedUp || !this.ttsManager) return;');
    assert.ok(at > 0, 'voice start found');
    const block = src.slice(at, src.indexOf('advanceDelayMs(line, audioDuration)', at));
    const play = block.indexOf('this.ttsManager.play(');
    assert.ok(play > 0);
    assert.match(block.slice(0, play), /_skipQueuedFor\s*===\s*this\._lineSeq/, 'play() is guarded by the queued skip');
    assert.match(block, /\?\s*null\s*:\s*await this\.ttsManager\.play/, 'audioDuration stays null when skipped');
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

test('the conversation-over line is stamped when shown, and its text names Space', () => {
    const shown = [];
    const self = { _pretext: null, params: {}, ui: { showDialogue: (t, s) => shown.push([t, s]) }, _conversationOverAt: 0 };
    withClock(NOW, () => method('showConversationOverMessage', { whenSessionOverlayClosed: () => new Promise(() => {}) })
        .call(self, '(Conversation ended - press Space or ESC to close)'));
    assert.equal(self._conversationOverAt, NOW);
    assert.match(src, /press Space or ESC to close/);
    assert.doesNotMatch(src, /\('\([^']*press ESC to (close|exit)/, 'no old engine line left');
});
