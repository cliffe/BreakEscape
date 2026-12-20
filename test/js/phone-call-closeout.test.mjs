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
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({});
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
globalThis.document = {
    body: { tagName: 'BODY' },
    documentElement: { tagName: 'HTML' },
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
    tick.pending = () => timers.length;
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
        contains: (n) => n?.inside === true,
    };
    i._resetSkip = () => {}; i._flushPendingMessages = () => {};   // closeConversation's early steps
    return { i, state };
}
const INSIDE = { inside: true, tagName: 'DIV' };
let swallowed = false;
const press = (key, { target = INSIDE, repeat = false } = {}) => {
    let prevented = false; swallowed = false;
    for (const fn of [...(docListeners.keydown || [])]) fn({ key, target, repeat, preventDefault() { prevented = true; }, stopPropagation() { swallowed = true; } });
    return prevented;
};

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

test('the X / End call button (closeConversation) closes at once during the hold', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        i.closeConversation();   // the real End call / back arrow / Esc path
        assert.deepEqual(state.completed, [true]);
        tick(HOLD * 2);
        assert.deepEqual(state.completed, [true], 'no second close from the timer');
        assert.equal((docListeners.keydown || new Set()).size, 0, 'key listener removed');
    } finally { tick.restore(); }
});

test('X / End call / Esc while the call waits for its last clip closes at once, with no hold after', () => {
    const tick = clock();
    try {
        const { i, state } = textCall({ playing: true });
        i._completeRingerCallWithBeat(true);
        tick(500);
        assert.deepEqual(state.completed, [], 'still waiting for the clip');
        i.closeConversation();
        assert.deepEqual(state.completed, [true], 'closed at once');
        assert.ok(state.stopped >= 1, 'the clip was stopped');
        tick(HOLD * 3 + 3000);
        assert.deepEqual(state.completed, [true], 'no clip-wait poll or hold closes it again');
        assert.equal((docListeners.keydown || new Set()).size, 0);
        assert.equal(Object.keys(state.panel).length, 0);
    } finally { tick.restore(); }
});

test('a click on the panel while the call waits for its last clip closes at once', () => {
    const tick = clock();
    try {
        const { i, state } = textCall({ playing: true });
        i._completeRingerCallWithBeat(true);
        tick(500);
        state.panel.click({ stopPropagation() {} });
        assert.deepEqual(state.completed, [true]);
        tick(HOLD * 3);
        assert.deepEqual(state.completed, [true], 'no hold afterwards');
    } finally { tick.restore(); }
});

test('a repeated Enter keydown (key held) does not close the hold early', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        assert.equal(press('Enter', { repeat: true }), false, 'a repeat is left alone');
        assert.deepEqual(state.completed, []);
        assert.equal(press('Enter'), true, 'a fresh press still closes');
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

test('a key typed in a text field, inside the phone or out, is not swallowed and does not close the call', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        const cases = [
            { inside: true, tagName: 'INPUT' }, { inside: true, tagName: 'TEXTAREA' }, { inside: true, tagName: 'SELECT' },
            { inside: true, tagName: 'DIV', isContentEditable: true }, { inside: false, tagName: 'INPUT' },
        ];   // (a non-field target outside the phone now counts: see the close-out nits below)
        for (const target of cases) {
            assert.equal(press('Enter', { target }), false, 'no preventDefault');
            assert.equal(swallowed, false, 'no stopPropagation');
            assert.deepEqual(state.completed, [], 'did not close');
        }
        assert.equal(press('Enter'), true, 'a key on the phone still closes');
    } finally { tick.restore(); }
});

test('Enter with no element focused (target is body) closes the hold early', () => {
    for (const target of [document.body, document.documentElement]) {
        const tick = clock();
        try {
            const { i, state } = textCall();
            i._completeRingerCallWithBeat(true);
            tick(100);
            assert.equal(press('Enter', { target }), true, 'consumed');
            assert.deepEqual(state.completed, [true], 'closed early');
        } finally { tick.restore(); }
    }
});

test('cleanup() on its own leaves no timer or listener behind, in the hold or the clip wait', () => {
    globalThis.window ||= {};
    for (const playing of [false, true]) {
        const tick = clock();
        try {
            const { i, state } = textCall({ playing });
            i.complete = (v) => { state.completed.push(v); };   // does not clear the hold itself
            i._resetRingerCallOnTeardown = () => {}; i._emitConversationClosed = () => {}; i._stopDial = () => {};
            i._unwatchChoiceGlobals = () => {}; i._endSocialRun = () => {};
            i._callVoice.destroy = () => {}; i.ui.cleanup = () => {};
            i._completeRingerCallWithBeat(true);
            tick(300);
            i.cleanup();
            assert.equal((docListeners.keydown || new Set()).size, 0, 'key listener removed');
            assert.equal(Object.keys(state.panel).length, 0, 'panel listener removed');
            assert.equal(tick.pending(), 0, 'no timer left pending (hold or clip-wait poll)');
            state.playing = false;
            tick(HOLD * 3 + 3000);
            assert.deepEqual(state.completed, [], 'no timer fires after cleanup');
            assert.equal((docListeners.keydown || new Set()).size, 0, 'no hold armed after cleanup');
        } finally { tick.restore(); }
    }
});

test('a player hang-up (selfClose false) still closes at once, with no hold', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(false);
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

test('terminal look: End while the last clip plays closes at once; a click does not close it', () => {
    const tick = clock();
    try {
        const { i, state } = textCall({ playing: true });
        i.params.theme = 'terminal';
        i._completeRingerCallWithBeat(true);
        tick(300);
        assert.deepEqual(state.completed, [], 'waiting for the clip');
        assert.equal(state.panel.click, undefined, 'a click is not armed in the terminal look');
        i.closeConversation();
        assert.deepEqual(state.completed, [true], 'closed at once');
        assert.equal(tick.pending(), 0, 'no timer left pending');
        tick(HOLD * 3 + 3000);
        assert.deepEqual(state.completed, [true], 'nothing closes it a second time');
    } finally { tick.restore(); }
});

test('terminal look: End during the read beat closes at once; a click does not close it', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i.params.theme = 'terminal';
        i._completeRingerCallWithBeat(true);
        tick(100);
        assert.deepEqual(state.completed, [], 'in the read beat');
        assert.equal(state.panel.click, undefined, 'a click is not armed in the terminal look');
        i.closeConversation();
        assert.deepEqual(state.completed, [true], 'closed at once');
        assert.equal(tick.pending(), 0, 'read-beat timer cleared');
        tick(HOLD * 3 + 3000);
        assert.deepEqual(state.completed, [true], 'nothing closes it a second time');
    } finally { tick.restore(); }
});

test('handset player hang-up: a second End during the 0.9 s beat closes at once', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i.ui = { showCallEnded: () => true };
        i._completeRingerCallWithBeat(false);
        tick(200);
        assert.deepEqual(state.completed, [], 'in the beat');
        i.closeConversation();
        assert.deepEqual(state.completed, [true], 'second End closed at once');
        assert.equal(tick.pending(), 0, 'beat timer cleared');
        tick(HOLD * 2);
        assert.deepEqual(state.completed, [true], 'the beat timer does not close it again');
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

// ---- EH2 20 Dec close-out nits: the hold-to-close key counts any target that is not a text field ----

test('a repeated Escape keydown (key held) does not close the hold early; a fresh Escape does', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        assert.equal(press('Escape', { repeat: true }), false, 'a repeat is left alone');
        assert.deepEqual(state.completed, []);
        assert.equal(press('Escape'), true, 'a fresh press closes');
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

test('a focused canvas or HUD element outside the phone still counts: Enter, Space and Escape close the hold', () => {
    for (const target of [{ inside: false, tagName: 'CANVAS' }, { inside: false, tagName: 'DIV' }, { inside: false, tagName: 'SPAN' }]) {
        for (const key of ['Enter', ' ', 'Escape']) {
            const tick = clock();
            try {
                const { i, state } = textCall();
                i._completeRingerCallWithBeat(true);
                tick(100);
                assert.equal(press(key, { target }), true, `${key} on ${target.tagName} is consumed`);
                assert.deepEqual(state.completed, [true], `${key} on ${target.tagName} closes`);
            } finally { tick.restore(); }
        }
    }
});

test('a contenteditable target does not count, inside the phone or out', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        for (const inside of [true, false]) {
            assert.equal(press('Escape', { target: { inside, tagName: 'DIV', isContentEditable: true } }), false);
            assert.equal(swallowed, false, 'not swallowed');
        }
        assert.deepEqual(state.completed, []);
    } finally { tick.restore(); }
});

test('Enter or Space on a focused button or link outside the phone is that control\'s own business', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        for (const tagName of ['BUTTON', 'A']) for (const key of ['Enter', ' ']) {
            assert.equal(press(key, { target: { inside: false, tagName } }), false, `${key} on ${tagName}`);
            assert.equal(swallowed, false);
        }
        assert.deepEqual(state.completed, []);
    } finally { tick.restore(); }
});

// ---- R1 m3: keys meant for another dialog, or an outside control, never hang up the phone ----

// A target as the browser gives it: closest() answers the selectors the handler asks about.
function fakeEl({ tagName = 'DIV', role = null, tabindex = null, dialog = false } = {}) {
    const dialogEl = dialog ? { contains: () => false, parentElement: null, closest() { return this; } } : null;
    const el = {
        inside: false, tagName, parentElement: null,
        closest(sel) {
            const parts = sel.split(',').map((s) => s.trim());
            if (parts.includes('[role="dialog"]') && dialogEl) return dialogEl;
            if (parts.includes('button') && (tagName === 'BUTTON' || tagName === 'A' || role === 'button')) return el;
            if (parts.some((p) => p.startsWith('[tabindex]')) && tabindex !== null && tabindex !== '-1') return el;
            return null;
        },
    };
    return el;
}

test('Escape on the ending question\'s button (inside an aria-modal dialog above the phone) is left to the dialog', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        for (const key of ['Escape', 'Enter', ' ']) {
            assert.equal(press(key, { target: fakeEl({ tagName: 'BUTTON', dialog: true }) }), false, key);
            assert.equal(swallowed, false, `${key} not swallowed`);
        }
        assert.equal(press('Escape', { target: fakeEl({ tagName: 'DIV', dialog: true }) }), false, 'a non-control in the dialog too');
        assert.deepEqual(state.completed, []);
        assert.equal(press('Escape'), true, 'the phone\'s own Escape still closes');
    } finally { tick.restore(); }
});

test('Enter and Space on an outside role=button div (or tabindex stop) are that control\'s own; a focused canvas still counts', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        for (const key of ['Enter', ' ']) {
            assert.equal(press(key, { target: fakeEl({ role: 'button' }) }), false, `${key} on role=button`);
            assert.equal(press(key, { target: fakeEl({ tabindex: '0' }) }), false, `${key} on tabindex=0`);
        }
        assert.deepEqual(state.completed, []);
        assert.equal(press('Escape', { target: fakeEl({ role: 'button' }) }), true, 'Escape on a HUD button still hangs up');
    } finally { tick.restore(); }
});

test('a focused canvas that carries tabindex counts', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        assert.equal(press('Enter', { target: fakeEl({ tagName: 'CANVAS', tabindex: '0' }) }), true);
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

// ---- EH1 m1: nothing focused (target is body) with another dialog shown over the call ----

// document.querySelectorAll answers the overlay list; each overlay has its own display, as the
// ringer's shownOnScreen reads it through getComputedStyle.
function withOverlays(overlays, fn) {
    const saved = { qsa: document.querySelectorAll, view: document.defaultView };
    document.querySelectorAll = () => overlays;
    document.defaultView = { getComputedStyle: (n) => ({ display: n.display || 'block' }) };
    try { fn(); } finally {
        if (saved.qsa) document.querySelectorAll = saved.qsa; else delete document.querySelectorAll;
        if (saved.view) document.defaultView = saved.view; else delete document.defaultView;
    }
}
const overlay = (display) => ({ isConnected: true, display, parentElement: null, contains: () => false });

test('Escape with body focused and the ending question (data-blocks-ring) shown is left to that dialog', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        withOverlays([overlay('flex')], () => {
            assert.equal(press('Escape', { target: document.body }), false, 'body target, overlay shown');
            assert.equal(press('Escape', { target: document.documentElement }), false, 'html target too');
        });
        assert.deepEqual(state.completed, []);
    } finally { tick.restore(); }
});

test('Escape with body focused and the overlay present but hidden still hangs up', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        withOverlays([overlay('none')], () => {
            assert.equal(press('Escape', { target: document.body }), true, 'a hidden credits / KO overlay does not block');
        });
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});

test('Escape with body focused and no other dialog hangs up (unchanged)', () => {
    const tick = clock();
    try {
        const { i, state } = textCall();
        i._completeRingerCallWithBeat(true);
        tick(100);
        withOverlays([], () => {
            assert.equal(press('Escape', { target: document.body }), true);
        });
        assert.deepEqual(state.completed, [true]);
    } finally { tick.restore(); }
});
