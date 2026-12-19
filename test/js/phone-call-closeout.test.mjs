// F1: a call that ends itself ("Hang up." / END) with no call screen and no terminal look closed the
// phone at once, so the NPC's close-out line was on screen for ~25 ms. _completeRingerCallWithBeat now
// holds the phone open for CALL_LAST_LINE_HOLD_MS (1.5 s); a click on the panel or Enter/Space/Escape
// closes early; a player hang-up (selfClose false) still closes at once. F2 guard: an answered ring
// logs no "Missed call", an unanswered one still does.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, endCall } from './phone-ring-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const lock = await import(dataUrl(readFileSync(join(chat, 'phone-call-lock.js'), 'utf8')));
const HOLD = 1500;

const docListeners = {};
globalThis.__stubs = { lock };
const header = `
const S = globalThis.__stubs;
const { phoneCloseLocked, phoneEscapeAction, FORCED_CALL_END_CLOSE_MS, TERMINAL_CALL_END_READ_MS } = S.lock;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } addEventListener() {} cleanup() {} }
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}), classifyPhoneLine = () => ({}),
  displayPhoneLine = () => ({}), phoneStepLines = () => [], choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = (p) => p && p.voiced === true,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(),
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({});
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
globalThis.document = {
    addEventListener(t, fn) { (docListeners[t] ||= new Set()).add(fn); },
    removeEventListener(t, fn) { docListeners[t]?.delete(fn); },
};
const { PhoneChatMinigame } = await import(dataUrl(header + src));

function clock() {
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

/** A no-call-screen, non-terminal call (the text-thread look). */
function textCall({ playing = false } = {}) {
    const state = { playing, completed: [], stopped: 0, panel: {} };
    const i = Object.create(PhoneChatMinigame.prototype);
    i.params = { ringerCall: { id: 'c1' } };
    i.gameState = { isActive: true };
    i.complete = (v) => { state.completed.push(v); i.gameState.isActive = false; i._clearCallHold(); };
    i.ui = { showCallEnded: () => false };
    i._callVoice = { stop() { state.stopped += 1; state.playing = false; }, tts: { isPlaying: () => state.playing } };
    i.container = {
        addEventListener(t, fn) { state.panel[t] = fn; },
        removeEventListener(t) { delete state.panel[t]; },
    };
    return { i, state };
}
const press = (key) => { let prevented = false; for (const fn of [...(docListeners.keydown || [])]) fn({ key, preventDefault() { prevented = true; }, stopPropagation() {} }); return prevented; };

test('a self-closing text-thread call holds the phone open for 1.5 s, then closes', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(0);
        assert.deepEqual(state.completed, [], 'not closed the instant the call ends');
        tick(HOLD - 100);
        assert.deepEqual(state.completed, [], 'still open just under 1.5 s');
        tick(200);
        assert.deepEqual(state.completed, [true], 'closed once, after 1.5 s');
        assert.equal(Object.keys(state.panel).length, 0, 'panel click listener removed');
        assert.equal((docListeners.keydown || new Set()).size, 0, 'key listener removed');
    } finally { tick.restore(); }
});

test('a self-closing call with a call screen (handset look) also holds 1.5 s; a player hang-up keeps the 900 ms beat', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i.ui = { showCallEnded: () => true };
        i._completeRingerCallWithBeat(true);
        tick(1400);
        assert.deepEqual(state.completed, [], 'open at 1.4 s');
        tick(200);
        assert.deepEqual(state.completed, [true], 'closed by 1.6 s');
        const b = textCall();
        b.i.ui = { showCallEnded: () => true };
        b.i._completeRingerCallWithBeat(false);
        tick(1000);
        assert.deepEqual(b.state.completed, [true], 'player hang-up: 900 ms beat as before');
    } finally { tick.restore(); }
});

test('a click on the panel closes the held call early', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(300);
        state.panel.click({ stopPropagation() {} });
        assert.deepEqual(state.completed, [true], 'closed by the click');
        tick(HOLD * 2);
        assert.deepEqual(state.completed, [true], 'the timer does not close it a second time');
    } finally { tick.restore(); }
});

test('Enter, Space and Escape each close the held call early; other keys do not', () => {
    for (const key of ['Enter', ' ', 'Escape']) {
        const tick = clock();
        try {
            const { i, state } = textCall();
            i._completeRingerCallWithBeat(true);
            tick(200);
            assert.equal(press('a'), false);
            assert.deepEqual(state.completed, [], 'an ordinary key does nothing');
            assert.equal(press(key), true, `${JSON.stringify(key)} is consumed`);
            assert.deepEqual(state.completed, [true], `${JSON.stringify(key)} closes early`);
        } finally { tick.restore(); }
    }
});

test('the X button (a click on the panel) still closes at once during the hold', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        state.panel.click({ stopPropagation() {} });   // X is inside the panel: the capture click catches it
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

test('a player hang-up (selfClose false) still closes at once, with no hold', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(false);
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

test('with a clip still playing the 1.5 s floor still holds after it ends, and closing stops the clip without error', () => {
    const tick = clock();
    try {
        const { i, state } = textCall({ playing: true });
        i._completeRingerCallWithBeat(true);
        tick(3000);
        assert.deepEqual(state.completed, [], 'waits for the clip');
        state.playing = false;
        tick(210);                                   // the poll notices the clip ended
        assert.deepEqual(state.completed, [], 'floor holds after the clip');
        tick(HOLD + 10);
        assert.deepEqual(state.completed, [true]);
        assert.ok(state.stopped >= 1, 'stop() was called on close');
    } finally { tick.restore(); }
});

test('idempotent: a second self-close schedules no second hold', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        i._completeRingerCallWithBeat(true);
        tick(HOLD + 50);
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

// ---- F2 guard: the ringer's answered state ----------------------------------------------------
const npc = { id: 'caller', displayName: 'Caller One' };
const ringConfig = { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 };
const callRows = (w) => w.nm.getConversationHistory('caller').filter((m) => m.type === 'call');

test('an answered ring that ends by its own path logs no "Missed call"', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig, {});
        await w.advance(300);
        w.click('.incoming-call-answer');
        await w.advance(800);
        await w.advance(5000);
        endCall(w);
        await w.advance(30000);
        const texts = callRows(w).map((m) => m.text);
        assert.ok(!texts.some((t) => /Missed/.test(t)), `rows: ${JSON.stringify(texts)}`);
        assert.equal(texts.length, 1);
    } finally { w.restore(); }
});

test('an unanswered ring still logs exactly one "Missed call"', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig, {});
        await w.advance(300);
        await w.advance(30000);
        assert.deepEqual(callRows(w).map((m) => m.text), ['Missed call']);
    } finally { w.restore(); }
});
