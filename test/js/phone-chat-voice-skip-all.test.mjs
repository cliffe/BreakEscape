// Voiced call skip-all. First counted press (click, Space, Enter, tap) stops the clip, the next line
// comes. A second counted press in the same batch stops the clip and shows every remaining line at
// once, with no waits and no further clips, then the choices. Lines still reach the thread and the
// history; the batch's tags ran before the lines; the count resets per batch and per thread.
// Harness as phone-chat-skip-hint.test.mjs (no static import added, so no copy list changes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

console.log = () => {};
console.warn = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;

const uiStubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const hasHiddenChoicesBelow = noop, numberedChoiceText = noop, createBottomPin = () => ({ destroy: noop, pin: noop }),
  isPhoneCallMode = () => false, callLabelFor = noop, formatCallDuration = noop, callSubtitle = noop,
  CALL_STATUS_HTML = '', CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '';
`;
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const uiMod = await import(dataUrl(uiStubs + uiSrc));
const UI = uiMod.PhoneChatUI || uiMod.default;

// A fake call voice: speak() records the line and holds until skip()/stop(), or a timer of ms.
globalThis.__speaks = [];
globalThis.__tagLog = [];
const mgHeader = `
const noop = () => {};
class MinigameScene {
  constructor(c, p) { this.container = c; this.params = p; this._eventListeners = []; }
  addEventListener(element, eventType, handler, options) {
    element.addEventListener(eventType, handler, options);
    this._eventListeners.push({ element, eventType, handler, options });
  }
  cleanup() { this._eventListeners.forEach(({ element, eventType, handler, options }) => element.removeEventListener(eventType, handler, options)); this._eventListeners = []; }
}
const openModalCount = () => 0;
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class TTSManager {}
class PhoneCallVoice {
  constructor() { this._token = null; this._resolve = null; this._t = null; }
  get active() { return !!this._token; }
  speak(id, text) {
    globalThis.__speaks.push(text);
    const token = {}; this._token = token;
    return new Promise((resolve) => { this._resolve = resolve; this._t = setTimeout(() => this._end(), 5000); });
  }
  _end() { clearTimeout(this._t); this._token = null; const r = this._resolve; this._resolve = null; if (r) r(); }
  skip() { if (!this._token) return; this._end(); }
  stop() { this.skip(); }
}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const phoneCloseLocked = noop, phoneEscapeAction = noop, FORCED_CALL_END_CLOSE_MS = 0, TERMINAL_CALL_END_READ_MS = 0,
  attachPretext = async () => null, processGameActionTags = (tags) => globalThis.__tagLog.push(...tags), choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (t, raw) => ({ type: 'npc', text: raw }),
  displayPhoneLine = (t, text) => ({ type: t, text }), phoneStepLines = (t) => String(t || '').split('|').filter(Boolean), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => true, threadSpeaks = () => false,
  phoneLineVoice = (line) => ({ speakerId: 'npc1', text: line.text }), outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(),
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({});
`;
const mgSrc = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import(dataUrl(mgHeader + mgSrc));

function clock() {
    let now = 0, seq = 0, timers = [];
    globalThis.setTimeout = (fn, ms) => { const id = ++seq; timers.push({ id, at: now + (ms || 0), fn }); return id; };
    globalThis.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
    const settle = () => new Promise((r) => setImmediate(r));
    return {
        async advance(ms) {
            const end = now + ms;
            await settle();
            for (;;) {
                const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
                if (!due) break;
                now = due.at; timers = timers.filter((t) => t !== due); due.fn();
                await settle();
            }
            now = end;
            await settle();
        },
        restore() { globalThis.setTimeout = realSetTimeout; globalThis.clearTimeout = realClearTimeout; },
    };
}

function rig({ terminal = false } = {}) {
    globalThis.__speaks = []; globalThis.__tagLog = [];
    document.body.innerHTML = '<div id="host"><div id="messages-container"></div><div id="choices-container"></div><div id="typing-indicator" style="display:none"></div></div>';
    const ui = Object.create(UI.prototype);
    ui.isTerminalTheme = terminal;
    ui.isCallMode = !terminal;
    ui.currentView = 'conversation';
    ui.container = document.getElementById('host');
    ui.elements = {
        messagesContainer: document.getElementById('messages-container'),
        choicesContainer: document.getElementById('choices-container'),
        typingIndicator: document.getElementById('typing-indicator'),
    };
    ui.scrollToBottom = () => {};
    const mg = Object.create(PhoneChatMinigame.prototype);
    mg.ui = ui;
    mg.params = { voiced: true };
    mg._eventListeners = [];
    mg.addEventListener = (el, type, h) => el.addEventListener(type, h);
    mg.isConversationActive = true;
    mg._typeoutRun = 1;
    const hist = [];
    mg.history = { addMessage(type, text) { hist.push(text); } };
    mg.gameState = { isActive: true };
    mg.currentNPCId = 'npc1';
    mg.npcManager = { getNPC: () => ({ voice: {} }), npcs: {} };
    mg._pendingNpcMessages = [];
    mg._placeCallFromTags = () => false;
    mg._releaseForcedCall = () => {};
    mg._finishPretextCall = () => false;
    mg._notifyConversationEnded = () => {};
    mg._endingKeptGoing = async () => false;
    ui.getCurrentView = () => 'conversation';
    ui.incomingCallShowing = () => false;
    ui.elements.messagesContainer.getClientRects = () => [{}];
    if (terminal) {
        const origAdd = ui.addMessage;
        ui.addMessage = async function (type, text) { return origAdd.call(this, type, text, true); };
    } else {
        // the call screen shows a line whole (its subtitle needs a full call UI, not under test here)
        ui.addMessage = async (type, text) => {
            const b = document.createElement('div'); b.className = 'message-bubble';
            b.innerHTML = '<span class="message-text"></span>'; b.firstChild.textContent = text;
            ui.elements.messagesContainer.appendChild(b);
        };
    }
    return { ui, mg, hist, shown: () => [...document.querySelectorAll('.message-bubble .message-text')].map((e) => e.textContent) };
}
const RESULT = { choices: [{ text: 'a' }], canContinue: false, hasEnded: false };
const LINES = ['Line one.', 'Line two.', 'Line three.', 'Line four.'];
const click = () => document.getElementById('messages-container').click();
const key = (mg, k = ' ') => mg._onSkipKey({ key: k, target: document.body, repeat: false, preventDefault() {}, stopPropagation() {} });

// Run until the first clip is playing; returns the promise of the whole batch.
async function start(r, c, tags = ['t1:a', 't2:b']) {
    const done = r.mg._presentOutput(LINES, tags, RESULT);
    await c.advance(r.ui.isTerminalTheme ? 4000 : 1100);
    assert.deepEqual(globalThis.__speaks, ['Line one.'], 'first clip playing');
    return { done };
}

for (const terminal of [false, true]) {
    const theme = terminal ? 'terminal look' : 'call screen';

    test(`${theme}: first press skips one clip only, the next line is voiced`, async () => {
        const c = clock(); const r = rig({ terminal });
        try {
            const { done } = await start(r, c);
            click();
            await c.advance(r.ui.isTerminalTheme ? 4000 : 1500);
            assert.deepEqual(globalThis.__speaks, ['Line one.', 'Line two.'], 'one skip: next clip comes');
            assert.equal(r.mg._skipAll, false);
            assert.equal(document.querySelector('.choice-button'), null, 'no choices yet');
            r.mg._callVoice.skip(); r.mg._callVoice.skip();
            r.mg._resetSkip(); r.mg.isConversationActive = false; r.mg._paceWake?.();
        } finally { c.restore(); }
    });

    test(`${theme}: second press stops audio, shows the rest, no more clips, choices appear; tags and history intact`, async () => {
        const c = clock(); const r = rig({ terminal });
        try {
            const { done } = await start(r, c);
            click();                       // first: skip clip 1
            await c.advance(r.ui.isTerminalTheme ? 4000 : 1500);
            assert.equal(globalThis.__speaks.length, 2);
            click();                       // second: skip-all
            assert.equal(r.mg._callVoice.active, false, 'clip stopped');
            await c.advance(50);
            await done;
            assert.equal(globalThis.__speaks.length, 2, 'no clip requested after skip-all');
            assert.deepEqual(r.hist, LINES, 'every line saved, in order');
            assert.deepEqual(r.shown(), LINES, 'every line on screen');
            assert.ok(document.querySelector('.choice-button'), 'choices shown');
            assert.deepEqual(globalThis.__tagLog, ['t1:a', 't2:b'], 'tags fired once, in order');
            assert.equal(r.mg._skipAll, false, 'reset at the end of the batch');
            assert.equal(r.mg._voiceSkipPresses, 0);
        } finally { c.restore(); }
    });

    test(`${theme}: Space and Enter count as presses like a click`, async () => {
        const c = clock(); const r = rig({ terminal });
        try {
            const { done } = await start(r, c);
            key(r.mg, ' ');
            await c.advance(r.ui.isTerminalTheme ? 4000 : 1500);
            assert.equal(globalThis.__speaks.length, 2);
            key(r.mg, 'Enter');
            await c.advance(50);
            await done;
            assert.equal(globalThis.__speaks.length, 2);
            assert.deepEqual(r.hist, LINES);
            assert.ok(document.querySelector('.choice-button'));
        } finally { c.restore(); }
    });

    test(`${theme}: skip-all does not carry into the next batch after a choice, nor another thread`, async () => {
        const c = clock(); const r = rig({ terminal });
        try {
            const { done } = await start(r, c);
            click(); await c.advance(r.ui.isTerminalTheme ? 4000 : 1500); click(); await c.advance(50); await done;
            // next batch: voiced again, a single press skips only one clip
            const done2 = r.mg._presentOutput(['Next one.', 'Next two.'], [], RESULT);
            await c.advance(r.ui.isTerminalTheme ? 4000 : 1100);
            assert.equal(globalThis.__speaks.at(-1), 'Next one.', 'clips return in the next batch');
            click();
            await c.advance(r.ui.isTerminalTheme ? 4000 : 1500);
            assert.equal(globalThis.__speaks.at(-1), 'Next two.', 'one press skips one clip only');
            // a press in this thread, then another thread opens: count cleared
            r.mg._resetSkip();
            assert.equal(r.mg._voiceSkipPresses, 0);
            assert.equal(r.mg._skipAll, false);
            r.mg._callVoice.skip(); r.mg.isConversationActive = false; r.mg._paceWake?.();
            await c.advance(10000); await done2.catch(() => {});
        } finally { c.restore(); }
    });
}

test('call screen: a press in the wait between two voiced lines counts toward skip-all', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        const { done } = await start(r, c);
        click();                           // press 1 stops clip 1
        await c.advance(10);               // clip 1 resolved; line 2 now in its typing wait
        click();                           // press 2 lands in the wait
        await c.advance(50);
        await done;
        assert.equal(globalThis.__speaks.length, 1, 'no clip after the second press');
        assert.deepEqual(r.hist, LINES);
        assert.ok(document.querySelector('.choice-button'));
    } finally { c.restore(); }
});

test('a press with no clip and no wait does nothing and is not counted', () => {
    const r = rig({ terminal: false });
    assert.equal(r.mg._onVoiceSkipPress(), false);
    assert.equal(r.mg._voiceSkipPresses || 0, 0);
});
