// Chat-close cluster, fix round 1 (R1 m4): the after-choice call site of the home-knot hang-up
// (handleChoice, the one test_chat_close dispatch `divert_call` hits) and the REAL _exitRingerCall /
// _resetAfterRingerCall on it (phone-call-home-knot-ends stubs _exitRingerCall). A call whose choice
// diverts into the contact's home knot saves its story at the home choices, rests the thread on
// the home knot, shows no home menu on the call screen, and completes exactly once.
// Run with: node test/js/phone-call-home-knot-close.test.mjs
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
  callStartKnots = () => new Set(), callHomeKnot = () => 'hub', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({}), placeCallFromTags = () => ({ found: false }),
  openModalCount = () => 0;
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import(dataUrl(header + src));
const { PhoneChatMinigame, exitLineReadMs, exitHoldMs, EXIT_READ_MAX_MS, lastSpokenIndex } = mod;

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

/** A ringer call at a choice whose pick diverts to `knot` (a home-knot or own-knot choice). */
function divertedCall(c, { knot = 'hub', ringer = true, callKnots = ['hax_call'] } = {}) {
    const { i, state } = minigame(c, { ringer, voiced: true });
    state.goTo = []; state.saves = []; state.choicesShown = 0; state.exits = 0; state.beats = 0; state.settled = 0;
    const choices = [{ text: 'a', sourcePath: `${knot}.0.c-0` }, { text: 'b', sourcePath: `${knot}.0.c-1` }];
    const story = { canContinue: false, currentChoices: choices };
    i.currentNPCId = 'hax';
    i.conversation = {
        engine: { story }, callKnots: new Set(callKnots), storyJson: {},
        makeChoice: () => ({ text: '', tags: [], canContinue: false, choices, hasEnded: false }),
        goToKnot: (k) => { state.goTo.push(k); },
        settleOnSeenLines: () => { state.settled++; }
    };
    i.npcManager = { addMessage() {}, getNPC: () => ({ id: 'hax' }), getConversationHistory: () => [] };
    i.saveStoryState = () => { state.saves.push(story.currentChoices[0].sourcePath); };
    i._saveStoryStateFor = () => { state.saves.push(story.currentChoices[0].sourcePath); };
    i.ui = Object.assign(i.ui, {
        fastForwardOpening: () => false, clearChoices() {}, addMessage() {}, isCallMode: true,
        addChoices() { state.choicesShown++; }, setCallSpeaking() {},
        elements: { choicesContainer: { querySelectorAll: () => [{ dataset: { text: '[Pick.]' }, hidden: false }] } }
    });
    i.history = { addMessage() {} };
    i._stopOpening = () => {}; i.playMessageSent = () => {};
    i._fileLineTags = () => []; i._applyLineTags = () => {}; i._runLineTags = () => {}; i._withholdIfUndelivered = () => {};
    i._endingKeptGoing = async () => false; i._setBatchBudget = () => {}; i._setRepliesCue = () => {};
    i._pace = () => Promise.resolve(); i._scaledPause = (ms) => ms; i._resetSkip = () => {};
    i._placeCallFromTags = () => false; i._startLookup = () => false; i._openReturnLaunch = () => false;
    i._dropReturnLaunch = () => false; i._returnLaunchWaiting = () => false; i._leavePretextCall = () => {};
    i._finishPretextCall = () => false; i._notifyConversationEnded = () => {}; i._releaseForcedCall = () => {};
    i._tagOptions = () => ({});
    i._stubExitStaysInPhone = () => false;
    i._showStoryLine = async (m) => { i._markLineTyped(m); return true; };
    i._tellRingerStoryDone = () => {};
    // the real _resetAfterRingerCall (the shared harness stubs it out)
    i._resetAfterRingerCall = PhoneChatMinigame.prototype._resetAfterRingerCall;
    const realExit = PhoneChatMinigame.prototype._exitRingerCall;
    i._exitRingerCall = function (o) { state.exits++; return realExit.call(this, o); };
    const realBeat = PhoneChatMinigame.prototype._completeRingerCallWithBeat;
    i._completeRingerCallWithBeat = function (s) { state.beats++; return realBeat.call(this, s); };
    return { i, state };
}

test('after-choice: a pick that diverts into the home knot hangs up (real _exitRingerCall), saved at the home choices, no second reset, completes once', async () => {
    const c = clock();
    const { i, state } = divertedCall(c, { knot: 'hub' });
    await i.handleChoice(0);
    await flush();
    assert.equal(state.exits, 1, '_exitRingerCall ran once');
    assert.equal(state.choicesShown, 0, 'no home menu on the call screen');
    assert.ok(state.saves.length >= 1 && state.saves.every((p) => p.startsWith('hub.')), `saved at the home choices: ${state.saves}`);
    assert.deepEqual(state.goTo, [], 'the real reset returned early: the story already rests on the home choices, no move');
    assert.equal(state.beats, 1, 'one "Call ended" beat');
    assert.deepEqual(state.completed, [], 'the beat is still showing');
    c.tick(CALL_ENDED_BEAT_MS + 2000);
    await flush();
    assert.deepEqual(state.completed, [true], 'completed exactly once');
    // a later teardown does not reset or complete again
    i._resetAfterRingerCall();
    i._resetRingerCallOnTeardown();
    assert.deepEqual(state.goTo, [], 'a second reset does nothing either');
    c.tick(10000);
    assert.deepEqual(state.completed, [true]);
});

test('after-choice guard: a pick that stays in the call\'s own knots keeps its choices', async () => {
    const c = clock();
    const { i, state } = divertedCall(c, { knot: 'hax_call' });
    await i.handleChoice(0);
    await flush();
    assert.equal(state.exits, 0);
    assert.equal(state.choicesShown, 1);
    c.tick(10000);
    assert.deepEqual(state.completed, []);
});

test('after-choice guard: a text thread on its home knot is left alone', async () => {
    const c = clock();
    const { i, state } = divertedCall(c, { knot: 'hub', ringer: false });
    await i.handleChoice(0);
    await flush();
    assert.equal(state.exits, 0);
    assert.equal(state.choicesShown, 1);
});
