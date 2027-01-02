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
const menuHasKinds = () => false, fillKindButton = () => {};
const choicesNeedGate = () => false, gateContextFor = () => null, gateOf = () => null, applyGate = () => {}, showNudge = () => {}, regate = () => null, labelFor = () => '', applyCost = () => {}, syncInfluenceLabel = () => {};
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
globalThis.__played = [];
globalThis.__orphans = [];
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
    if (this._token && this._resolve) globalThis.__orphans.push(this._resolve);   // an old thread's clip left running
    const token = {}; this._token = token;
    // the clip is "requested" now (active from here, as the real class); it only plays after the fetch
    setTimeout(() => { if (this._token === token) globalThis.__played.push(text); }, globalThis.__fetchMs || 0);
    return new Promise((resolve) => { this._resolve = resolve; const t = setTimeout(() => { if (this._token === token) this._end(); }, 5000); this._t = t; });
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
  displayPhoneLine = (t, text) => ({ type: t, text }), phoneStepLines = (t) => String(t || '').split('|').filter(Boolean), choiceIndexFromKey = () => -1, guardChoiceTaps = () => null, isHomeStubMenu = () => false,
  whenSessionOverlayClosed = () => globalThis.__overlay || Promise.resolve(), isVoicedCall = (p) => !!p && p.voiced === true, threadSpeaks = () => false,
  phoneLineVoice = (line) => ({ speakerId: 'npc1', text: line.text }), outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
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

function rig({ terminal = false, params = { voiced: true } } = {}) {
    globalThis.__speaks = []; globalThis.__tagLog = []; globalThis.__played = []; globalThis.__overlay = null; globalThis.__fetchMs = 0; globalThis.__orphans = [];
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
    ui.container.prepend(ui._buildSkipSlot());
    for (const k of ['contactList', 'conversationHeader', 'backButton']) ui.elements[k] = document.createElement('div');
    const mg = Object.create(PhoneChatMinigame.prototype);
    mg.ui = ui;
    mg.params = params;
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
    mg.handleKeyPress = () => {};
    mg.setupEventListeners();   // the real wiring of the Skip button and the thread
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
const click = () => document.getElementById('phone-skip-button').click();
const slotEmpty = () => document.getElementById('phone-skip-slot').classList.contains('phone-skip-slot--empty');
const label = () => document.querySelector('.phone-skip-label').textContent;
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
            // end the batch by skipping the rest, then wait for it to finish
            click();
            await c.advance(50);
            await done;
            assert.deepEqual(r.hist, LINES, 'the batch finished with every line in the history');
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
            // Press count is 1 now. Another thread opens: closing flushes the old typeout (bumps its
            // run), and the new thread's batch starts. The old batch wakes later and must not clear it.
            assert.equal(r.mg._voiceSkipPresses, 1);
            r.mg._flushPendingMessages();
            const done3 = r.mg._presentOutput(['Other one.', 'Other two.'], [], RESULT);
            await c.advance(r.ui.isTerminalTheme ? 4000 : 1100);
            assert.equal(r.mg._voiceSkipPresses, 0, 'the new thread starts at zero');
            click();                       // counts in the new thread, skipping its first clip
            assert.equal(r.mg._voiceSkipPresses, 1);
            globalThis.__orphans.splice(0).forEach((f) => f());   // the old thread's clip ends: its batch wakes, stale
            await c.advance(r.ui.isTerminalTheme ? 4000 : 1500);
            assert.equal(r.mg._voiceSkipPresses, 1, 'a stale batch end does not clear the new count');
            assert.equal(r.mg._skipAll, false, 'one press in the new thread is not skip-all');
            r.mg._callVoice.skip(); r.mg.isConversationActive = false; r.mg._paceWake?.();
            await c.advance(10000); await done2.catch(() => {}); await done3.catch(() => {});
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

// ---- review R1 fixes ----

for (const [name, params] of [['disableClose', { voiced: true, disableClose: true }], ['ringerCall', { voiced: true, ringerCall: true }]]) {
    test(`call screen with ${name}: second press is still skip-all`, async () => {
        const c = clock(); const r = rig({ terminal: false, params });
        try {
            const { done } = await start(r, c);
            click(); await c.advance(1500); click(); await c.advance(50); await done;
            assert.equal(globalThis.__speaks.length, 2);
            assert.deepEqual(r.hist, LINES);
            assert.ok(document.querySelector('.choice-button'));
        } finally { c.restore(); }
    });
}

test('M1: a speaking terminal that is not a voiced call keeps the old rule (presses never count toward skip-all)', async () => {
    const c = clock(); const r = rig({ terminal: true, params: { theme: 'terminal' } });
    try {
        r.mg._terminalSpeaks = () => true;
        const done = r.mg._presentOutput(LINES, [], RESULT);
        await c.advance(1100);
        assert.equal(globalThis.__speaks[0], 'Line one.', 'its first line speaks beside the typeout');
        click();                           // a click skips the clip only
        assert.equal(r.mg._callVoice.active, false);
        assert.equal(r.mg._voiceSkipPresses || 0, 0, 'not counted');
        assert.equal(r.mg._skipAll, false);
        await c.advance(4000);
        click();
        assert.equal(r.mg._voiceSkipPresses || 0, 0);
        assert.equal(r.mg._skipAll, false, 'two presses are not skip-all here');
        // old terminal rule: a key in the wait between lines is what engages skip-all
        const before = globalThis.__speaks.length;
        assert.ok(before >= 2, 'later lines still speak');
        r.mg._callVoice.skip(); r.mg.isConversationActive = false; r.mg._paceWake?.();
        await c.advance(20000); await done.catch(() => {});
    } finally { c.restore(); }
});

test('M1: skip-all engaged by the terminal rule does not silence later clips of a non-voiced contact', async () => {
    const r = rig({ terminal: true, params: { theme: 'terminal' } });
    r.mg._terminalSpeaks = () => true;
    r.mg._skipAll = true;
    await r.mg._speakCallLine({ type: 'npc', text: 'Still spoken.' }, 'Still spoken.', { together: true });
    assert.deepEqual(globalThis.__speaks, ['Still spoken.']);
    r.mg._callVoice.skip();
});

test('m1: a choice during a preloaded opening ends the opening, and its clips do not count in the reply', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        r.mg.conversation = null;
        const opening = [{ type: 'npc', text: 'Open one.' }, { type: 'npc', text: 'Open two.' }, { type: 'npc', text: 'Open three.' }];
        const run = r.mg._speakPreloadedOpening(opening);
        await c.advance(10);
        assert.deepEqual(globalThis.__speaks, ['Open one.']);
        click();                           // press 1 of the opening: skips clip one
        await c.advance(10);
        assert.deepEqual(globalThis.__speaks, ['Open one.', 'Open two.']);
        r.mg._beginBatch();                // handleChoice starts the reply batch and stops the opening
        r.mg._stopOpening();
        await c.advance(10);
        await run;
        assert.deepEqual(globalThis.__speaks, ['Open one.', 'Open two.'], 'open three never speaks');
        assert.equal(r.mg._callVoice.active, false, 'the opening clip stopped');
        const done = r.mg._presentOutput(['Reply one.', 'Reply two.', 'Reply three.'], [], RESULT);
        await c.advance(1100);
        assert.equal(globalThis.__speaks.at(-1), 'Reply one.');
        click();
        await c.advance(1500);
        assert.equal(r.mg._skipAll, false, 'one press in the reply is not skip-all');
        assert.equal(globalThis.__speaks.at(-1), 'Reply two.');
        click(); await c.advance(50); await done;
    } finally { c.restore(); }
    const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8');
    const hc = src.slice(src.indexOf('async handleChoice('));
    assert.ok(hc.slice(0, 6000).includes('this._stopOpening()'), 'handleChoice stops the opening');
});

test('m2: a click on the thread never counts; a line lights Skip, a link, selection end or scrollbar does not', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        const { done } = await start(r, c);
        const box = document.getElementById('messages-container');
        const btn = document.getElementById('phone-skip-button');
        const lit = () => btn.classList.contains('phone-skip-nudge');
        const none = (what) => { assert.equal(r.mg._voiceSkipPresses || 0, 0, what); assert.equal(r.mg._callVoice.active, true, what); };
        const b = document.createElement('div'); b.className = 'message-bubble';
        b.innerHTML = '<span class="message-text">text <a href="#x">link</a></span>';
        box.appendChild(b);
        b.querySelector('a').click();
        none('link click ignored'); assert.equal(lit(), false, 'link click does not light Skip');
        const range = document.createRange(); range.selectNodeContents(b.querySelector('.message-text'));
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
        b.click();
        none('click ending a selection ignored'); assert.equal(lit(), false);
        sel.removeAllRanges();
        Object.defineProperty(box, 'clientWidth', { value: 300, configurable: true });
        const sb = new window.MouseEvent('click', { bubbles: true });
        Object.defineProperty(sb, 'offsetX', { value: 310 }); Object.defineProperty(sb, 'offsetY', { value: 5 });
        box.dispatchEvent(sb);
        none('scrollbar click ignored'); assert.equal(lit(), false);
        b.click();
        none('a click on a line does not skip'); assert.equal(lit(), true, 'it lights Skip instead');
        click();
        assert.equal(r.mg._voiceSkipPresses, 1, 'the Skip button counts');
        await c.advance(1500);
        click(); await c.advance(50); await done;
    } finally { c.restore(); }
});

test('m3: Skip from the first clip, Skip all after one press, back to Skip on skip-all, empty at batch end', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        const { done } = await start(r, c);
        assert.equal(slotEmpty(), false, 'E4: Skip is up from the first clip');
        assert.equal(label(), 'Skip');
        click();
        assert.equal(slotEmpty(), false, 'still up after the first press');
        assert.equal(label(), 'Skip all');
        await c.advance(1500);
        click();
        assert.equal(label(), 'Skip all', 'F7: keeps reading "Skip all" while the rest of the batch is skipped');
        await c.advance(50); await done;
        assert.equal(slotEmpty(), true, 'empty once the batch is over');
        // and at the end of a batch with one press only
        r.ui.elements.choicesContainer.innerHTML = '';   // a pick clears the first batch's choices
        const done2 = r.mg._presentOutput(['A.', 'B.'], [], RESULT);
        await c.advance(1100); click();
        assert.equal(slotEmpty(), false);
        assert.equal(label(), 'Skip all');
        r.mg._callVoice.skip(); r.mg.isConversationActive = false; r.mg._paceWake?.();
        r.mg._resetSkip();
        await c.advance(10000); await done2.catch(() => {});
        assert.equal(slotEmpty(), true, 'empty when the batch ends');
        assert.equal(label(), 'Skip');
    } finally { c.restore(); }
});

test('m3: the accessible name follows the label', () => {
    const r = rig({ terminal: false });
    const btn = document.getElementById('phone-skip-button');
    r.ui.setSkipBatch(true);
    assert.equal(btn.getAttribute('aria-label'), 'Skip this line');
    r.ui.setVoiceSkipHint(true);
    assert.equal(btn.getAttribute('aria-label'), 'Skip all lines');
    r.ui.setVoiceSkipHint(false);
    assert.equal(btn.getAttribute('aria-label'), 'Skip this line');
});

test('m4: skip-all engaged while the session overlay is up means no clip once it closes', async () => {
    const r = rig({ terminal: false });
    let open; globalThis.__overlay = new Promise((res) => { open = res; });
    const p = r.mg._speakCallLine({ type: 'npc', text: 'Late.' }, 'Late.');
    r.mg._engageSkipAll();
    open();
    await p;
    assert.deepEqual(globalThis.__speaks, [], 'no clip after the overlay closed');
});

test('m5: a stale batch token cannot reset a newer batch', () => {
    const r = rig({ terminal: false });
    const a = r.mg._beginBatch();
    const b = r.mg._beginBatch();
    r.mg._voiceSkipPresses = 1; r.mg._skipAll = true;
    r.mg._resetSkip(a);
    assert.equal(r.mg._voiceSkipPresses, 1); assert.equal(r.mg._skipAll, true);
    r.mg._resetSkip(b);
    assert.equal(r.mg._voiceSkipPresses, 0); assert.equal(r.mg._skipAll, false);
});

test('m8: a press while the clip is still being fetched counts and cancels it', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        globalThis.__fetchMs = 400;
        const done = r.mg._presentOutput(LINES, [], RESULT);
        await c.advance(1100);
        assert.equal(r.mg._callVoice.active, true, 'active during the fetch');
        click();
        assert.equal(r.mg._voiceSkipPresses, 1);
        await c.advance(1000);
        assert.ok(!globalThis.__played.includes('Line one.'), 'the cancelled clip never played');
        click(); await c.advance(50); await done;
    } finally { c.restore(); }
});

test('m8: choice clicks and keys on a choice are not skip presses', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        const { done } = await start(r, c);
        click(); await c.advance(1500); click(); await c.advance(50); await done;
        const choice = document.querySelector('.choice-button');
        assert.ok(choice);
        choice.click();
        assert.equal(r.mg._voiceSkipPresses, 0, 'a choice click is not counted');
        r.mg._onSkipKey({ key: 'Enter', target: choice, repeat: false, preventDefault() {}, stopPropagation() {} });
        assert.equal(r.mg._voiceSkipPresses, 0, 'Enter on a choice is not counted');
        assert.equal(r.mg._skipAll, false);
    } finally { c.restore(); }
});

const OPENING = [{ type: 'npc', text: 'Open one.' }, { type: 'npc', text: 'Open two.' }, { type: 'npc', text: 'Open three.' }];

test('n3a: close then reopen mid-batch: count, hint and skip-all start fresh', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        const { done } = await start(r, c);
        click();                                   // first counted press: "Skip all", count 1
        assert.equal(r.mg._voiceSkipPresses, 1);
        assert.equal(slotEmpty(), false);
        assert.equal(label(), 'Skip all');
        // closeConversation with its collaborators stubbed (the real method runs _resetSkip first)
        r.mg._flushPendingMessages = () => { r.mg._typeoutRun++; }; r.mg._endSocialRun = () => {}; r.mg._emitConversationClosed = () => {};
        r.ui.showContactList = () => {}; r.ui.cancelOpening = () => {};
        r.mg.closeConversation();
        assert.equal(r.mg._voiceSkipPresses, 0, 'count cleared by close');
        assert.equal(r.mg._skipAll, false);
        await c.advance(3000);   // the old batch's clip and wait end (the contact list, stubbed here, would empty it at once)
        assert.equal(slotEmpty(), true, 'Skip cleared by close');
        assert.equal(label(), 'Skip');
        // a stale press count must not make the next thread's first press a skip-all: reopen path
        r.mg._voiceSkipPresses = 1; r.mg._skipAll = true; r.ui.setSkipBatch(true); r.ui.setVoiceSkipHint(true);
        assert.equal(slotEmpty(), false);
        r.mg.gameState = { isActive: false };      // openConversation resets, then returns (phone closed)
        await r.mg.openConversation('npc1');
        assert.equal(r.mg._voiceSkipPresses, 0, 'count cleared by reopen');
        assert.equal(r.mg._skipAll, false, 'skip-all cleared by reopen');
        assert.equal(slotEmpty(), true, 'Skip cleared by reopen');
        assert.equal(label(), 'Skip');
        await c.advance(10000); await done.catch(() => {});
    } finally { c.restore(); }
});

test('n1: the hint and press count from a preloaded opening clear when the opening ends', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        r.mg.conversation = null;
        const run = r.mg._speakPreloadedOpening(OPENING);
        await c.advance(10);
        click();                                   // first counted press during the opening
        assert.equal(slotEmpty(), false, 'Skip shown during the opening');
        assert.equal(label(), 'Skip all');
        assert.equal(r.mg._voiceSkipPresses, 1);
        await c.advance(10);
        click();                                   // second press: skip-all, the rest of the opening goes silent
        assert.equal(r.mg._skipAll, true);
        await c.advance(10); await run;
        assert.equal(slotEmpty(), true, 'Skip gone once the opening ends');
        assert.equal(label(), 'Skip');
        assert.equal(r.mg._voiceSkipPresses, 0, 'count zero once the opening ends');
        assert.equal(r.mg._skipAll, false, 'skip-all cleared once the opening ends');
    } finally { c.restore(); }
    // and a single press with the opening running to its natural end
    const c2 = clock(); const r2 = rig({ terminal: false });
    try {
        r2.mg.conversation = null;
        const run = r2.mg._speakPreloadedOpening(OPENING);
        await c2.advance(10);
        click();
        assert.equal(slotEmpty(), false);
        assert.equal(label(), 'Skip all');
        await c2.advance(20000); await run;        // the remaining clips time out on their own
        assert.equal(slotEmpty(), true, 'Skip gone after a natural end');
        assert.equal(label(), 'Skip');
        assert.equal(r2.mg._voiceSkipPresses, 0);
    } finally { c2.restore(); }
});

test('n2: a choice that is not taken leaves the opening playing; one that is taken stops it', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        r.mg.conversation = {};
        const run = r.mg._speakPreloadedOpening(OPENING);
        await c.advance(10);
        assert.deepEqual(globalThis.__speaks, ['Open one.']);
        await r.mg.handleChoice(3);                // no such button: returns before taking anything
        assert.equal(r.mg._callVoice.active, true, 'the opening clip is still playing');
        click();                                   // skip clip one: the opening carries on to line two
        await c.advance(10);
        assert.deepEqual(globalThis.__speaks, ['Open one.', 'Open two.'], 'opening still speaking after the refused choice');
        // a "kept" ending check also leaves it playing
        r.mg._askEndingBeforeChoice = async () => 'kept';
        r.mg._setEndingChoicesAside = () => {};
        r.ui.elements.choicesContainer.innerHTML = '<button class="choice-button">Yes</button>';
        await r.mg.handleChoice(0);
        assert.equal(r.mg._callVoice.active, true, 'a kept ending choice leaves the opening clip playing');
        // a taken choice stops it (the real accept path runs makeChoice, so mark the effect directly)
        r.mg._stopOpening();
        await c.advance(10); await run;
        assert.deepEqual(globalThis.__speaks, ['Open one.', 'Open two.'], 'open three never speaks after a taken choice');
    } finally { c.restore(); }
    const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8');
    const hc = src.slice(src.indexOf('async handleChoice('));
    assert.ok(hc.indexOf('this._stopOpening()') > hc.indexOf("taken === 'kept'"), '_stopOpening sits after the not-taken returns');
    assert.ok(hc.indexOf('this._stopOpening()') > hc.indexOf('Invalid choice index'), '_stopOpening sits after the invalid-index return');
});
