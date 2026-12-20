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
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(),
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({}), placeCallFromTags = () => ({ found: false }),
  openModalCount = () => 0;
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import(dataUrl(header + src));
const { PhoneChatMinigame, exitLineReadMs, exitHoldMs, EXIT_READ_MAX_MS } = mod;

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
async function takeExitChoice(c, { ringer = false, voiced = true, pretext = false, line = VERDICT, choice = '[Right.]',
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
    await i.handleChoice(0);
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

test('real exit branch: a text thread closes at once, whatever the line', async () => {
    const c = clock();
    const { state } = await takeExitChoice(c, { voiced: false });
    assert.deepEqual(state.completed, [true]);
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
