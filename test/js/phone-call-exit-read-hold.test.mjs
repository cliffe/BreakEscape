// EH1 ruling (20 Dec): a phone call that ends on #exit_conversation after a visible NPC line holds the
// close until the line can be read: typed out, its clip (if voiced) finished, then a read time of
// max(1.5 s, 50 ms a character), capped at 6 s. A tap closes at once. Calls that end without
// #exit_conversation, and player hang-ups, keep their old timings. eh_lodge's Siobhan desk-line verdict
// ("That doesn't match our records. ...", 86 characters) showed for about 1.7 s before this.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const lock = await import(dataUrl(readFileSync(join(chat, 'phone-call-lock.js'), 'utf8')));
const { TERMINAL_CALL_END_READ_MS } = lock;
const CALL_ENDED_BEAT_MS = 900;      // module-local in phone-chat-minigame.js
const CALL_LAST_LINE_HOLD_MS = 1500; // module-local in phone-chat-minigame.js
const POLL = 200;

const docListeners = [];
globalThis.window = { eventDispatcher: null, dismissPhoneHitNotice() {}, phoneRinger: null };
globalThis.document = {
    body: {}, documentElement: {},
    addEventListener(type, fn) { docListeners.push({ type, fn }); },
    removeEventListener(type, fn) { const k = docListeners.findIndex((l) => l.fn === fn); if (k >= 0) docListeners.splice(k, 1); }
};
globalThis.__stubs = { lock };
const header = `
const S = globalThis.__stubs;
const { phoneCloseLocked, phoneEscapeAction, FORCED_CALL_END_CLOSE_MS, TERMINAL_CALL_END_READ_MS } = S.lock;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (type, text) => (/^You: /.test(text) ? { type: 'player', text: text.slice(5) } : { type, text }),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => (t ? [t] : []), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => !!p && p.voiced === true,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({}), placeCallFromTags = () => ({ found: false }),
  openModalCount = () => 0;
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import(dataUrl(header + src));
const { PhoneChatMinigame, exitLineReadMs, exitHoldMs, EXIT_READ_MAX_MS, EXIT_UNSEEN_MAX_MS, lastSpokenIndex } = mod;

const VERDICT = "That doesn't match our records. I'm not resetting anything, and I'm noting this call.";

/** A fake clock on setTimeout / clearTimeout, and the instance's _nowMs. */
function clock() {
    const c = { now: 0 };
    let seq = 0; let timers = [];
    globalThis.setTimeout = (fn, ms) => { const id = ++seq; timers.push({ id, at: c.now + (ms || 0), fn }); return id; };
    globalThis.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
    c.tick = (ms) => {
        const end = c.now + ms;
        for (;;) {
            const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            timers = timers.filter((t) => t !== due);
            c.now = Math.max(c.now, due.at);
            due.fn();
        }
        c.now = end;
    };
    return c;
}
const flush = async () => { for (let k = 0; k < 30; k++) await Promise.resolve(); };

function minigame(c, { look = 'handset', voiced = true, ringer = true, playing = false } = {}) {
    const state = { playing, completed: [], flushed: [] };
    const i = Object.create(PhoneChatMinigame.prototype);
    i.params = { ...(ringer ? { ringerCall: { id: 'c1' } } : {}), voiced, theme: look === 'terminal' ? 'terminal' : undefined };
    i.gameState = { isActive: true };
    i.isConversationActive = true;
    i.currentNPCId = 'siobhan';
    i._typeoutRun = 1;
    const clicks = [];
    i.container = {
        addEventListener(type, fn) { clicks.push(fn); },
        removeEventListener(type, fn) { const k = clicks.indexOf(fn); if (k >= 0) clicks.splice(k, 1); },
        contains: () => false
    };
    state.tap = () => { for (const fn of [...clicks]) fn({ stopPropagation() {} }); };
    state.clicks = clicks;
    // A tap as the browser delivers it: the phone's capture listeners first, then (unless one stopped
    // it) the thread's own click handler (`thread`: the typeout / clip skip press)
    state.tapThrough = (thread) => {
        let stopped = false;
        const e = { stopPropagation() { stopped = true; }, preventDefault() {} };
        for (const fn of [...clicks]) fn(e);
        if (!stopped) thread?.(e);
        return stopped;
    };
    i.complete = (v) => { state.completed.push(v); i.gameState.isActive = false; };
    i.ui = { showCallEnded: () => look === 'handset', syncPanelButtons() {}, showContactList() {} };
    i._callVoice = { stop() { state.playing = false; }, skip() { state.playing = false; }, tts: { isPlaying: () => state.playing } };
    i._nowMs = () => c.now;
    i.saveStoryState = () => {};
    i._resetAfterRingerCall = () => {};
    i._endSocialRun = () => {};
    i._emitConversationClosed = () => {};
    i.npcManager = { addMessage: (id, type, text) => state.flushed.push(text), getNPC: () => ({}) };
    return { i, state };
}

test('the read floor: 50 ms a character, at least 1.5 s, at most 6 s', () => {
    assert.equal(exitLineReadMs(0), CALL_LAST_LINE_HOLD_MS);
    assert.equal(exitLineReadMs(10), CALL_LAST_LINE_HOLD_MS);
    assert.equal(exitLineReadMs(VERDICT.length), VERDICT.length * 50);
    assert.equal(exitLineReadMs(500), EXIT_READ_MAX_MS);
    assert.equal(exitHoldMs(null, 0, 1500), 1500, 'no line in the batch: the old floor');
    assert.equal(exitHoldMs({ deadline: 4300 }, 1000, 1500), 3300);
    assert.equal(exitHoldMs({ deadline: 1200 }, 1000, 1500), 1500, 'never shorter than the old floor');
    assert.equal(exitHoldMs({ deadline: 99999 }, 0, 1500), EXIT_READ_MAX_MS, 'capped');
});

test('handset ringer call: a line then #exit_conversation holds until the line can be read', () => {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._markLineTyped(VERDICT);        // typed out at t=0
    i._exitRingerCall();
    c.tick(CALL_LAST_LINE_HOLD_MS + 500);
    assert.deepEqual(state.completed, [], 'still open past the old 1.5 s hold');
    c.tick(VERDICT.length * 50 - (CALL_LAST_LINE_HOLD_MS + 500) - 50);
    assert.deepEqual(state.completed, [], 'still open just before the read floor');
    c.tick(100);
    assert.deepEqual(state.completed, [true], 'closed once the line had its read time');
});

test('a tap on the phone during the hold closes at once', () => {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._exitRingerCall();
    c.tick(300);
    state.tap();
    assert.deepEqual(state.completed, [true], 'the tap skipped the wait');
    c.tick(10000);
    assert.deepEqual(state.completed, [true], 'and nothing closes it a second time');
});

test('End / back during the hold also closes at once (closeConversation -> _callCloseNow)', () => {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._exitRingerCall();
    c.tick(200);
    i.closeConversation();
    assert.deepEqual(state.completed, [true]);
});

test('a call that ends without #exit_conversation keeps the old 1.5 s hold, however long the line', () => {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._completeRingerCallWithBeat(true);   // the story's end (_releaseForcedCall), not #exit_conversation
    c.tick(CALL_LAST_LINE_HOLD_MS - 50);
    assert.deepEqual(state.completed, []);
    c.tick(100);
    assert.deepEqual(state.completed, [true], 'closed on the old floor');
});

test('a player hang-up keeps the 0.9 s handset beat, not the read floor', () => {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i.closeConversation();
    c.tick(CALL_ENDED_BEAT_MS + 10);
    assert.deepEqual(state.completed, [true]);
});

test('a tags-only exit batch (no line shown in it) keeps the old floor', () => {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._markLineTyped(VERDICT);   // an earlier batch's line
    c.tick(100);
    i._beginBatch();             // the exit batch shows nothing
    i._exitRingerCall();
    c.tick(CALL_LAST_LINE_HOLD_MS + 10);
    assert.deepEqual(state.completed, [true]);
});

test('a voiced line: the close waits for the clip, then a read beat (real _showStoryLine)', async () => {
    const c = clock();
    const { i, state } = minigame(c);
    const added = [];
    i.ui = Object.assign(i.ui, {
        showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {},
        addMessage: (type, text) => { added.push(text); return Promise.resolve(true); }
    });
    i.history = { addMessage() {} };
    i._pace = () => Promise.resolve();
    i._speakCallLine = () => new Promise((resolve) => {
        state.playing = true;
        setTimeout(() => { state.playing = false; resolve(); }, 7000);   // a long clip
    });
    i._beginBatch();
    const shown = i._showStoryLine(VERDICT, 0);
    await flush();
    c.tick(6000);
    await flush();
    assert.equal(state.playing, true, 'clip still playing');
    c.tick(1000);                // clip ends at t=7000, past the line's own read deadline
    assert.equal(await shown, true);
    i._exitRingerCall();
    c.tick(CALL_LAST_LINE_HOLD_MS - 50);
    assert.deepEqual(state.completed, [], 'a read beat after the clip, not an instant close');
    c.tick(100);
    assert.deepEqual(state.completed, [true]);
    assert.deepEqual(added, [VERDICT]);
});

test('handset: a clip still playing when #exit_conversation runs is not cut; the hold follows it', () => {
    const c = clock();
    const { i, state } = minigame(c, { playing: true });
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._exitRingerCall();
    c.tick(5000);
    assert.equal(state.playing, true, 'the clip was not stopped');
    assert.deepEqual(state.completed, []);
    state.playing = false;
    c.tick(POLL + 10);
    c.tick(CALL_LAST_LINE_HOLD_MS - 300);
    assert.deepEqual(state.completed, [], 'read beat after the clip');
    c.tick(400);
    assert.deepEqual(state.completed, [true]);
});

test('terminal look: the 2.6 s beat stretches to the read floor, and a tap closes it', () => {
    const c = clock();
    const { i, state } = minigame(c, { look: 'terminal' });
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._exitRingerCall();
    c.tick(TERMINAL_CALL_END_READ_MS + 200);
    assert.deepEqual(state.completed, [], 'past the old terminal beat');
    c.tick(VERDICT.length * 50);
    assert.deepEqual(state.completed, [true]);

    const c2 = clock();
    const b = minigame(c2, { look: 'terminal' });
    b.i._beginBatch();
    b.i._markLineTyped(VERDICT);
    b.i._exitRingerCall();
    c2.tick(100);
    b.state.tap();
    assert.deepEqual(b.state.completed, [true]);
});

test('ringer early exit (_presentOutput, #exit_conversation before any choice) holds too', async () => {
    const c = clock();
    const { i, state } = minigame(c);
    i.conversation = {};
    i._showStoryLine = async (m) => { i._markLineTyped(m); return true; };
    i._applyLineTags = () => {}; i._runLineTags = () => {}; i._dropReturnLaunch = () => false;
    i._setBatchBudget = () => {}; i._setRepliesCue = () => {}; i._pace = () => Promise.resolve();
    i._placeCallFromTags = () => false; i._startLookup = () => false; i._openReturnLaunch = () => false;
    i._tagOptions = () => ({});
    let exited = 0;
    const real = i._exitRingerCall.bind(i);
    i._exitRingerCall = (o) => { exited++; return real(o); };
    await i._presentOutput([VERDICT], ['exit_conversation'], { choices: [{ text: 'x' }], canContinue: false, hasEnded: false },
        { tagsApplied: true });
    assert.equal(exited, 1, 'the early-exit path ran');
    c.tick(CALL_LAST_LINE_HOLD_MS + 500);
    assert.deepEqual(state.completed, [], 'held past the old floor');
    c.tick(VERDICT.length * 50);
    assert.deepEqual(state.completed, [true]);
});

test('a voiced call that is not a ringer call holds on #exit_conversation', () => {
    const c = clock();
    const { i, state } = minigame(c, { ringer: false, voiced: true });
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._holdVoicedCallExit();
    c.tick(CALL_LAST_LINE_HOLD_MS + 500);
    assert.deepEqual(state.completed, []);
    state.tap();
    assert.deepEqual(state.completed, [true], 'a tap closes it');
});

test('mid-typeout close by the player still keeps the untyped lines in the history', () => {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._pendingNpcMessages = ['Line two.', VERDICT];
    i.closeConversation();       // the player hangs up while the batch types
    assert.deepEqual(state.flushed, ['Line two.', VERDICT]);
    c.tick(CALL_ENDED_BEAT_MS + 10);
    assert.deepEqual(state.completed, [true], 'the hang-up beat, not the read floor');
});

// ---- the real exit branches: handleChoice -> shouldExit tail, and the hold's keys, cleanup and caps ----

function pressKey(key, target = globalThis.document.body) {
    for (const l of [...docListeners]) if (l.type === 'keydown') l.fn({ key, target, preventDefault() {}, stopPropagation() {} });
}

/**
 * Drive the real handleChoice with stubs only at the edges (ink, the UI, the typeout). `line` is the NPC
 * line the exit batch shows (null: a silent exit choice); `choice` is the button text.
 */
async function takeExitChoice(c, opts = {}) {
    const { i, state } = setupExitChoice(c, opts);
    await i.handleChoice(0);
    return { i, state };
}

function setupExitChoice(c, { ringer = false, voiced = true, pretext = false, line = VERDICT, choice = '[Right.]',
    look = 'handset', playing = false, stub = false } = {}) {
    const { i, state } = minigame(c, { look, voiced, ringer, playing });
    state.closed = 0;
    i.isConversationActive = true;
    i.conversation = { makeChoice: () => ({ text: line || '', tags: ['exit_conversation'], canContinue: false, choices: [], hasEnded: false }) };
    if (pretext) i._pretext = {};
    if (stub) i.params.stub = true;
    i.ui = Object.assign(i.ui, {
        fastForwardOpening: () => false, clearChoices() {}, addMessage() {}, isCallMode: look === 'handset',
        elements: { choicesContainer: { querySelectorAll: () => [{ dataset: { text: choice }, hidden: false }] } }
    });
    i.history = { addMessage() {} };
    i._stopOpening = () => {}; i.playMessageSent = () => {}; i._saveStoryStateFor = () => {};
    i._fileLineTags = () => []; i._applyLineTags = () => {}; i._runLineTags = () => {}; i._withholdIfUndelivered = () => {};
    i._endingKeptGoing = async () => false; i._setBatchBudget = () => {}; i._setRepliesCue = () => {};
    i._pace = () => Promise.resolve(); i._scaledPause = (ms) => ms; i._resetSkip = () => {};
    i._placeCallFromTags = () => false; i._startLookup = () => false; i._openReturnLaunch = () => false;
    i._dropReturnLaunch = () => false; i._returnLaunchWaiting = () => false; i._leavePretextCall = () => {};
    i._finishPretextCall = () => false; i._notifyConversationEnded = () => {}; i._releaseForcedCall = () => {};
    i._tagOptions = () => ({});
    i._stubExitStaysInPhone = () => stub;
    i.closeConversation = () => { state.closed++; };
    i._showStoryLine = async (m) => { i._markLineTyped(m); return true; };
    return { i, state };
}

test('real exit branch: a voiced non-ringer call whose exit batch shows a line holds, a tap closes', async () => {
    const c = clock();
    const { i, state } = await takeExitChoice(c);
    c.tick(CALL_LAST_LINE_HOLD_MS + 500);
    assert.deepEqual(state.completed, [], 'held past the old instant close');
    c.tick(VERDICT.length * 50);
    assert.deepEqual(state.completed, [true], 'closed once the line could be read');
    assert.equal(i._callEndedPending, true);
});

test('real exit branch (M1): a voiced non-ringer call whose exit batch shows no line closes at once', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, { line: null, choice: '[(Put the phone away.)]' });
    assert.deepEqual(state.completed, [true], 'no timer wait: the old instant close');
});

const TEXT = { voiced: false, look: 'text' };

test('text thread: a line then #exit_conversation holds for its read time, with no call hint', async () => {
    const c = clock();
    const { i, state } = setupExitChoice(c, TEXT);
    const hints = [];
    i.ui.setHangUpHint = (on) => hints.push(on);
    await i.handleChoice(0);
    c.tick(VERDICT.length * 50 - 50);
    assert.deepEqual(state.completed, [], 'still open inside the read time');
    c.tick(100);
    assert.deepEqual(state.completed, [true]);
    assert.ok(!hints.includes(true), 'no hang-up hint on a text');
});

test('text thread: the hold is capped at 6 s however long the line is', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, { ...TEXT, line: 'x'.repeat(900) });
    c.tick(EXIT_READ_MAX_MS - 50);
    assert.deepEqual(state.completed, []);
    c.tick(100);
    assert.deepEqual(state.completed, [true]);
});

test('text thread: a tap (on a control too) or Enter/Space/Escape/back closes once', async () => {
    const press = { tap: (i, st) => st.tap(),
        control: (i, st) => { for (const fn of [...st.clicks]) fn({ target: { closest: (s) => s.startsWith('button') ? {} : null }, stopPropagation() {} }); },
        Enter: () => pressKey('Enter'), Space: () => pressKey(' '), Escape: () => pressKey('Escape'),
        back: (i) => PhoneChatMinigame.prototype.closeConversation.call(i) };
    for (const [name, fn] of Object.entries(press)) {
        const c = clock();
        const { i, state } = await takeExitChoice(c, TEXT);
        i._flushPendingMessages = () => {}; i._callVoice = null;
        c.tick(200);
        fn(i, state);
        assert.deepEqual(state.completed, [true], name);
        c.tick(20000);
        assert.deepEqual(state.completed, [true], `${name}: once only`);
        assert.equal(state.clicks.length, 0, `${name}: listeners removed`);
    }
});

test('text thread: a tap on an incoming call card is left to the card', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, TEXT);
    const on = (cls) => ({ target: { closest: (s) => s.split(',').map((x) => x.trim()).includes(cls) ? {} : null }, stopPropagation() {} });
    for (const fn of [...state.clicks]) fn(on('.phone-incoming-call'));
    assert.deepEqual(state.completed, []);
    for (const fn of [...state.clicks]) fn(on('.phone-skip-slot'));   // a late tap meant for Skip
    assert.deepEqual(state.completed, []);
    c.tick(10000);   // let the hold end, so no listener is left for later tests
});

test('text thread: lines still below the fold: "▼ new" is left to itself, and the read time starts at the end', async () => {
    const on = (cls) => ({ target: { closest: (q) => q.split(',').map((x) => x.trim()).includes(cls) ? {} : null }, stopPropagation() {} });
    const c = clock();
    const { i, state } = setupExitChoice(c, TEXT);
    let unseen = true;
    i.ui.hasUnseenLines = () => unseen;
    await i.handleChoice(0);
    for (const fn of [...state.clicks]) fn(on('.thread-more-cue'));
    assert.deepEqual(state.completed, [], 'the tap pages down, it does not close');
    c.tick(EXIT_READ_MAX_MS + 2000);
    assert.deepEqual(state.completed, [], 'not closed on lines nobody has seen');
    unseen = false;                      // the player reaches the last line
    c.tick(VERDICT.length * 50 - 100);
    assert.deepEqual(state.completed, [], 'time to read it');
    c.tick(500);
    assert.deepEqual(state.completed, [true]);

    const idle = clock();                // nobody ever pages down
    const left = setupExitChoice(idle, TEXT);
    left.i.ui.hasUnseenLines = () => true;
    await left.i.handleChoice(0);
    idle.tick(EXIT_UNSEEN_MAX_MS - 500);
    assert.deepEqual(left.state.completed, []);
    idle.tick(1000);
    assert.deepEqual(left.state.completed, [true], 'an upper limit');
});

test('text thread: a silent exit closes at once, and so does any exit in a fight', async () => {
    const c = clock();
    const silent = await takeExitChoice(c, { ...TEXT, line: null, choice: '[(Put the phone away.)]' });
    assert.deepEqual(silent.state.completed, [true]);
    window.playerInCombat = () => true;
    try {
        const fight = await takeExitChoice(clock(), TEXT);
        assert.deepEqual(fight.state.completed, [true]);
    } finally { delete window.playerInCombat; }
});

test('text thread: during the hold no second pick, and waiting texts and calls wait for the close', async () => {
    const c = clock();
    const { i, state } = await takeExitChoice(c, TEXT);
    let picks = 0, ran = 0;
    i.conversation.makeChoice = () => { picks++; return {}; };
    await i._chooseOnce(0);
    assert.equal(picks, 0, 'no second pick');
    assert.equal(i.isReplyInFlight(), true);
    assert.equal(i.incomingCallReplyBusy(), true);
    i.afterReply(() => ran++);
    assert.equal(ran, 0);
    i._flushPendingMessages = () => {}; i._resetRingerCallOnTeardown = () => {};
    i._callVoice.destroy = () => {}; i.ui.cleanup = () => {};
    i.cleanup();   // closed or replaced by something else
    assert.equal(ran, 1, 'run once the phone has gone');
    c.tick(20000);
    assert.deepEqual(state.completed, [], 'no timer fires after teardown');
    assert.equal(state.clicks.length, 0);
    assert.equal(docListeners.filter((l) => l.type === 'keydown').length, 0);
});

test('real exit branch: a pretext call does not take the voiced hold', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, { pretext: true });
    assert.deepEqual(state.completed, [true], 'its own path: the old instant complete');
});

test('real exit branch: a cosmetic stub exit stays in the phone and does not hold', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, { stub: true });
    assert.equal(state.closed, 1);
    assert.deepEqual(state.completed, []);
    c.tick(10000);
    assert.deepEqual(state.completed, [], 'no hold timer was armed');
});

test('real exit branch (ringer): a line then #exit_conversation holds the read floor', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, { ringer: true });
    c.tick(CALL_LAST_LINE_HOLD_MS + 500);
    assert.deepEqual(state.completed, []);
    c.tick(VERDICT.length * 50);
    assert.deepEqual(state.completed, [true]);
});

test('non-ringer hold waits for a playing clip, does not stop it, then holds (m3)', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, { playing: true });
    c.tick(3000);
    assert.equal(state.playing, true, 'the clip was not cut');
    assert.deepEqual(state.completed, []);
    state.playing = false;
    c.tick(POLL + 10);
    c.tick(CALL_LAST_LINE_HOLD_MS - 300);
    assert.deepEqual(state.completed, [], 'a read hold after the clip');
    c.tick(VERDICT.length * 50);
    assert.deepEqual(state.completed, [true]);
});

test('key skip during the hold: Enter, Space and Escape each close at once', async () => {
    for (const key of ['Enter', ' ', 'Escape']) {
        const c = clock();
        const { state } = await takeExitChoice(c);
        c.tick(300);
        pressKey(key);
        assert.deepEqual(state.completed, [true], `${key} closes`);
        assert.equal(docListeners.filter((l) => l.type === 'keydown').length, 0, 'listener removed');
    }
    const c = clock();
    const { state } = await takeExitChoice(c);
    pressKey('a');
    assert.deepEqual(state.completed, [], 'other keys do nothing');
    c.tick(10000);
});

test('cleanup during the hold clears the timers and listeners: nothing completes afterwards', async () => {
    const c = clock();
    const { i, state } = await takeExitChoice(c);
    i._flushPendingMessages = () => {}; i._resetRingerCallOnTeardown = () => {};
    i._callVoice.destroy = () => {}; i.ui.cleanup = () => {}; i.gameState = { isActive: true };
    c.tick(500);
    i.cleanup();
    assert.equal(docListeners.filter((l) => l.type === 'keydown').length, 0, 'key listener removed');
    c.tick(20000);
    assert.deepEqual(state.completed, [], 'no complete() after cleanup');
});

test('cleanup while waiting for a clip clears the poll timer', async () => {
    const c = clock();
    const { i, state } = await takeExitChoice(c, { playing: true });
    i._flushPendingMessages = () => {}; i._resetRingerCallOnTeardown = () => {};
    i._callVoice.destroy = () => {}; i.ui.cleanup = () => {}; i.gameState = { isActive: true };
    c.tick(400);
    i.cleanup();
    c.tick(30000);
    assert.deepEqual(state.completed, []);
});

test('a stuck clip hits the 8 s cap and the call still closes (non-ringer and handset ringer)', async () => {
    for (const ringer of [false, true]) {
        const c = clock();
        const { state } = await takeExitChoice(c, { ringer, playing: true });
        c.tick(7900);   // the clip never ends: playing stays true until a close stops it
        assert.deepEqual(state.completed, [], 'still waiting inside the cap');
        c.tick(200);   // cap reached: the hold starts (and the clip is stopped only on close)
        assert.deepEqual(state.completed, [], 'then the read hold');
        c.tick(6100);
        assert.deepEqual(state.completed, [true], `closed within cap + max hold (ringer ${ringer})`);
    }
});

test('handset: CALL ENDED shows after the clip, not while it plays (m1)', async () => {
    const c = clock();
    const { i, state } = minigame(c, { playing: true });
    let shown = 0;
    i.ui.showCallEnded = () => { shown++; return true; };
    i.ui.isCallMode = true;
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._exitRingerCall();
    c.tick(2000);
    assert.equal(shown, 0, 'not while the clip plays');
    state.playing = false;
    c.tick(POLL + 10);
    assert.equal(shown, 1, 'once the clip is over');
    c.tick(VERDICT.length * 50);
    assert.deepEqual(state.completed, [true]);
});

test('terminal look with a clip playing: waits for it, then the read beat; Enter closes (m2)', () => {
    const c = clock();
    const { i, state } = minigame(c, { look: 'terminal', playing: true });
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._exitRingerCall();
    c.tick(3000);
    assert.equal(state.playing, true, 'the clip is not cut');
    assert.deepEqual(state.completed, []);
    state.playing = false;
    c.tick(POLL + 10);
    c.tick(TERMINAL_CALL_END_READ_MS - 500);
    assert.deepEqual(state.completed, [], 'in the read beat');
    pressKey('Enter');
    assert.deepEqual(state.completed, [true], 'Enter closes the terminal read beat');

    const c2 = clock();
    const b = minigame(c2, { look: 'terminal' });
    b.i._beginBatch();
    b.i._markLineTyped(VERDICT);
    b.i._exitRingerCall();
    c2.tick(100);
    pressKey(' ');
    assert.deepEqual(b.state.completed, [true], 'Space too');
});

test('in combat the read floor is skipped: the old floor applies (m6)', () => {
    const c = clock();
    window.playerInCombat = () => true;
    try {
        const { i, state } = minigame(c);
        i._beginBatch();
        i._markLineTyped(VERDICT);
        i._exitRingerCall();
        c.tick(CALL_LAST_LINE_HOLD_MS + 50);
        assert.deepEqual(state.completed, [true], 'closed on the old 1.5 s floor');
    } finally { delete window.playerInCombat; }
});

// ---- FIX2 (proof 2): a press during the exit line's clip hangs up; the hold says so ----
// The real handleChoice and the real _showStoryLine: the line types out (until the typeout finishes or
// a press skips it), then its clip plays (until it ends or is stopped), then the exit tail runs.

function startVoicedExit(c, opts = {}) {
    const { i, state } = setupExitChoice(c, opts);
    delete i._showStoryLine;   // the real one from the prototype
    state.stops = 0; state.hints = []; state.typing = false; state.threadPresses = 0;
    let finishTyping = null;
    Object.assign(i.ui, {
        showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {},
        isTerminalTheme: opts.look === 'terminal',
        addMessage: () => new Promise((res) => { state.typing = true; finishTyping = () => { state.typing = false; res(true); }; }),
        isTypewriting: () => state.typing,
        skipTypewriter: () => { if (!state.typing) return false; finishTyping(); return true; },
        setHangUpHint: (on) => state.hints.push(on)
    });
    state.finishTyping = () => finishTyping?.();
    state.hintOn = () => state.hints.length > 0 && state.hints[state.hints.length - 1] === true;
    i._speakCallLine = () => new Promise((res) => {
        state.playing = true;
        state.endClip = () => { state.playing = false; state.endClip = null; res(); };
    });
    i._callVoice.stop = () => { state.stops++; state.playing = false; state.endClip?.(); };
    i._callVoice.skip = i._callVoice.stop;
    Object.defineProperty(i._callVoice, 'active', { get: () => state.playing });
    state.done = i.handleChoice(0);
    return { i, state };
}
const keydowns = () => docListeners.filter((l) => l.type === 'keydown').length;

test('lastSpokenIndex and _exitHoldsAfter: which line, and which exits hold', () => {
    assert.equal(lastSpokenIndex(['a', 'b', '  ', '']), 1);
    assert.equal(lastSpokenIndex(['', ' ']), -1);
    assert.equal(lastSpokenIndex([]), -1);
    const c = clock();
    const r = minigame(c, { ringer: true }).i;
    assert.equal(r._exitHoldsAfter(['exit_conversation']), true, 'ringer, either path');
    assert.equal(r._exitHoldsAfter(['speaker:x']), false, 'no exit tag');
    assert.equal(r._exitHoldsAfter(['exit_conversation', 'place_call:bob']), false, 'dials instead');
    const v = minigame(c, { ringer: false, voiced: true }).i;
    assert.equal(v._exitHoldsAfter(['exit_conversation']), false, 'voiced non-ringer: only after a choice');
    assert.equal(v._exitHoldsAfter(['exit_conversation'], { afterChoice: true }), true);
    v._pretext = {};
    assert.equal(v._exitHoldsAfter(['exit_conversation'], { afterChoice: true }), false, 'pretext keeps its own close');
    const t = minigame(c, { ringer: false, voiced: false }).i;
    assert.equal(t._exitHoldsAfter(['exit_conversation'], { afterChoice: true }), false, 'text thread closes at once anyway');
});

test('a tap during the exit line\'s clip hangs up at once and stops the clip (non-ringer, ringer handset, ringer terminal)', async () => {
    for (const opts of [{}, { ringer: true }, { ringer: true, look: 'terminal' }]) {
        const c = clock();
        const { state } = startVoicedExit(c, opts);
        await flush();
        state.finishTyping();
        await flush();
        assert.equal(state.playing, true, 'the exit clip plays');
        assert.equal(state.hintOn(), true, 'the hang-up hint is up during the clip');
        c.tick(1160);   // proof 2's tap: 1.16 s after the line typed, mid-clip
        const stopped = state.tapThrough(() => { state.threadPresses++; });
        assert.equal(stopped, true, 'the phone took the tap');
        assert.equal(state.threadPresses, 0, 'not also counted as a clip skip press');
        await flush();
        await state.done;
        assert.deepEqual(state.completed, [true], `closed at once (${JSON.stringify(opts)})`);
        assert.equal(state.playing, false, 'the clip stopped');
        assert.ok(state.stops >= 1, 'stopped through _callVoice.stop');
        assert.equal(keydowns(), 0, 'key listener removed');
        assert.equal(state.clicks.length, 0, 'click listener removed');
        assert.equal(state.hintOn(), false, 'hint gone on close');
        c.tick(20000);
        assert.deepEqual(state.completed, [true], 'no second complete()');
    }
});

test('Enter, Space and Escape during the exit clip hang up at once; other keys leave the clip playing', async () => {
    for (const key of ['Enter', ' ', 'Escape']) {
        const c = clock();
        const { state } = startVoicedExit(c, { ringer: true });
        await flush();
        state.finishTyping();
        await flush();
        pressKey(key);
        await flush();
        assert.deepEqual(state.completed, [true], `${JSON.stringify(key)} hangs up`);
        assert.equal(state.playing, false);
        assert.equal(keydowns(), 0, 'key listener removed');
    }
    const c = clock();
    const { state } = startVoicedExit(c, { ringer: true });
    await flush();
    state.finishTyping();
    await flush();
    pressKey('a');
    await flush();
    assert.equal(state.playing, true, 'another key does nothing');
    assert.deepEqual(state.completed, []);
    state.endClip();   // the clip ends by itself: the usual read hold follows, the hint stays up
    await flush();
    assert.equal(state.hintOn(), true, 'hint up during the hold');
    c.tick(VERDICT.length * 50 + 10);
    assert.deepEqual(state.completed, [true]);
    assert.equal(state.hintOn(), false, 'hint gone once the hold closes');
    assert.equal(keydowns(), 0);
});

test('a first tap while the exit line types only finishes the typeout; a tap after it hangs up', async () => {
    const c = clock();
    const { i, state } = startVoicedExit(c, { look: 'terminal' });
    await flush();
    assert.equal(state.typing, true, 'the line is typing');
    assert.equal(state.clicks.length, 0, 'no hang-up listener while it types');
    assert.equal(keydowns(), 0);
    const stopped = state.tapThrough(() => i._onSkipPress());   // the terminal thread's own click handler
    assert.equal(stopped, false, 'the thread handled it');
    assert.equal(state.typing, false, 'the typeout finished');
    await flush();
    assert.deepEqual(state.completed, [], 'the first tap did not close the call');
    assert.equal(state.playing, true, 'the clip plays after the typed line, as before');
    state.tapThrough(() => i._onSkipPress());
    await flush();
    await state.done;
    assert.deepEqual(state.completed, [true], 'the tap after the typeout hangs up');
    assert.equal(state.playing, false);
});

test('a non-exit line\'s clip keeps the old skip press (no hang-up listener)', async () => {
    const c = clock();
    const { i, state } = setupExitChoice(c);
    delete i._showStoryLine;
    i.ui = Object.assign(i.ui, {
        showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {},
        addMessage: () => Promise.resolve(true), setHangUpHint() { throw new Error('no hint for a plain line'); }
    });
    let started = 0;
    i._speakCallLine = () => { started++; return Promise.resolve(); };
    i._beginBatch();
    assert.equal(await i._showStoryLine('Hello.', 0, null), true);
    assert.equal(started, 1);
    assert.equal(state.clicks.length, 0);
    assert.equal(keydowns(), 0);
});

test('the hint shows during the hold and goes on cleanup; nothing outlives cleanup', async () => {
    for (const phase of ['clip', 'hold']) {
        const c = clock();
        const { i, state } = startVoicedExit(c);
        i._flushPendingMessages = () => {}; i._resetRingerCallOnTeardown = () => {};
        i._callVoice.destroy = () => {}; i.ui.cleanup = () => {}; i.gameState = { isActive: true };
        await flush();
        state.finishTyping();
        await flush();
        if (phase === 'hold') { state.endClip(); await flush(); }
        assert.equal(state.hintOn(), true, `hint up (${phase})`);
        const endClip = state.endClip;
        i.cleanup();
        assert.equal(state.hintOn(), false, `hint gone on cleanup (${phase})`);
        assert.equal(keydowns(), 0, 'key listener removed');
        assert.equal(state.clicks.length, 0, 'click listener removed');
        endClip?.();   // the clip's promise settles after teardown
        await flush();
        c.tick(30000);
        assert.deepEqual(state.completed, [], `no complete() after cleanup (${phase})`);
    }
});

test('combat: a tap during the exit clip still hangs up at once; untapped keeps the old floor', async () => {
    window.playerInCombat = () => true;
    try {
        const c = clock();
        const { state } = startVoicedExit(c, { ringer: true });
        await flush();
        state.finishTyping();
        await flush();
        state.tap();
        await flush();
        assert.deepEqual(state.completed, [true]);

        const c2 = clock();
        const b = startVoicedExit(c2, { ringer: true });
        await flush();
        b.state.finishTyping();
        await flush();
        b.state.endClip();
        await flush();
        c2.tick(Math.max(CALL_ENDED_BEAT_MS, CALL_LAST_LINE_HOLD_MS) + 20);
        assert.deepEqual(b.state.completed, [true], 'the old floor in a fight');
    } finally { delete window.playerInCombat; }
});

// ---- hang-up listeners leave controls and text fields alone (reviewer condition) ----

/** A click target: `matches` is the set of selectors the element "is inside" (closest). */
function el(tag, { id = '', inside = [] } = {}) {
    return { tagName: tag.toUpperCase(), id, closest: (sel) => (inside.some((s) => sel.includes(s)) ? {} : null) };
}
const BUTTON = 'button, a';   // the generic control selector matches by its first token here
const notepad = () => el('button', { id: 'call-notes-button', inside: [BUTTON] });
const casebook = () => el('button', { id: 'call-casebook-button', inside: [BUTTON] });
const endBtn = () => el('button', { id: 'call-end-button', inside: [BUTTON, '#call-end-button'] });
const backBtn = () => el('button', { id: 'back-button', inside: [BUTTON, '#back-button'] });
const closeX = () => el('button', { id: 'minigame-close', inside: [BUTTON, '#minigame-close'] });
const panel = () => el('div');

/** Deliver a click with a target to every container click listener; report whether it was stopped. */
function clickOn(state, target) {
    const log = { stopped: false, prevented: false };
    const e = { target, stopPropagation() { log.stopped = true; }, preventDefault() { log.prevented = true; } };
    for (const fn of [...state.clicks]) fn(e);
    return log;
}

function holdingCall() {
    const c = clock();
    const { i, state } = minigame(c);
    i._beginBatch();
    i._markLineTyped(VERDICT);
    i._exitRingerCall();
    c.tick(300);
    return { c, i, state };
}

test('a Notepad or Casebook click during the hold does not hang up and is not stopped', () => {
    for (const make of [notepad, casebook]) {
        const { c, state } = holdingCall();
        const log = clickOn(state, make());
        assert.deepEqual(state.completed, [], 'still open');
        assert.equal(log.stopped, false, 'not stopped, so the control gets it');
        assert.equal(log.prevented, false, 'not prevented');
        c.tick(VERDICT.length * 50);
        assert.deepEqual(state.completed, [true], 'the hold still ends on its own');
    }
});

test('a plain panel click still hangs up; so do End, back and the X', () => {
    for (const make of [panel, endBtn, backBtn, closeX]) {
        const { state } = holdingCall();
        const log = clickOn(state, make());
        assert.deepEqual(state.completed, [true], `${make.name} closes`);
        assert.equal(log.stopped, true);
    }
});

test('a click on a field during the hold is left alone', () => {
    const { state } = holdingCall();
    clickOn(state, el('textarea', { inside: [BUTTON] }));
    assert.deepEqual(state.completed, []);
});

test('exit clip press: a Notepad click does not hang up or stop the clip; a panel click does', async () => {
    const c = clock();
    const { state } = startVoicedExit(c, { ringer: true });
    await flush();
    state.finishTyping();
    await flush();
    const log = clickOn(state, notepad());
    assert.equal(log.stopped, false);
    assert.equal(state.playing, true, 'the clip keeps playing');
    assert.equal(state.clicks.length, 1, 'press still armed');
    const log2 = clickOn(state, panel());
    assert.equal(log2.stopped, true);
    await flush();
    await state.done;
    assert.deepEqual(state.completed, [true]);
});

test('Enter in a textarea (target or focus) does not hang up; Enter on the body does', () => {
    const { state, c } = holdingCall();
    pressKey('Enter', { tagName: 'TEXTAREA' });
    pressKey('Escape', { tagName: 'TEXTAREA' });
    assert.deepEqual(state.completed, [], 'target is a text field');
    globalThis.document.activeElement = { tagName: 'TEXTAREA' };
    pressKey('Enter');
    pressKey('Escape');
    pressKey(' ');
    assert.deepEqual(state.completed, [], 'focus is in a text field while the key lands on the body');
    globalThis.document.activeElement = { tagName: 'DIV', isContentEditable: true };
    pressKey('Enter');
    assert.deepEqual(state.completed, [], 'contenteditable');
    globalThis.document.activeElement = undefined;
    pressKey('Enter');
    assert.deepEqual(state.completed, [true], 'Enter on the body hangs up');
    c.tick(10000);
});

// ---- EH2 20 Dec follow-ups ----

test('a voiced exit line: after its clip ends the hold is the 1.5 s floor, not a fresh read time (intended)', async () => {
    // The read deadline is stamped when the line finishes typing, before the clip plays (_showStoryLine).
    // The player has heard the line, so a long clip uses up the read time and only the floor is left.
    const c = clock();
    const { i, state } = minigame(c);
    i.ui = Object.assign(i.ui, {
        showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {},
        addMessage: () => Promise.resolve(true)
    });
    i.history = { addMessage() {} };
    i._pace = () => Promise.resolve();
    i._speakCallLine = () => new Promise((resolve) => {
        state.playing = true;
        setTimeout(() => { state.playing = false; resolve(); }, 7000);   // longer than the 4.3 s read time of VERDICT
    });
    i._beginBatch();
    const shown = i._showStoryLine(VERDICT, 0);
    await flush();
    c.tick(7000);
    assert.equal(await shown, true);
    i._exitRingerCall();
    assert.equal(i._selfCloseHoldMs(CALL_LAST_LINE_HOLD_MS), CALL_LAST_LINE_HOLD_MS, 'the hold after the clip is the floor');
    c.tick(CALL_LAST_LINE_HOLD_MS + 50);
    assert.deepEqual(state.completed, [true], 'closed on the floor, with no fresh 50 ms a character');
});

test('combat clip wait: in a fight a non-ringer call does not wait for its clip, just the 1.5 s floor', async () => {
    const c = clock();
    window.playerInCombat = () => true;
    try {
        const { state } = await takeExitChoice(c, { playing: true });   // the clip never ends
        c.tick(CALL_LAST_LINE_HOLD_MS + POLL + 50);
        assert.deepEqual(state.completed, [true], 'closed on the floor with the clip still playing');
    } finally { delete window.playerInCombat; }
});

test('combat clip wait: out of a fight the non-ringer call still waits for its clip', async () => {
    const c = clock();
    window.playerInCombat = () => false;
    try {
        const { state } = await takeExitChoice(c, { playing: true });
        c.tick(CALL_LAST_LINE_HOLD_MS + POLL + 50);
        assert.deepEqual(state.completed, [], 'still waiting for the clip');
        state.playing = false;
        c.tick(POLL + 10);
        c.tick(CALL_LAST_LINE_HOLD_MS + VERDICT.length * 50);
        assert.deepEqual(state.completed, [true], 'closes after the clip and the hold');
    } finally { delete window.playerInCombat; }
});

test('combat clip wait: a fight that starts while the call waits for its clip ends the wait', async () => {
    const c = clock();
    let inFight = false;
    window.playerInCombat = () => inFight;
    try {
        const { state } = await takeExitChoice(c, { playing: true });
        c.tick(1000);
        assert.deepEqual(state.completed, []);
        inFight = true;
        c.tick(POLL + 10);           // the next poll sees the fight
        c.tick(CALL_LAST_LINE_HOLD_MS + 50);
        assert.deepEqual(state.completed, [true]);
    } finally { delete window.playerInCombat; }
});

// ---- R1 m2: the combat clip skip is for a non-ringer story call's exit wait only ----

test('in combat a handset ringer call still waits for its clip (not cut, CALL ENDED after it)', () => {
    const c = clock();
    window.playerInCombat = () => true;
    try {
        const { i, state } = minigame(c, { playing: true });
        i._beginBatch();
        i._markLineTyped(VERDICT);
        i._exitRingerCall();
        c.tick(5000);
        assert.equal(state.playing, true, 'the clip was not stopped');
        assert.deepEqual(state.completed, []);
        state.playing = false;
        c.tick(POLL + 10);
        c.tick(CALL_LAST_LINE_HOLD_MS - 300);
        assert.deepEqual(state.completed, [], 'read beat after the clip');
        c.tick(400);
        assert.deepEqual(state.completed, [true]);
    } finally { delete window.playerInCombat; }
});

test('in combat a terminal-look call still waits for its clip (not cut at once)', () => {
    const c = clock();
    window.playerInCombat = () => true;
    try {
        const { i, state } = minigame(c, { look: 'terminal', playing: true });
        i._beginBatch();
        i._markLineTyped(VERDICT);
        i._exitRingerCall();
        c.tick(3000);
        assert.equal(state.playing, true, 'the clip is not cut');
        assert.deepEqual(state.completed, []);
        state.playing = false;
        c.tick(POLL + 10);
        c.tick(TERMINAL_CALL_END_READ_MS + 100);
        assert.deepEqual(state.completed, [true]);
    } finally { delete window.playerInCombat; }
});
