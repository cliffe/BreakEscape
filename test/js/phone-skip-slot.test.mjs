// The phone's Skip slot (calls: status bar; terminal threads: header): it keeps its place, swallows taps
// when empty, a tap on the thread never skips, and a keyboard pick focuses the reply group, not a reply.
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
globalThis.MutationObserver = dom.window.MutationObserver;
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
  CALL_SPEAKING_HTML = '', CALL_CONTROLS_HTML = '';
`;
// The real call status bar, so _renderCallChrome() has the place it puts the slot
const callStatus = readFileSync(join(chat, 'phone-call-ui.js'), 'utf8').match(/export (const CALL_STATUS_HTML = `[\s\S]*?`;)/)[1];
const uiSrc = readFileSync(join(chat, 'phone-chat-ui.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const uiMod = await import(dataUrl(uiStubs + callStatus + '\n' + uiSrc));
const UI = uiMod.PhoneChatUI || uiMod.default;

// A fake call voice: speak() records the line and holds until skip()/stop(), or a timer of ms.
globalThis.__speaks = [];
globalThis.__tagLog = [];
globalThis.__played = [];
globalThis.__orphans = [];
const helpers = readFileSync(join(chat, '../helpers/chat-helpers.js'), 'utf8');
const tapGuard = helpers.slice(helpers.indexOf('const DOUBLE_TAP_MS'), helpers.indexOf('* Process game action tags'))
    .replace(/\/\*\*\s*$/, '').replace(/^export /gm, '');
const mgHeader = tapGuard + `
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
  displayPhoneLine = (t, text) => ({ type: t, text }), phoneStepLines = (t) => String(t || '').split('|').filter(Boolean), choiceIndexFromKey = () => -1, isHomeStubMenu = () => false,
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
    mg.container = ui.container;
    mg.params = params;
    mg._eventListeners = [];
    mg.addEventListener = (el, type, h, o) => el.addEventListener(type, h, o);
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

const slot = () => document.getElementById('phone-skip-slot');
const btn = () => document.getElementById('phone-skip-button');
const empty = () => slot().classList.contains('phone-skip-slot--empty');
const renderUI = (terminal, call = false) => {
    document.body.innerHTML = '<div id="h"></div>';
    const ui = Object.create(UI.prototype);
    ui.container = document.getElementById('h');
    ui.params = { theme: terminal ? 'terminal' : 'phone' };
    ui.isTerminalTheme = terminal; ui.isSocialTheme = false; ui.isCallMode = call; ui.appChrome = false; ui.app = null;
    ui.render();
    return ui;
};

test('the slot is in the terminal header, last, and the Call button lands before it; a text thread has none', () => {
    const ui = renderUI(true);
    const header = document.getElementById('conversation-header');
    assert.equal(header.lastElementChild, slot());
    assert.equal(empty(), true, 'there, and empty, before anything plays');
    ui.elements = { conversationHeader: header };
    ui.setCallButton({ label: 'Call' }, () => {});
    assert.equal(header.lastElementChild, slot());
    assert.ok(header.querySelectorAll('button').length >= 2, 'the Call button was added');
    renderUI(false);
    assert.equal(slot(), null);
});

test('updateHeader() mid-call keeps the slot, and it still skips', () => {
    // The real render of a call screen, so where the slot is built is what is tested
    const ui = renderUI(false, true);
    const before = slot();
    const place = () => {
        assert.equal(slot().parentElement.id, 'call-status-bar', 'in the status bar');
        assert.equal(slot().nextElementSibling.id, 'call-timer', 'before the timer');
        assert.equal(slot().closest('.conversation-info'), null, 'not in the block updateHeader() rewrites');
    };
    place();
    ui.currentView = 'conversation';
    let presses = 0; ui.onSkipPress = () => presses++;
    ui.setSkipBatch(true);
    ui.npcManager = { getNPC: () => ({ displayName: 'Desk' }) };
    ui.mountInfluenceBar = () => {};
    ui.updateHeader('desk');
    assert.ok(slot() === before, 'the same slot');
    place();
    assert.equal(document.querySelectorAll('#phone-skip-slot').length, 1);
    btn().click();
    assert.equal(presses, 1);
});

test('the empty slot swallows taps: nothing skips, nothing behind hears it, no hang-up', () => {
    const r = rig({ terminal: false });
    let presses = 0, behind = 0; r.ui.onSkipPress = () => presses++;
    r.ui.container.addEventListener('click', () => behind++);
    assert.equal(empty(), true);
    for (const el of [slot(), btn()]) el.click();
    assert.equal(presses, 0);
    assert.equal(behind, 0);
    assert.equal(r.mg._isHangUpClickTarget({ target: slot() }), false, 'slot');
    assert.equal(r.mg._isHangUpClickTarget({ target: btn() }), false, 'button');
    assert.equal(r.mg._isHangUpClickTarget({ target: r.ui.elements.messagesContainer }), true, 'the thread still hangs up');
});

test('a thread tap does not skip a playing line; it lights the button', async () => {
    const c = clock(); const r = rig({ terminal: false });
    try {
        const { done } = await start(r, c);
        document.getElementById('messages-container').click();
        assert.equal(r.mg._callVoice.active, true, 'clip still playing');
        assert.equal(r.mg._voiceSkipPresses || 0, 0);
        assert.ok(btn().classList.contains('phone-skip-nudge'));
        btn().click();
        assert.equal(r.mg._voiceSkipPresses, 1);
        await c.advance(1500); btn().click(); await c.advance(50); await done;
    } finally { c.restore(); }
});

for (const n of [1, 5, 9, 28]) {
    test(`${n} replies: a late second tap at the slot picks nothing`, async () => {
        const c = clock(); const r = rig({ terminal: false });
        try {
            let picked = 0; r.mg.handleChoice = () => picked++;
            const choices = Array.from({ length: n }, (_, i) => ({ text: 'r' + i }));
            const done = r.mg._presentOutput(LINES, [], { ...RESULT, choices });
            await c.advance(1100);
            btn().click(); await c.advance(1500); btn().click(); await c.advance(50); await done;
            assert.equal(document.querySelectorAll('.choice-button').length, n);
            assert.equal(empty(), true, 'the slot stays, empty');
            btn().click(); slot().click();
            assert.equal(picked, 0);
            assert.equal(document.querySelectorAll('.choice-button').length, n);
        } finally { c.restore(); }
    });
}

test('after a keyboard pick the reply group has focus, and Space and Enter there pick nothing', () => {
    const r = rig({ terminal: false });
    let picked = 0; r.mg.handleChoice = () => picked++;
    r.ui.elements.choicesContainer.setAttribute('data-x', '');
    r.ui.addChoices([{ text: 'a' }, { text: 'b' }]);
    const first = document.querySelector('.choice-button');
    first.matches = (q) => q === ':focus-visible';
    first.focus();
    r.ui.clearChoices();
    r.ui.addChoices([{ text: 'c' }, { text: 'd' }]);
    const box = r.ui.elements.choicesContainer;
    assert.ok(document.activeElement === box, 'the group, not a reply');
    for (const key of [' ', 'Enter']) {
        const e = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        box.dispatchEvent(e);
        box.dispatchEvent(new window.KeyboardEvent('keyup', { key, bubbles: true }));
    }
    assert.equal(picked, 0);
});

// F1: a tap on the thread that only lights Skip is a press the tap guard remembers, so a second tap on
// that spot soon after the replies open is the same gesture and picks nothing
for (const [name, nudge, x, later, picks] of [
    ['the same spot 300 ms later', true, 100, 300, 0],
    ['elsewhere 300 ms later', true, 260, 300, 1],
    ['the same spot well after', true, 100, 900, 1],
    ['300 ms with no thread tap before (control)', false, 100, 300, 1],
]) {
    test(`thread tap, replies open, tap ${name}: ${picks ? 'picks' : 'no pick'}`, async () => {
        const c = clock(); const r = rig({ terminal: false });
        const realNow = performance.now; let now = 10000; performance.now = () => now;
        const tap = (el, atX) => {
            for (const type of ['pointerdown', 'click']) {
                el.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: atX, clientY: 300, detail: 1 }));
            }
        };
        try {
            let picked = 0; r.mg.handleChoice = () => picked++;
            const done = r.mg._presentOutput(LINES, [], { ...RESULT, choices: [{ text: 'r0' }, { text: 'r1' }] });   // two: the harness leaves button text empty
            await c.advance(1100);
            if (nudge) {
                tap(document.querySelector('.message-bubble'), 100);   // a subtitle (jsdom reads a tap on the box itself as its scrollbar)
                assert.ok(btn().classList.contains('phone-skip-nudge'));
                assert.equal(r.mg._voiceSkipPresses || 0, 0, 'the tap skips nothing');
            }
            now = 10010;
            btn().click(); await c.advance(1500); btn().click(); await c.advance(50); await done;
            await new Promise((r) => setImmediate(r));   // the guard's MutationObserver has seen the replies
            now = 10000 + later;
            tap(document.querySelector('.choice-button'), x);
            assert.equal(picked, picks);
        } finally { performance.now = realNow; c.restore(); }
    });
}

// F7
for (const terminal of [false, true]) {
    test(`once Skip all is engaged the button keeps reading "Skip all" (${terminal ? 'terminal' : 'call'})`, async () => {
        const c = clock(); const r = rig({ terminal });
        try {
            const { done } = await start(r, c);
            btn().click();
            await c.advance(terminal ? 4000 : 1500);
            btn().click();
            assert.equal(r.mg._skipAll, true);
            const check = () => {
                assert.equal(label(), 'Skip all');
                assert.equal(btn().getAttribute('aria-label'), 'Skip all lines');
            };
            assert.equal(empty(), false); check();
            r.ui.syncSkipHint(); check();
            await c.advance(5000); await done;
            assert.equal(empty(), true);
            assert.equal(label(), 'Skip', 'the next batch starts at Skip');
        } finally { c.restore(); }
    });
}

// F2 and F3 (CSS; the drawn result needs a live proof)
const phoneCss = readFileSync(new URL('../../public/break_escape/css/phone-chat-minigame.css', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
const decl = (selector) => {
    const found = [...phoneCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2]);
    assert.ok(found.length, selector);
    return found.join(';');
};

test('CSS: Skip is drawn 36px with a 44px tap area and takes no more row than before', () => {
    assert.match(decl('.phone-skip-button'), /height: 36px/);
    assert.match(decl('.phone-skip-slot'), /margin-block: -10px/);   // 36 - 20: the row still sees 16px
    // The view cuts off what sticks out above the slot (live: 38-40px was left of -4px all round), so the
    // button and the part below it must make 44px on their own
    const [, , , below] = decl('.phone-skip-slot::after').match(/inset: (-\d+)px (-\d+)px (-\d+)px/) || [];
    assert.ok(36 - Number(below) >= 46, `36px button and ${below}px below`);
    assert.match(decl('.phone-skip-button'), /white-space: nowrap/);
    assert.match(decl('.phone-skip-button'), /font-size: 16px/);
});

test('CSS: in the call bar the slot is drawn first, so the label, timer and panel room cannot move it', () => {
    assert.match(decl('.phone-call-mode .call-status-bar .phone-skip-slot'), /order: -1/);
    const bar = decl('.phone-call-mode #conversation-view .call-status-bar');
    assert.match(bar, /justify-content: flex-start/);
    assert.match(bar, /gap: 0/);
    assert.ok(phoneCss.lastIndexOf('gap: 0; }') > phoneCss.indexOf('gap: 8px;'), 'after the 820px bar rule it overrides');
    const lbl = decl('.phone-call-mode .call-status-bar .call-status-label');
    for (const re of [/flex: 1 1 0/, /min-width: 0/, /text-overflow: ellipsis/, /white-space: nowrap/]) assert.match(lbl, re);
    assert.match(decl('.phone-call-mode .call-status-bar .call-timer'), /flex-shrink: 0/);
});

test('CSS: at 320 wide "ON CALL" gets room without touching Skip; with Casebook the timer leaves the bar but stays readable', () => {
    const at = phoneCss.indexOf('@media screen and (max-width: 359px) and (max-height: 820px) {');
    assert.ok(at > phoneCss.indexOf('.call-panel-casebook { --call-bar-room: 140px; }'), 'after the room it overrides');
    const block = phoneCss.slice(at, phoneCss.indexOf('\n}\n', at));
    assert.doesNotMatch(block, /phone-skip-button|phone-skip-slot::after|order:/, 'Skip keeps its size, tap area and place');
    // The room still holds the buttons: 36px each, 8px apart, 6px from the edge
    const room = (cls) => Number(block.match(new RegExp(`\\.${cls} \\{ --call-bar-room: (\\d+)px; \\}`))[1]);
    assert.ok(room('call-panel-buttons') >= 2 * 36 + 8 + 6);
    assert.ok(room('call-panel-casebook') >= 3 * 36 + 2 * 8 + 6);
    assert.match(block, /call-panel-casebook \.call-status-dot \{ display: none; \}/);
    const timer = block.match(/call-panel-casebook \.call-timer \{([^}]*)\}/)[1];
    assert.match(timer, /clip: rect\(0 0 0 0\)/);
    assert.doesNotMatch(timer, /display: none|visibility: hidden/);
    assert.doesNotMatch(block, /font-size/, 'no smaller text');
});
