// MI2: a reload in the end gap of a finished Call back must restore nothing. The real PhoneChatMinigame's
// three story-done sites (_releaseForcedCall, _exitRingerCall, closeConversation without an early hang-up)
// tell the ringer, so the saved in-flight callback is gone BEFORE the call closes; a hung-up-early End and an
// End while still dialling leave the callback. Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const chat = join(js, 'minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const npc = { id: 'caller', displayName: 'Caller One' };
const cfg = (extra = {}) => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, callLabel: 'Caller', ...extra });

// ---- the real minigame: closeConversation ----------------------------------------------------

const docListeners = {};
const voiceDir = mkdtempSync(join(tmpdir(), 'hangup-dom-test-'));
writeFileSync(join(voiceDir, 'phone-chat-speaker.mjs'), readFileSync(join(chat, 'phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(voiceDir, 'dialogue-pacing.mjs'), readFileSync(join(js, 'minigames/person-chat/dialogue-pacing.js'), 'utf8'));
writeFileSync(join(voiceDir, 'tts-delivery.mjs'), readFileSync(join(js, 'systems/tts-delivery.js'), 'utf8'));
writeFileSync(join(voiceDir, 'phone-call-voice.mjs'), readFileSync(join(chat, 'phone-call-voice.js'), 'utf8')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../person-chat/dialogue-pacing.js'", "'./dialogue-pacing.mjs'")
    .replace("'../../systems/tts-delivery.js'", "'./tts-delivery.mjs'"));
const voice = await import(pathToFileURL(join(voiceDir, 'phone-call-voice.mjs')).href);
const lock = await import(dataUrl(readFileSync(join(chat, 'phone-call-lock.js'), 'utf8')));
globalThis.__stubs = { lock, voice };
const header = `
const S = globalThis.__stubs;
const { phoneCloseLocked, phoneEscapeAction, FORCED_CALL_END_CLOSE_MS, TERMINAL_CALL_END_READ_MS } = S.lock;
const { callUnfinished, voicedCallKnots } = S.voice;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot(story) { return story && story.__knot ? story.__knot : null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = () => [], choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => p && p.voiced === true,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [],
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({}), savedCallPositionFinished = () => false;
function noop() {}
`;
const mgSrc = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
globalThis.document = {
    body: { tagName: 'BODY' }, documentElement: { tagName: 'HTML' }, getElementById: () => null,
    addEventListener(t, fn) { (docListeners[t] ||= new Set()).add(fn); },
    removeEventListener(t, fn) { docListeners[t]?.delete(fn); },
};
const { PhoneChatMinigame } = await import(dataUrl(header + mgSrc));

function fakeClock() {
    let now = 0; let seq = 0; let timers = [];
    const realSet = globalThis.setTimeout; const realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (fn, ms) => { const id = ++seq; timers.push({ id, at: now + (ms || 0), fn }); return id; };
    globalThis.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
    const tick = (ms) => {
        now += ms;
        for (;;) {
            const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            timers = timers.filter((t) => t !== due);
            due.fn();
        }
    };
    tick.restore = () => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; };
    return tick;
}

/** A connected ringer call parked at `choicePath` (a story choice's sourcePath) or mid-monologue (`knot`). */
function liveCall({ choicePath = 'ring_call.0.c-0', knot = null, canContinue = false, flags = {} } = {}) {
    const state = { completed: [], moved: [] };
    const story = { canContinue, currentChoices: choicePath ? [{ sourcePath: choicePath }] : [], __knot: knot };
    const i = Object.create(PhoneChatMinigame.prototype);
    i.params = { ringerCall: { id: 'c1' }, npcId: 'caller' };
    i.gameState = { isActive: true };
    i.currentNPCId = 'caller';
    i.conversation = {
        engine: { story }, callKnots: new Set(['ring_call', 'after']),
        goToKnot: (k) => state.moved.push(k), settleOnSeenLines() {},
    };
    i.npcManager = { getNPC: () => ({ homeKnot: 'start' }), getConversationHistory: () => [] };
    i.complete = (v) => { state.completed.push(v); i.gameState.isActive = false; i._clearCallHold?.(); };
    i.ui = { showCallEnded: () => false, cancelOpening() {} };
    i._callVoice = { stop() {}, tts: { isPlaying: () => false } };
    i.container = { addEventListener() {}, removeEventListener() {}, contains: () => true };
    i._resetSkip = () => {}; i._flushPendingMessages = () => {};
    i._endSocialRun = () => {}; i._emitConversationClosed = () => {}; i._saveStoryStateFor = () => {};
    i._escapeDecisions = new WeakMap();
    Object.assign(i, flags);
    return { i, state };
}


function openPhone(w, thread = 'caller') {
    const mg = {
        _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true },
        params: { phoneId: 'player_phone', title: 'Phone', npcId: thread },
        currentNPCId: thread, showIncomingCall() {}, hideIncomingCall() {}, _refreshCallButton() {},
        callReopenState() { const p = { ...this.params }; delete p._closingForCall; return { params: p, thread: this.currentNPCId || null }; },
    };
    w.fw.currentMinigame = mg;
    w.win.phoneRinger.registerPhone(mg);
    return mg;
}
const slotOf = (w) => w.nm.getNPC('caller').pendingCall;

/** A world with a Call back dialled; `connect` false leaves it dialling. Returns the call id. */
async function callbackDial(w, connect = true) {
    w.nm._handleEventMapping('caller', 'room_entered', cfg(), {});
    await w.advance(300);
    w.click('.incoming-call-decline');
    await w.advance(100);
    openPhone(w);
    assert.equal(w.ringer.placeCall('caller', {}), true);
    const id = w.calls.started.at(-1).params.ringerCall.id;
    if (connect) {
        w.ringer.outgoingConnected('caller', id);
        assert.equal(slotOf(w)?.live?.state, 'missed', 'the in-flight record is in the saved slot after the connect');
    }
    return id;
}
/** The minigame of that call, with the beat stubbed to read the saved slot at the moment the beat starts. */
function minigameFor(w, id, over = {}) {
    const { i, state } = liveCall({ choicePath: 'start.0.c-0', ...over });
    i.params.ringerCall = { id, direction: 'outgoing', callback: true };
    i.saveStoryState = () => {}; i._resetAfterRingerCall = () => {};
    state.slotAtBeat = undefined;
    i._completeRingerCallWithBeat = () => { state.slotAtBeat = slotOf(w); };
    return { i, state };
}

test('site 1: _releaseForcedCall (the story ended) clears the saved in-flight callback before the 2 s close', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const id = await callbackDial(w);
        const { i } = minigameFor(w, id);
        i._releaseForcedCall();
        assert.equal(slotOf(w), null, 'cleared while the call is still open');
        assert.equal(i._callFinished, true);
    } finally { w.restore(); tick.restore(); }
});

test('site 2: _exitRingerCall (#exit_conversation) clears it before its hold starts', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const id = await callbackDial(w);
        const { i, state } = minigameFor(w, id);
        i._exitRingerCall();
        assert.equal(state.slotAtBeat, null, 'already empty when the beat starts');
        assert.equal(slotOf(w), null);
    } finally { w.restore(); tick.restore(); }
});

test('site 3: End after the story left the call knots (not an early hang-up) clears it before the beat', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const id = await callbackDial(w);
        const { i, state } = minigameFor(w, id);
        i.closeConversation();
        assert.equal(i._hungUpEarly, false);
        assert.equal(state.slotAtBeat, null, 'already empty when the beat starts');
    } finally { w.restore(); tick.restore(); }
});

test('t2a: a player End with _hungUpEarly leaves the callback: the slot is not cleared, attempts chained', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const id = await callbackDial(w);
        const { i, state } = minigameFor(w, id, { choicePath: 'ring_call.0.c-0' });
        i.closeConversation();
        assert.equal(i._hungUpEarly, true);
        assert.notEqual(state.slotAtBeat, null, 'still saved at the beat');
        assert.ok(state.slotAtBeat.live.attempts.includes(id));
        // and the ringer then leaves the callback with the chained attempts
        Object.assign(w.fw.currentMinigame, { _endedByCall: true, _hungUpEarly: true });
        w.fw.endMinigame(true);
        await w.advance(100);
        assert.ok(w.ringer.callbackFor('caller').attempts.includes(id));
    } finally { w.restore(); tick.restore(); }
});

test('m2: End after the connect but before the story loads is an early hang-up: the callback stays', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const id = await callbackDial(w);
        const { i, state } = minigameFor(w, id);
        i.conversation.engine.story = null;   // opened, the ink is still loading
        i._outgoingConnected = true;          // what _connectOutgoing sets (pinned below)
        i.closeConversation();
        assert.equal(i._hungUpEarly, true);
        assert.notEqual(state.slotAtBeat, null, 'still saved at the beat');
        Object.assign(w.fw.currentMinigame, { _endedByCall: i._endedByCall, _hungUpEarly: i._hungUpEarly });
        w.fw.endMinigame(true);
        await w.advance(100);
        const cb = w.ringer.callbackFor('caller');
        assert.equal(cb.knot, 'ring_call');
        assert.ok(cb.attempts.includes(id), 'the dial id is chained');
    } finally { w.restore(); tick.restore(); }
});

test('m1: the real _connectOutgoing sets _outgoingConnected; an instance that only dialled has it falsy', () => {
    const seen = [];
    const mk = () => {
        const i = Object.create(PhoneChatMinigame.prototype);
        i.params = { ringerCall: { id: 'c1' } };
        i._ringback = { stop() { seen.push('ringback'); } };
        i.openConversation = (id) => seen.push(['open', id, i._outgoingConnected]);
        return i;
    };
    const dialled = mk();   // screen showing "Calling...", never connected
    assert.ok(!dialled._outgoingConnected, 'a dial alone leaves the flag falsy');
    const prev = globalThis.window;
    globalThis.window = { phoneRinger: { outgoingConnected: (n, id) => seen.push(['connected', n, id]) } };
    const i = mk();
    try { i._connectOutgoing('caller'); } finally { globalThis.window = prev; }
    assert.equal(i._outgoingConnected, true);
    assert.deepEqual(seen.slice(1), [['connected', 'caller', 'c1'], ['open', 'caller', true]], 'set before the story opens');
    assert.ok(!dialled._outgoingConnected, 'the other instance is unaffected');
});

test('t2b: End while still dialling leaves the original callback untouched', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const id = await callbackDial(w, false);
        const { i } = minigameFor(w, id);
        i.closeConversation();
        assert.equal(w.ringer.callbackFor('caller').knot, 'ring_call');
        assert.equal(slotOf(w).live.state, 'missed');
        assert.equal(w.ringer.callStoryDone(id), false);
    } finally { w.restore(); tick.restore(); }
});

// ---- an answered (incoming) call, and a panel over it, against the real ringer --------------------

/** An incoming call answered in the real ringer, with the real minigame standing in for its scene. */
async function incomingCall(w, extra = {}, choicePath = 'ring_call.0.c-0') {
    w.nm._handleEventMapping('caller', 'room_entered', cfg(extra), {});
    await w.advance(300);
    if (!extra.disableClose) w.click('.incoming-call-answer');
    await w.advance(extra.disableClose ? 8000 : 900);
    assert.equal(w.ringer.stateOf('caller'), 'connected');
    const id = w.fw.currentMinigame.params.ringerCall.id;
    const { i, state } = minigameFor(w, id, { choicePath });
    i.params.ringerCall = { id, direction: 'incoming' };
    i.params.disableClose = extra.disableClose === true;
    return { i, state, id };
}
/** The world's window, for the length of `fn`: the minigame's own hooks reach the real ringer. */
function onPage(w, over, fn) {
    const prev = {};
    for (const k of Object.keys(over)) { prev[k] = w.win[k]; w.win[k] = over[k]; }
    try { return fn(); } finally { Object.assign(w.win, prev); }
}
const missedEvents = (w) => w.dispatcher.emitted.filter(([n]) => n === 'phone_call_missed:caller').length;

for (const [name, act] of [
    ['the story ended', (i) => i._releaseForcedCall()],
    ['#exit_conversation', (i) => i._exitRingerCall()],
]) {
    test(`an answered call, ${name}: nothing is saved while the phone is still open`, async () => {
        const tick = fakeClock();
        const w = makeWorld({ npcs: [npc] });
        try {
            const { i } = await incomingCall(w);
            assert.equal(slotOf(w)?.live?.state, 'connected', 'saved while the story runs');
            act(i);
            assert.equal(slotOf(w), null);
        } finally { w.restore(); tick.restore(); }
    });
}

test('an answered call hung up early keeps its saved slot until the call closes', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const { i } = await incomingCall(w);
        i.closeConversation();
        assert.equal(i._hungUpEarly, true);
        assert.equal(slotOf(w)?.live?.state, 'connected');
    } finally { w.restore(); tick.restore(); }
});

for (const disableClose of [false, true]) {
    test(`a form over ${disableClose ? 'a forced' : 'an ordinary'} call: the ringer keeps the call, and a forced shut ends it there`, async () => {
        const tick = fakeClock();
        const w = makeWorld({ npcs: [npc] });
        try {
            const { i } = await incomingCall(w, { disableClose });
            let baseCalls = 0;
            i.params.onComplete = () => { baseCalls += 1; };
            const form = { _sceneType: 'helpdesk', params: {} };
            onPage(w, { inkMinigameLaunch: { waiting: () => true, flush: () => { w.fw.currentMinigame = form; return true; } } }, () => {
                assert.equal(i._openReturnLaunch(['helpdesk_request:main_desk']), true);
            });
            assert.equal(i.params.suspended, true);
            assert.equal(w.ringer.stateOf('caller'), 'connected', 'held, not over');
            w.fw.currentMinigame = null;
            i.params.onComplete(false, { viaChild: true });
            i.params.onComplete(false, { viaChild: true });
            await w.advance(100);
            assert.equal(baseCalls, 2, 'the phone\'s own onComplete still runs');
            assert.equal(i.params.suspended, false);
            if (disableClose) {
                assert.equal(missedEvents(w), 0, 'a forced call is not missed');
                assert.notEqual(w.ringer.stateOf('caller'), null, 'it rings again');
            } else {
                assert.equal(missedEvents(w), 1, 'missed once');
                assert.equal(w.ringer.stateOf('caller'), null);
            }
        } finally { w.restore(); tick.restore(); }
    });
}

test('a panel opened from the read hold and forced shut: the call was heard, so it is not missed', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const { i } = await incomingCall(w);
        i._exitRingerCall();
        i._exitHold = 'hold';
        i._sceneType = 'phone-chat';
        w.fw.currentMinigame = i;
        onPage(w, { startNotesMinigame: () => { w.fw.currentMinigame = { _sceneType: 'notes', params: {} }; } }, () => {
            assert.equal(i._openPanelOverCall('notes'), true);
        });
        w.fw.currentMinigame = null;
        i.params.onComplete(false, { viaChild: true });
        await w.advance(100);
        assert.equal(missedEvents(w), 0);
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(w.ringer.callbackFor('caller'), null);
    } finally { w.restore(); tick.restore(); }
});

test('End on an answered call whose story has left the call knots: a finished call, its slot goes at once', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const { i } = await incomingCall(w, {}, 'start.0.c-0');
        i.closeConversation();
        assert.equal(i._hungUpEarly, false);
        assert.equal(slotOf(w), null);
    } finally { w.restore(); tick.restore(); }
});
