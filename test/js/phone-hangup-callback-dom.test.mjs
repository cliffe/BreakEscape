// MI2: the real adapter and the real minigame for a hung-up story call. The adapter's end hook carries
// hungUpEarly to the ringer, the same-knot yield reads the contact's `call` entries, the onHangUp opt-out
// reaches the ringer through phoneRinger.offer (ring objects built as npc-manager builds them), a Call
// back dial hung up early leaves the callback again, a reload restores it. Then PhoneChatMinigame's real
// closeConversation (End, Esc) sets _hungUpEarly and not in the finished gap or the exit beat.
// The ringer-only cases are phone-hangup-callback.test.mjs. Run with plain node.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, NPCManager } from './phone-ring-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const chat = join(js, 'minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');

// ---- the adapter and ringer, in a jsdom world ------------------------------------------------

const npc = { id: 'caller', displayName: 'Caller One' };
const cfg = (extra = {}) => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, cooldown: 0, callLabel: 'Caller', ...extra });
const loaded = async (w, ms = 50) => { w.dispatcher.emit('game_loaded', {}); await w.advance(ms); };
const HUNG = { _endedByCall: true, _hungUpEarly: true };

function withToasts(w) {
    const toasts = [];
    w.win.showNotification = (text) => toasts.push(text);
    return toasts;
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
/** Ring `caller` from a mapping, answer it, and end the connected call with `flags`. */
async function ringAnswerEnd(w, flags, mapping = {}) {
    w.nm._handleEventMapping('caller', 'room_entered', cfg(mapping), {});
    await w.advance(300);
    w.click('.incoming-call-answer');
    await w.advance(800);
    assert.equal(w.ringer.stateOf('caller'), 'connected');
    Object.assign(w.fw.currentMinigame, flags);
    w.fw.endMinigame(true);
    await w.advance(100);
}

test('the adapter carries hungUpEarly: a callback, one toast, the header "Call back", no missed row', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const toasts = withToasts(w);
        await ringAnswerEnd(w, HUNG);
        assert.equal(w.ringer.callbackFor('caller').knot, 'ring_call');
        assert.deepEqual(toasts, ['Call ended early. Call Caller One back from the phone.']);
        const rows = (w.nm.conversationHistory.get('caller') || []).filter((m) => m.type === 'call').map((m) => m.text);
        assert.ok(!rows.includes('Missed call'), JSON.stringify(rows));
        assert.equal(w.ringer.callButtonFor('caller', openPhone(w)).kind, 'callback');
        assert.ok(w.dispatcher.emitted.some(([n]) => n === 'phone_call_hung_up:caller'));
    } finally { w.restore(); }
});

test('an ordinary End (no hungUpEarly) leaves nothing', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const toasts = withToasts(w);
        await ringAnswerEnd(w, { _endedByCall: true });
        assert.equal(w.ringer.callbackFor('caller'), null);
        assert.deepEqual(toasts, []);
    } finally { w.restore(); }
});

test('5: a `call` entry on the same knot yields; on a different knot the callback wins, and the entry\'s "Call" returns once it is dialled', async () => {
    const same = makeWorld({ npcs: [{ ...npc, call: { knot: 'ring_call' } }] });
    try {
        withToasts(same);
        await ringAnswerEnd(same, HUNG);
        assert.equal(same.ringer.callbackFor('caller'), null);
        assert.equal(same.ringer.callButtonFor('caller', openPhone(same)).kind, 'connect');
    } finally { same.restore(); }

    const hidden = makeWorld({ npcs: [{ ...npc, call: { knot: 'ring_call', button: false } }] });
    try {
        withToasts(hidden);
        await ringAnswerEnd(hidden, HUNG);
        assert.equal(hidden.ringer.callbackFor('caller').knot, 'ring_call', 'a button:false entry never covers');
    } finally { hidden.restore(); }

    const whenFalse = makeWorld({ npcs: [{ ...npc, call: { knot: 'ring_call', when: 'globalVars.never' } }] });
    try {
        withToasts(whenFalse);
        await ringAnswerEnd(whenFalse, HUNG);
        assert.equal(whenFalse.ringer.callbackFor('caller').knot, 'ring_call');
    } finally { whenFalse.restore(); }

    const other = makeWorld({ npcs: [{ ...npc, call: { knot: 'support_call' } }] });
    try {
        withToasts(other);
        await ringAnswerEnd(other, HUNG);
        assert.equal(other.ringer.callbackFor('caller').knot, 'ring_call');
        const phone = openPhone(other);
        assert.equal(other.ringer.callButtonFor('caller', phone).kind, 'callback', 'one button, the callback first');
        assert.equal(other.ringer.placeCall('caller', {}), true);
        const p = other.calls.started.at(-1).params;
        other.ringer.outgoingConnected('caller', p.ringerCall.id);
        Object.assign(other.fw.currentMinigame, { _endedByCall: true, _callFinished: true });
        other.fw.endMinigame(true);
        await other.advance(100);
        assert.equal(other.ringer.callbackFor('caller'), null);
        assert.equal(other.ringer.callButtonFor('caller', openPhone(other)).kind, 'connect', 'the entry\'s Call is back');
    } finally { other.restore(); }
});

test('7: a Call back dial hung up early leaves the callback again; a plain entry dial hung up early leaves none', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const toasts = withToasts(w);
        await ringAnswerEnd(w, { _endedByCall: false });   // row 32: a plain miss-style callback
        assert.ok(w.ringer.callbackFor('caller'));
        openPhone(w);
        assert.equal(w.ringer.placeCall('caller', {}), true);
        const p = w.calls.started.at(-1).params;
        w.ringer.outgoingConnected('caller', p.ringerCall.id);
        assert.equal(w.ringer.callbackFor('caller'), null, 'cleared at connect');
        Object.assign(w.fw.currentMinigame, HUNG);
        w.fw.endMinigame(true);
        await w.advance(100);
        assert.equal(w.ringer.callbackFor('caller').knot, 'ring_call', 'left again');
        assert.deepEqual(toasts, ['Call ended early. Call Caller One back from the phone.']);
    } finally { w.restore(); }

    const e = makeWorld({ npcs: [{ ...npc, call: { knot: 'desk_call' } }] });
    try {
        const toasts = withToasts(e);
        openPhone(e);
        assert.equal(e.ringer.placeCall('caller', {}), true);
        const p = e.calls.started.at(-1).params;
        e.ringer.outgoingConnected('caller', p.ringerCall.id);
        Object.assign(e.fw.currentMinigame, HUNG);
        e.fw.endMinigame(true);
        await e.advance(100);
        assert.equal(e.ringer.callbackFor('caller'), null);
        assert.deepEqual(toasts, []);
    } finally { e.restore(); }
});

test('8: a reload with the hang-up callback pending brings "Call back" back, and dialling clears it', async () => {
    const a = makeWorld({ npcs: [npc] });
    let slot;
    try {
        withToasts(a);
        await ringAnswerEnd(a, HUNG);
        slot = JSON.parse(JSON.stringify(a.nm.getNPC('caller').pendingCall));
        assert.equal(slot.live.state, 'missed');
    } finally { a.restore(); }
    const b = makeWorld({ npcs: [npc] });
    try {
        b.nm.restorePhoneState({ caller: { history: [], currentKnot: 'start', pendingCall: slot } });
        await loaded(b);
        assert.equal(b.ringer.callbackFor('caller').knot, 'ring_call');
        assert.equal(b.ringer.callButtonFor('caller', openPhone(b)).kind, 'callback');
        assert.equal(b.ringer.placeCall('caller', {}), true);
        b.ringer.outgoingConnected('caller', b.calls.started.at(-1).params.ringerCall.id);
        assert.equal(b.ringer.callbackFor('caller'), null);
    } finally { b.restore(); }
});

test('10: onHangUp "none" reaches the ringer through phoneRinger.offer, on a ring object and as a mapping-level key', async () => {
    const cases = {
        'ring.onHangUp': { ring: { onHangUp: 'none' } },
        'ring: true with a mapping-level key': { ring: true, onHangUp: 'none' },
        // as npc-manager builds a voiced mapping held by a fight: a ring object with no onHangUp
        'a held call (ring built without the key)': { ring: { ringWhile: 'globalVars.pending', untilAnswered: true }, onHangUp: 'none' },
    };
    for (const [name, extra] of Object.entries(cases)) {
        const w = makeWorld({ npcs: [npc] });
        try {
            const toasts = withToasts(w);
            w.win.gameState.globalVariables.pending = true;
            w.win.phoneRinger.offer({ npcId: 'caller', knot: 'ring_call', callLabel: 'Caller', ...extra });
            await w.advance(300);
            w.click('.incoming-call-answer');
            await w.advance(800);
            Object.assign(w.fw.currentMinigame, HUNG);
            w.fw.endMinigame(true);
            await w.advance(100);
            assert.equal(w.ringer.callbackFor('caller'), null, name);
            assert.deepEqual(toasts, [], name);
        } finally { w.restore(); }
    }
    // the default, and ring.onHangUp winning over a mapping-level value
    for (const extra of [{ ring: true }, { ring: { onHangUp: 'callback' }, onHangUp: 'none' }]) {
        const w = makeWorld({ npcs: [npc] });
        try {
            withToasts(w);
            w.win.phoneRinger.offer({ npcId: 'caller', knot: 'ring_call', callLabel: 'Caller', ...extra });
            await w.advance(300);
            w.click('.incoming-call-answer');
            await w.advance(800);
            Object.assign(w.fw.currentMinigame, HUNG);
            w.fw.endMinigame(true);
            await w.advance(100);
            assert.equal(w.ringer.callbackFor('caller').knot, 'ring_call', JSON.stringify(extra));
        } finally { w.restore(); }
    }
});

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
    body: { tagName: 'BODY' }, documentElement: { tagName: 'HTML' },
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

test('12: End on a ringer call parked at a call-knot choice sets _hungUpEarly before the story is reset home', () => {
    const tick = fakeClock();
    try {
        const { i, state } = liveCall();
        i.closeConversation();
        assert.equal(i._hungUpEarly, true);
        assert.equal(i._endedByCall, true);
        assert.deepEqual(state.moved, ['start'], 'the reset still runs');
        tick(1000);
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

test('12: Esc on the same call is End call, and sets it too; mid-monologue counts', () => {
    const tick = fakeClock();
    try {
        const { i } = liveCall();
        let prevented = false;
        i.handleKeyPress({ key: 'Escape', repeat: false, preventDefault() { prevented = true; } });
        assert.equal(prevented, true);
        assert.equal(i._hungUpEarly, true);
        const mid = liveCall({ choicePath: null, canContinue: true, knot: 'ring_call' });
        mid.i.closeConversation();
        assert.equal(mid.i._hungUpEarly, true);
    } finally { tick.restore(); }
});

test('12: the flag reaches the ringer through the real end hook (a minigame with _hungUpEarly set by closeConversation)', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        withToasts(w);
        w.nm._handleEventMapping('caller', 'room_entered', cfg(), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(800);
        const call = w.fw.currentMinigame;
        const { i } = liveCall();
        i.params.ringerCall = call.params.ringerCall;
        i.closeConversation();
        Object.assign(call, { _endedByCall: i._endedByCall, _hungUpEarly: i._hungUpEarly });
        w.fw.endMinigame(true);
        await w.advance(100);
        assert.equal(w.ringer.callbackFor('caller').knot, 'ring_call');
    } finally { w.restore(); tick.restore(); }
});

test('13: in the finished gap, or during the "Call ended" exit beat, it is not an early hang-up', () => {
    const tick = fakeClock();
    try {
        const gap = liveCall({ flags: { _callFinished: true } });
        gap.i.closeConversation();
        assert.equal(gap.i._hungUpEarly, false);
        const beat = liveCall({ flags: { _callEndedPending: true } });
        beat.i._callCloseNow = () => {};
        beat.i.closeConversation();
        assert.ok(!beat.i._hungUpEarly, 'the early return leaves it unset');
        const noAnswer = liveCall({ flags: { _noAnswer: true } });
        noAnswer.i.closeConversation();
        assert.equal(noAnswer.i._hungUpEarly, false);
    } finally { tick.restore(); }
});

test('14: a story already reset to the home knot, or at its end, is not an early hang-up', () => {
    const tick = fakeClock();
    try {
        const home = liveCall({ choicePath: 'start.0.c-0' });
        home.i.closeConversation();
        assert.equal(home.i._hungUpEarly, false);
        const ended = liveCall({ choicePath: null });
        ended.i.closeConversation();
        assert.equal(ended.i._hungUpEarly, false);
    } finally { tick.restore(); }
});

test('a non-ringer thread closes as before: _hungUpEarly is false', () => {
    const tick = fakeClock();
    try {
        const { i } = liveCall();
        i.params = { npcId: 'caller' };
        i.ui = { showContactList() {}, cancelOpening() {} };
        i.closeConversation();
        assert.equal(i._hungUpEarly, false);
    } finally { tick.restore(); }
});

test('m1: a call the NPC ends (social influence sets _endedByNpc) is not hung up early, though its knot is unfinished', () => {
    const tick = fakeClock();
    try {
        const { i, state } = liveCall();
        i._endedByNpc = true;
        i.closeConversation();
        assert.equal(i._hungUpEarly, false);
        assert.equal(i._endedByCall, true, 'the call still ends');
        assert.deepEqual(state.moved, ['start'], 'and the story still resets home');
    } finally { tick.restore(); }
});

test('t2: a Call back dial hung up early fires phone_call_hung_up', async () => {
    {
        const w = makeWorld({ npcs: [npc] });
        try {
            withToasts(w);
            await ringAnswerEnd(w, { _endedByCall: false });   // a missed ring leaves the callback
            openPhone(w);
            assert.equal(w.ringer.placeCall('caller', {}), true);
            w.ringer.outgoingConnected('caller', w.calls.started.at(-1).params.ringerCall.id);
            w.dispatcher.emitted.length = 0;
            Object.assign(w.fw.currentMinigame, HUNG);
            w.fw.endMinigame(true);
            await w.advance(100);
            assert.equal(w.dispatcher.emitted.filter(([n]) => n === 'phone_call_hung_up:caller').length, 1);
        } finally { w.restore(); }
    }
});

// ---- MI2 polish: the toast's Call back, one toast per call, callKnot in the saved thread ----------

/** Record every showNotification call whole: [text, type, title, duration, options]. */
function withToastCalls(w) {
    const calls = [];
    w.win.showNotification = (...args) => { calls.push(args); return null; };
    return calls;
}
const TOAST_TEXT = 'Call ended early. Call Caller One back from the phone.';

test('MI2-3 the "Call ended early" toast carries a Call back action that dials the callback, once', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const calls = withToastCalls(w);
        await ringAnswerEnd(w, HUNG);
        assert.equal(calls.length, 1);
        const [text, , , , options] = calls[0];
        assert.equal(text, TOAST_TEXT, 'text unchanged');
        assert.equal(options?.action?.label, 'Call back');
        assert.equal(typeof options?.staleIf, 'function');
        assert.equal(options.staleIf(), false, 'the callback is still pending');
        openPhone(w);
        const started = w.calls.started.length;
        options.action.onPress();
        assert.equal(w.ringer.stateOf('caller'), 'connected', 'one tap dials the callback');
        assert.equal(w.calls.started.length, started + 1);
        w.ringer.outgoingConnected('caller', w.calls.started.at(-1).params.ringerCall.id);
        assert.equal(options.staleIf(), true, 'a used callback (dropped at the connect) makes a held copy stale');
        assert.doesNotThrow(() => options.action.onPress(), 'a second press does nothing');
        assert.equal(w.calls.started.length, started + 1);
    } finally { w.restore(); }
});

test('MI2-3 the toast action does nothing, and does not throw, when the phone cannot open', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const calls = withToastCalls(w);
        await ringAnswerEnd(w, HUNG);
        assert.equal(calls[0][4]?.action?.label, 'Call back', 'the toast has the action');
        const { onPress } = calls[0][4].action;
        // A live call refuses a dial (a second callback hung up while another call is connected)
        w.nm._handleEventMapping('caller', 'room_entered', cfg({ cooldown: 0 }), {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(800);
        const started = w.calls.started.length;
        assert.doesNotThrow(() => onPress());
        assert.equal(w.calls.started.length, started, 'nothing dialled');
    } finally { w.restore(); }
});

/** A phone that, once opened by the toast, behaves like the real one: registers, shows the thread, runs onInit. */
function phoneOpensOnStart(w) {
    const orig = w.fw.startMinigame.bind(w.fw);
    w.fw.startMinigame = (type, container, params) => {
        const mg = orig(type, container, params);
        if (type !== 'phone-chat' || params.ringerCall) return mg;
        Object.assign(mg, {
            phoneId: 'player_phone', gameState: { isActive: true }, currentNPCId: params.npcId,
            showIncomingCall() {}, hideIncomingCall() {}, _refreshCallButton() {},
            callReopenState() { return { params: { ...params }, thread: params.npcId }; },
        });
        w.win.phoneRinger.registerPhone(mg);
        params.onInit?.(mg);
        return mg;
    };
}

test('MI2-3 the toast action with the phone closed opens the phone on the contact and dials the callback', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const calls = withToastCalls(w);
        await ringAnswerEnd(w, HUNG);
        phoneOpensOnStart(w);
        const before = w.calls.started.length;
        assert.equal(w.fw.currentMinigame, null, 'the phone is closed');
        calls[0][4].action.onPress();
        await w.advance(100);
        const opened = w.calls.started.slice(before);
        assert.equal(opened[0].params.npcId, 'caller', 'the phone opened on the contact');
        assert.equal(opened[0].params.startKnot, null, 'reopening the thread, not jumping to a knot');
        assert.ok(opened.some((s) => s.params.ringerCall?.callback === true), 'the callback was dialled');
        assert.equal(w.ringer.stateOf('caller'), 'connected');
    } finally { w.restore(); }
});

test('MI2-3 the toast action with the callback gone does nothing', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const calls = withToastCalls(w);
        await ringAnswerEnd(w, HUNG);
        phoneOpensOnStart(w);
        const { onPress } = calls[0][4].action;
        const before = w.calls.started.length;
        w.ringer.clearStaleCallback('caller');
        assert.equal(w.ringer.callbackFor('caller'), null, 'the callback is gone');
        assert.doesNotThrow(() => onPress());
        await w.advance(100);
        assert.equal(w.calls.started.length, before, 'no phone opened for a callback that is gone');
        openPhone(w);
        assert.doesNotThrow(() => onPress());
        assert.equal(w.calls.started.length, before, 'nor dialled from an open phone');
    } finally { w.restore(); }
});

test('m2 the toast action dials from another contact\'s thread and from the contact list', async () => {
    for (const thread of ['someone_else', null]) {
        const w = makeWorld({ npcs: [npc] });
        try {
            const calls = withToastCalls(w);
            await ringAnswerEnd(w, HUNG);
            const { onPress } = calls[0][4].action;
            openPhone(w, thread);
            const before = w.calls.started.length;
            onPress();
            assert.equal(w.calls.started.length, before + 1, `${thread}: one dial`);
            assert.equal(w.calls.started.at(-1).params.ringerCall.callback, true);
            assert.equal(w.calls.started.at(-1).params.npcId, 'caller');
            assert.equal(w.ringer.stateOf('caller'), 'connected');
        } finally { w.restore(); }
    }
});

test('m2 the toast action still does nothing with another minigame open, a live call, or a call screen up', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const calls = withToastCalls(w);
        await ringAnswerEnd(w, HUNG);
        const { onPress } = calls[0][4].action;
        const before = w.calls.started.length;
        w.fw.currentMinigame = { _sceneType: 'lockpicking', _ending: false, params: {} };
        assert.doesNotThrow(() => onPress());
        assert.equal(w.calls.started.length, before, 'another minigame');
        const mg = openPhone(w, 'someone_else');
        mg.params.voiced = true;
        mg.params.ringerCall = { id: 'x' };
        assert.doesNotThrow(() => onPress());
        assert.equal(w.calls.started.length, before, 'a call screen');
    } finally { w.restore(); }
});

test('MI2-4 two finishes reported for one call id give one toast', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const toasts = withToasts(w);
        await ringAnswerEnd(w, HUNG);
        const id = w.calls.started.at(-1).params.ringerCall.id;
        w.ringer.callEnded('caller', { id, endedByCall: true, hungUpEarly: true });
        await w.advance(100);
        assert.equal(toasts.length, 1);
    } finally { w.restore(); }
});

test('MI2-4 two quick hang-ups of two calls on one contact leave one visible toast', async () => {
    const w = makeWorld({ npcs: [npc] });
    const savedDoc = globalThis.document;
    globalThis.document = w.win.document;   // an earlier test in this file leaves a stub document
    try {
        const { showNotification, removeNotification, RECENT_TOAST_MS } = await import(pathToFileURL(join(js, 'systems/notifications.js')).href);
        // info toasts paint RECENT_TOAST_MS after they are raised (the first-paint deferral), on the fake clock
        const box = w.win.document.createElement('div');
        box.id = 'notification-container';
        w.win.document.body.appendChild(box);
        // Only the renderer: the module's other globals (a toast hold on every call open) are not this test's subject
        for (const k of ['holdRecentNotifications', 'expectPanelWithin', 'gameAlert', 'gameDisplay', 'gameConfirm', 'gameConfirmOpen']) delete w.win[k];
        w.win.showNotification = showNotification;
        w.win.removeNotification = removeNotification;
        const visible = () => [...w.win.document.querySelectorAll('.notification')]
            .filter((el) => !el._toast?.closing && el.style.display !== 'none' && el.textContent.includes('Call ended early'));
        await ringAnswerEnd(w, HUNG);
        await w.advance(RECENT_TOAST_MS + 50);
        assert.equal(visible().length, 1);
        openPhone(w);
        assert.equal(w.ringer.placeCall('caller', {}), true);
        w.ringer.outgoingConnected('caller', w.calls.started.at(-1).params.ringerCall.id);
        Object.assign(w.fw.currentMinigame, HUNG);
        w.fw.endMinigame(true);
        await w.advance(RECENT_TOAST_MS + 100);
        assert.equal(visible().length, 1, visible().map((el) => el.textContent).join(' | '));
    } finally { globalThis.document = savedDoc; w.restore(); }
});

test('MI2-1 callKnot survives the saved thread: knot-name characters, 64 at most, else dropped', () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const row = (callKnot) => ({ type: 'npc', text: 'Line', read: true, callKnot });
        const kept = (v) => w.nm._phoneRowsFrom([row(v)])[0].callKnot;
        assert.equal(kept('ring_call'), 'ring_call');
        assert.equal(kept('hub.call_2'), 'hub.call_2');
        assert.equal(kept('a'.repeat(64)), 'a'.repeat(64));
        for (const bad of ['a'.repeat(65), 'has space', '<b>x</b>', 'with-dash', '', 7, true, null, ['ring_call'], { k: 1 }]) {
            assert.equal(kept(bad), undefined, `dropped ${JSON.stringify(bad)}`);
        }
        assert.ok(NPCManager.PHONE_MESSAGE_FIELDS.includes('callKnot'));
    } finally { w.restore(); }
});

test('m1 callAttempt survives the saved thread: ringer call ids (letters, digits, _ and -, 32 at most), else dropped', () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        const kept = (v) => w.nm._phoneRowsFrom([{ type: 'npc', text: 'Line', read: true, callAttempt: v }])[0].callAttempt;
        assert.equal(kept('call-12'), 'call-12');
        assert.equal(kept('a'.repeat(32)), 'a'.repeat(32));
        for (const bad of ['a'.repeat(33), 'has space', '<b>x</b>', 'dot.dot', '', 7, true, null, ['call-1'], { k: 1 }]) {
            assert.equal(kept(bad), undefined, `dropped ${JSON.stringify(bad)}`);
        }
        assert.ok(NPCManager.PHONE_MESSAGE_FIELDS.includes('callAttempt'));
    } finally { w.restore(); }
});

test('m1: the Call back dial reaches the phone-chat with the id of the call that left it', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        await ringAnswerEnd(w, HUNG);
        const first = w.calls.started.at(-1).params.ringerCall;
        assert.deepEqual(first.attempts, [], 'a first call replaces nothing');
        openPhone(w);
        assert.equal(w.ringer.placeCall('caller', {}), true);
        const rc = w.calls.started.at(-1).params.ringerCall;
        assert.equal(rc.callback, true);
        assert.deepEqual(rc.attempts, [first.id]);
    } finally { w.restore(); }
});

// ---- MI2 proof A3: End call on a call dialled from the toast ----------------------------------

test('A3: a call dialled from the toast with the phone closed ends on End call, and leaves the callback again', async () => {
    const tick = fakeClock();
    const w = makeWorld({ npcs: [npc] });
    try {
        const calls = withToastCalls(w);
        await ringAnswerEnd(w, HUNG);
        assert.equal(calls.length, 1);
        phoneOpensOnStart(w);
        assert.equal(w.fw.currentMinigame, null, 'the phone is closed');
        calls[0][4].action.onPress();
        await w.advance(100);
        tick(100);
        // the thread the toast opened was put aside for the call: the call is the open minigame
        const call = w.fw.currentMinigame;
        assert.equal(call.params.ringerCall.callback, true, 'the open minigame is the callback call');
        assert.equal(call.params.ringerCall.direction, 'outgoing');
        assert.equal(call.params.ringerCall.knot, 'ring_call');
        assert.equal(w.ringer.stateOf('caller'), 'connected');
        w.ringer.outgoingConnected('caller', call.params.ringerCall.id);   // the dial ends and the call connects
        assert.equal(w.ringer.callbackFor('caller'), null, 'dialled: the callback is used');
        // End call while the first choices show: the real closeConversation on the call's own params
        const { i } = liveCall();
        i.params.ringerCall = call.params.ringerCall;
        i.closeConversation();
        assert.equal(i._endedByCall, true, 'End call hangs up');
        assert.equal(i._hungUpEarly, true, 'an early hang-up');
        Object.assign(call, { _endedByCall: i._endedByCall, _hungUpEarly: i._hungUpEarly });
        w.fw.endMinigame(true);
        await w.advance(100);
        assert.equal(w.fw.currentMinigame?.params?.ringerCall, undefined, 'no call is left open');
        assert.equal(w.ringer.stateOf('caller'), null);
        assert.equal(w.ringer.callbackFor('caller').knot, 'ring_call', 'the callback is left again');
        assert.equal(w.ringer.callbackFor('caller').attempts.length, 2, 'both cut calls are named');
        // the dialled call's hang-up toasts again with the action (the ringer's rule for a dialled callback: test 7)
        assert.equal(calls.length, 2);
        assert.equal(calls[1][4]?.action?.label, 'Call back');
    } finally { w.restore(); tick.restore(); }
});
