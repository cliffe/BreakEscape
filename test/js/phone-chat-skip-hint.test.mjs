// Terminal phone chat: the Skip button in its header slot (filled while a line types or a pause runs)
// and the "Your reply options follow" pill (only while lines play before a reply set).
// (Harness copied from phone-terminal-skip.test.mjs. One press finishes the line being
// typed; a press in the "receiving_" indicator or the pause between lines skips all the waits and
// types the rest whole, so the choices come at once. Nobody pressing sees the old timings.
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

const mgHeader = `
const noop = () => {};
class MinigameScene {
  constructor(c, p) { this.container = c; this.params = p; this._eventListeners = []; }
  addEventListener(element, eventType, handler, options) {   // as base-minigame.js: add, remember, remove at cleanup
    element.addEventListener(eventType, handler, options);
    this._eventListeners.push({ element, eventType, handler, options });
  }
  cleanup() {
    this._eventListeners.forEach(({ element, eventType, handler, options }) => element.removeEventListener(eventType, handler, options));
    this._eventListeners = [];
  }
}
const openModalCount = () => globalThis.__modalCount || 0;
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const phoneCloseLocked = noop, phoneEscapeAction = noop, FORCED_CALL_END_CLOSE_MS = 0, TERMINAL_CALL_END_READ_MS = 0,
  attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (t, raw) => ({ type: 'npc', text: raw }),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => String(t || '').split('|').filter(Boolean), choiceIndexFromKey = () => -1, isHomeStubMenu = () => false,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false, threadSpeaks = () => false,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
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
        get now() { return now; },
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

function rig() {
    document.body.innerHTML = '<div id="host"><div id="messages-container"></div><div id="choices-container"></div><div id="typing-indicator" style="display:none"></div><div id="phone-skip-hint" class="phone-skip-hint" hidden><div class="phone-skip-hint-cue" hidden>Your reply options follow</div></div></div>';
    const ui = Object.create(UI.prototype);
    ui.isTerminalTheme = true;
    ui.isCallMode = false;
    ui.currentView = 'conversation';
    ui.container = document.getElementById('host');
    ui.elements = {
        messagesContainer: document.getElementById('messages-container'),
        choicesContainer: document.getElementById('choices-container'),
        typingIndicator: document.getElementById('typing-indicator'),
    };
    ui.scrollToBottom = () => {};
    ui.container.appendChild(ui._buildSkipSlot());
    const shown = [];
    const mg = Object.create(PhoneChatMinigame.prototype);
    mg.ui = ui;
    mg.params = { theme: 'terminal' };
    mg.isConversationActive = true;
    mg._typeoutRun = 1;
    mg.history = { addMessage() {} };
    mg.playMessageSent = () => {};
    mg.saveStoryState = () => {};
    mg.gameState = { isActive: true };
    ui.getCurrentView = () => 'conversation';
    ui.incomingCallShowing = () => false;
    ui.elements.messagesContainer.getClientRects = () => [{}];   // jsdom has no layout: say it is shown
    globalThis.__modalCount = 0;
    mg._placeCallFromTags = () => false;
    mg._releaseForcedCall = () => {};
    mg._finishPretextCall = () => false;
    mg._notifyConversationEnded = () => {};
    mg._endingKeptGoing = async () => false;
    const origAdd = ui.addMessage;
    ui.addMessage = async function (type, text) { await origAdd.call(this, type, text, true); shown.push(text); };
    return { ui, mg, shown, text: () => [...document.querySelectorAll('.message-bubble .message-text')].map((e) => e.textContent) };
}
const RESULT = { choices: [{ text: 'a' }], canContinue: false, hasEnded: false };
const hint = () => document.getElementById('phone-skip-hint');
const slotEmpty = () => document.getElementById('phone-skip-slot').classList.contains('phone-skip-slot--empty');

test('hint is hidden when idle, shown while a pause runs and while a line types, hidden at choices', async () => {
    const c = clock(); const r = rig();
    try {
        r.ui.syncSkipHint();
        assert.equal(hint().hidden, true);
        assert.equal(slotEmpty(), true);
        const done = r.mg._presentOutput(['One line.'], [], RESULT, { tagsApplied: true });
        await c.advance(10);
        assert.equal(hint().hidden, false, 'shown during the receiving indicator wait');
        assert.equal(slotEmpty(), false, 'Skip is up during the wait');
        await c.advance(1000);
        assert.equal(r.ui.isTypewriting(), true);
        assert.equal(hint().hidden, false, 'shown while the line types');
        assert.equal(slotEmpty(), false, 'Skip is up while it types');
        await c.advance(2000);
        await done;
        assert.ok(document.querySelector('.choice-button'), 'real addChoices put the choices up');
        assert.equal(hint().hidden, true, 'hidden once the choices are up');
        assert.equal(slotEmpty(), true, 'Skip empties once the choices are up');
    } finally { c.restore(); }
});

test('a skip press hides the hint once nothing is left to skip', async () => {
    const c = clock(); const r = rig();
    try {
        const done = r.mg._presentOutput(['One line.'], [], RESULT, { tagsApplied: true });
        await c.advance(10);
        assert.equal(hint().hidden, false, 'showing before the presses');
        assert.equal(slotEmpty(), false);
        r.mg._onSkipPress();
        r.mg._onSkipPress();
        await c.advance(2000);
        await done;
        assert.equal(hint().hidden, true);
        assert.equal(slotEmpty(), true);
    } finally { c.restore(); }
});

test('hint stays hidden outside the terminal theme', () => {
    const r = rig();
    r.ui.isTerminalTheme = false;
    r.ui.setRepliesExpected(true);
    r.ui.setPaceActive(true);
    assert.equal(hint().hidden, true);
});

test('markup and style: pixel font, no radius, hidden attribute respected', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/phone-chat-minigame.css'), 'utf8');
    const rule = css.slice(css.indexOf('.phone-terminal-theme .phone-skip-hint {'));
    const block = rule.slice(0, rule.indexOf('}'));
    assert.match(block, /font-family: 'GNF'/);
    assert.doesNotMatch(block, /border-radius/);
    // Status text, not a button: no border, the screen's own black behind it, still 16px
    assert.match(block, /border: 0;/);
    assert.match(block, /background: #000;/);
    assert.match(block, /font-size: 16px/);
    assert.match(css, /\.phone-skip-hint\[hidden\]\s*\{\s*display: none/);
    // The pill no longer needs a strip of its own on a landscape phone: it is not shown there
    assert.doesNotMatch(css, /\.phone-terminal-theme \.conversation-view \.choices-container:empty \{ min-height: 36px; \}/);
    assert.match(css, /@media \(max-height: 500px\)[\s\S]*\.phone-terminal-theme \.phone-skip-hint \{ display: none; \}/);
    const button = css.slice(css.indexOf('.phone-skip-button {'));
    const buttonBlock = button.slice(0, button.indexOf('}'));
    assert.match(buttonBlock, /font-family: 'GNF'/);
    assert.match(buttonBlock, /border: 2px solid/);
    assert.match(buttonBlock, /border-radius: 0/);
});

test('M1: choices up while a preloaded opening still types keeps the hint hidden', async () => {
    const c = clock(); const r = rig();
    try {
        r.ui.setRepliesExpected(true);
        const typing = r.ui.addMessage('npc', 'A long preloaded opening line.', true);
        assert.equal(r.ui.isTypewriting(), true);
        assert.equal(hint().hidden, false, 'shown while typing');
        r.ui.addChoices([{ text: 'a' }]);   // the real method, run against the rig DOM
        assert.ok(document.querySelector('.choice-button'), 'real addChoices built the button');
        assert.equal(r.ui.isTypewriting(), true, 'still typing');
        assert.equal(hint().hidden, true, 'hidden with choices up');
        assert.equal(slotEmpty(), false, 'Skip stays for the line still typing under the replies');
        r.ui.clearChoices();
        assert.equal(hint().hidden, false, 'back once the choices go and the line still types');
        r.ui.skipTypewriter();
        await typing;
        assert.equal(hint().hidden, true);
        assert.equal(slotEmpty(), true);
    } finally { c.restore(); }
});

test('m1: going back to the contact list mid-line hides the hint; reopening shows it again', async () => {
    const c = clock(); const r = rig();
    try {
        r.ui.setRepliesExpected(true);
        const typing = r.ui.addMessage('npc', 'Mid line text here.', true);
        assert.equal(hint().hidden, false);
        r.ui.currentView = 'contact-list';
        r.ui.syncSkipHint();
        assert.equal(hint().hidden, true, 'hidden on the contact list');
        assert.equal(slotEmpty(), true, 'no Skip on the contact list');
        await c.advance(10);
        r.ui.currentView = 'conversation';
        r.ui.syncSkipHint();
        assert.equal(hint().hidden, false, 'shown again in the thread while the line still types');
        assert.equal(slotEmpty(), false);
        r.ui.skipTypewriter();
        await typing;
    } finally { c.restore(); }
});

test('m1: showContactList and showConversation call syncSkipHint', () => {
    const body = (name) => uiSrc.slice(uiSrc.indexOf(`    ${name}(`)).split('\n    }\n')[0];
    assert.match(body('showContactList'), /syncSkipHint\(\)/);
    assert.match(body('showConversation'), /syncSkipHint\(\)/);
});

test('n4: the hint stays up while a voiced clip plays and goes when it ends', () => {
    const r = rig();
    r.ui.setRepliesExpected(true);
    r.ui.setCallSpeaking(true);
    assert.equal(hint().hidden, false);
    assert.equal(slotEmpty(), false);
    r.ui.setCallSpeaking(false);
    assert.equal(hint().hidden, true);
    assert.equal(slotEmpty(), true);
});

test('n3: the button reads Skip on every device and names the keys; no thread tooltip or "Tap to skip"', () => {
    const { SKIP_LABEL, SKIP_ALL_LABEL } = uiMod;
    assert.equal(SKIP_LABEL, 'Skip');
    assert.equal(SKIP_ALL_LABEL, 'Skip all');
    const saved = globalThis.window;
    for (const coarse of [false, true]) {
        globalThis.window = { matchMedia: () => ({ matches: coarse }) };
        try {
            const r = rig();
            const btn = document.getElementById('phone-skip-button');
            r.ui.setCallSpeaking(true);
            assert.equal(btn.querySelector('.phone-skip-label').textContent, 'Skip');
            assert.equal(btn.title, 'Space or Enter');
            assert.equal(btn.getAttribute('aria-label'), 'Skip this line');
            assert.equal(r.ui.elements.messagesContainer.getAttribute('title'), null);
        } finally { globalThis.window = saved; }
    }
    assert.doesNotMatch(uiSrc, /Tap to skip|click to skip|Click, Space or Enter to skip/);
});

test('n2: render() creates the hint only in the terminal theme, once, inside .phone-screen', () => {
    const build = (theme) => {
        document.body.innerHTML = '<div id="host"></div>';
        const ui = Object.create(UI.prototype);
        ui.container = document.getElementById('host');
        ui.params = { theme };
        ui.isTerminalTheme = theme === 'terminal';
        ui.isSocialTheme = theme === 'social';
        ui.isCallMode = false;
        ui.appChrome = false;
        ui.app = null;
        ui.render();
        ui.render();
        return document.querySelectorAll('#phone-skip-hint');
    };
    const term = build('terminal');
    assert.equal(term.length, 1);
    assert.ok(term[0].closest('.phone-screen'));
    assert.equal(term[0].hidden, true);
    assert.equal(build('default').length, 0);
});

test('m1: addChoices calls syncSkipHint itself (source match)', () => {
    const body = (name) => uiSrc.slice(uiSrc.indexOf(`    ${name}(`)).split('\n    }\n')[0];
    assert.match(body('addChoices'), /syncSkipHint\(\)/);
    assert.match(body('clearChoices'), /syncSkipHint\(\)/);
});

test('n1: the choices container template is empty so :empty matches before clearChoices', () => {
    document.body.innerHTML = '<div id="host"></div>';
    const ui = Object.create(UI.prototype);
    ui.container = document.getElementById('host');
    ui.params = { theme: 'terminal' };
    ui.isTerminalTheme = true; ui.isSocialTheme = false; ui.isCallMode = false; ui.appChrome = false; ui.app = null;
    ui.render();
    assert.equal(document.querySelector('.choices-container').matches(':empty'), true);
});

test('n3: the hint hides while an overlay panel is up, even with a clip playing', () => {
    const r = rig();
    r.ui.setRepliesExpected(true);
    r.ui.setCallSpeaking(true);
    assert.equal(hint().hidden, false);
    assert.equal(slotEmpty(), false);
    r.ui.setOverlayOpen(true);
    assert.equal(hint().hidden, true, 'hidden under the debrief');
    assert.equal(slotEmpty(), true);
    r.ui.setCallSpeaking(false);
    r.ui.setCallSpeaking(true);
    assert.equal(hint().hidden, true, 'still hidden when another clip starts');
    assert.equal(slotEmpty(), true);
    r.ui.setOverlayOpen(false);
    assert.equal(hint().hidden, false);
    assert.equal(slotEmpty(), false);
    r.ui.setCallSpeaking(false);
});

test('n3: the pretext debrief path tells the phone UI to hide and restore the hint', () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-pretext.js'), 'utf8');
    assert.match(src, /setOverlayOpen\?\.\(true\)[\s\S]*renderDebrief\(container/);
    assert.match(src, /onDone: \(\) => \{[\s\S]*setOverlayOpen\?\.\(false\)/);
});

test('p1: a whole batch types in about 12 s at most; short batches keep 28 ms a character', () => {
    const { typewriterCharDelay } = uiMod;
    assert.ok(typewriterCharDelay(40) === 28, 'a short batch keeps 28 ms');
    assert.ok(typewriterCharDelay(428) === 28, 'at the boundary still 28 ms');
    assert.ok(typewriterCharDelay(800) * 800 <= 12000, 'Ghost opening block (800 chars) types in 12 s, not 22 s');
    assert.ok(typewriterCharDelay(800) < 28, 'a long batch types faster than 28 ms');
    assert.ok(typewriterCharDelay(100000) === 10, 'never faster than 10 ms a character');
    assert.ok(typewriterCharDelay(0) === 28, 'empty is safe');
    assert.ok(/typewriterCharDelay\(this\._blockChars \|\| text\.length\)/.test(uiSrc), 'the typewriter uses the batch budget');
    assert.ok(/_setBatchBudget\(accumulatedMessages/.test(mgSrc), 'the minigame sets the batch size');
    assert.ok((mgSrc.match(/_setBatchBudget\(accumulatedMessages/g) || []).length === 2, 'both the story and the choice paths set the budget');
});

test('p1b: pauses shrink so a whole batch (typing plus pauses) is about 15 s at most', () => {
    const { batchPauseScale, typewriterCharDelay } = uiMod;
    const lines = 12, chars = 800, pauses = lines * (1000 + 700) + (lines - 1) * 400;
    const total = (sc) => typewriterCharDelay(chars) * chars + pauses * sc;
    const sc = batchPauseScale(chars, pauses);
    assert.ok(pauses + typewriterCharDelay(chars) * chars > 25000, 'the unscaled long batch is far over budget');
    assert.ok(sc < 1 && sc >= 0.15, 'long batch pauses scale down but not to nothing: ' + sc);
    assert.ok(total(sc) <= 16000, 'scaled batch fits 15 s: ' + total(sc));
    assert.ok(batchPauseScale(60, 2 * 1000 + 400) === 1, 'a short batch keeps its pauses');
    assert.ok(batchPauseScale(500, 0) === 1, 'no pauses is safe');
    assert.ok(batchPauseScale(0, 5000) === 1, 'no text is safe');
    assert.ok(batchPauseScale(100000, 20000) === 0.15, 'floor at 0.15');
    const ui = Object.create(UI.prototype);
    ui.setBlockChars(chars, pauses);
    assert.ok(ui.scalePause(1000) === 1000, 'not the terminal theme: pauses unscaled');
    ui.isTerminalTheme = true; ui.isCallMode = false;
    ui.setBlockChars(chars, pauses);
    ui.isCallMode = true; ui.setBlockChars(chars, pauses);
    assert.ok(ui.scalePause(1000) === 1000, 'call screen: pauses unscaled');
    ui.isCallMode = false; ui.setBlockChars(chars, pauses);
    assert.ok(ui.scalePause(1000) < 1000 && ui.scalePause(1000) >= 150, 'scalePause shortens a pause');
    ui.setBlockChars(0);
    assert.ok(ui.scalePause(1000) === 1000, 'cleared budget leaves pauses alone');
    assert.ok(/_setRepliesCue\(lastResult/.test(mgSrc) && (mgSrc.match(/_setRepliesCue\(lastResult, accumulatedTags\)/g) || []).length === 2, 'both paths set the cue');
    assert.ok(/setBlockChars\?\.\(0\);\s*this\.ui\?\.setRepliesExpected\?\.\(false\)/.test(mgSrc), '_resetSkip clears the budget and cue');
    assert.ok(batchPauseScale(800, 16400, false) === (15000 / 16400), 'no typing time leaves more for pauses');
    assert.ok(/lines\.length \* \(typingMs \+ 700\)/.test(mgSrc) && /scalePause\(TERMINAL_BLINK_MS\)/.test(uiSrc), 'the cursor blink is inside the budget');
    assert.ok(/_scaledPause\(TYPING_DELAY_MS\)/.test(mgSrc) && /_scaledPause\(INTER_MESSAGE_MS\)/.test(mgSrc), 'the minigame scales both pauses');
});

test('p1c: the typewriter types by elapsed time, so late timers do not stretch a line', () => {
    assert.ok(/Math\.floor\(\(Date\.now\(\) - anchorAt\) \/ charDelay\)/.test(uiSrc), 'ticks catch up to elapsed time');
});

test('p2: the terminal hint says the reply options follow', () => {
    document.body.innerHTML = '<div id="host"></div>';
    const ui = Object.create(UI.prototype);
    ui.container = document.getElementById('host');
    ui.params = { theme: 'terminal' };
    ui.isTerminalTheme = true; ui.isSocialTheme = false; ui.isCallMode = false; ui.appChrome = false; ui.app = null;
    ui.render();
    const cue = document.querySelector('#phone-skip-hint .phone-skip-hint-cue');
    assert.ok(cue !== null, 'cue line exists');
    assert.ok(/reply options follow/i.test(cue.textContent), 'cue wording');
});

test('p3: the cue shows only when replies are expected; landscape hides it', () => {
    document.body.innerHTML = '<div id="host"></div>';
    const ui = Object.create(UI.prototype);
    ui.container = document.getElementById('host');
    ui.params = { theme: 'terminal' };
    ui.isTerminalTheme = true; ui.isSocialTheme = false; ui.isCallMode = false; ui.appChrome = false; ui.app = null;
    ui.render();
    const cue = document.querySelector('.phone-skip-hint-cue');
    assert.ok(cue.hidden === true, 'hidden until replies are expected');
    ui.setRepliesExpected(true);
    assert.ok(cue.hidden === false, 'shown when choices follow');
    ui.setRepliesExpected(false);
    assert.ok(cue.hidden === true, 'hidden when the story ends or exits');
    assert.equal(cue.parentElement.id, 'phone-skip-hint', 'the cue lives in the pill');
    assert.ok(/max-height: 500px[\s\S]*\.phone-terminal-theme \.phone-skip-hint \{ display: none; \}/.test(readFileSync(join(chat, '../../../css/phone-chat-minigame.css'), 'utf8')), 'landscape hides the pill, so the cue');
});
