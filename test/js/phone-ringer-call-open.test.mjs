// m07 proof E2: a ringer call (including the Architect's terminal look) must show the
// caller at once. History stays in the thread; the whole-phone intro preload is skipped;
// the first spoken line does not wait out the 1 s typing indicator.
// Run with: node --test test/js/phone-ringer-call-open.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const srcPath = join(here, '../../public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js');
const src = readFileSync(srcPath, 'utf8');
console.log = () => {};

const INJECT = ['PhoneChatHistory', 'PhoneChatConversation', 'isVoicedCall', 'voicedCallKnots',
    'callStartKnots', 'callHomeKnot', 'attachPretext', 'processGameActionTags'];

function asyncMethod(name, deps) {
    const m = src.match(new RegExp(`\\n    async ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const body = m[2].replace('super.start();', 'this._superStart();');
    const factory = new Function(...INJECT, `return async function (${m[1]}) {\n${body}\n};`);
    return factory(...INJECT.map(k => deps[k]));
}

function harness({ loadStory, history = [] } = {}) {
    class PhoneChatConversation {
        constructor(npcId) { this.npcId = npcId; this.engine = { story: {} }; }
        static async waitForPreload() {}
        static isPreloadedOpening() { return false; }
        loadStory(source) { this.storyJson = { root: [] }; return loadStory ? loadStory(this, source) : Promise.resolve(true); }
        goToEntryKnot() {}
        goToKnot() {}
        goToKnotOrEntry() { return null; }
        syncItemsToInk() {}
    }
    class PhoneChatHistory {
        loadHistory() { return history; }
        markAllRead() {}
    }
    const deps = {
        PhoneChatHistory, PhoneChatConversation,
        isVoicedCall: () => true,
        voicedCallKnots: () => ['redirect_live'],
        callStartKnots: () => ['redirect_live'], callHomeKnot: () => 'start',
        attachPretext: async () => null, processGameActionTags: () => {}
    };
    const drawn = [];
    const ui = {
        elements: { contactListView: { style: {} }, conversationView: { style: {} } },
        showConversation() {},
        showContactList() {},
        addMessages() {}, showNotification() {},
        cleanup() { this.elements = {}; }
    };
    const npc = { id: 'the_architect', displayName: 'The Architect', storyPath: 'a.json', currentKnot: 'start', storyJSON: {} };
    const mg = {
        _resetSkip() {}, _pace: () => Promise.resolve(),
        params: {},
        gameState: { isActive: true },
        npcManager: { getNPC: () => npc },
        inkEngine: {},
        ui,
        drawn,
        _superStart() { this.gameState.isActive = true; },
        preloadCalls: 0,
        preloadIntroMessages: async function () { this.preloadCalls += 1; },
        _beginSocialRun() {},
        continueStory() {},
        showCurrentChoices() {},
        saveStoryState() {},
        _refreshCallButton() {},
        _drawOpenedHistory(h, ctx) { drawn.push({ n: h.length, callScreenOnly: ctx.callScreenOnly }); },
        currentNPCId: 'the_architect',
    };
    mg.openConversation = asyncMethod('openConversation', deps);
    mg.start = asyncMethod('start', deps);
    return { mg, drawn };
}

test('a ringer call skips the whole-phone intro preload and opens the named contact', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 } };
    try {
        const { mg } = harness();
        mg.params = { ringerCall: { id: 'call-1' }, voiced: true, theme: 'terminal' };
        let opened = null;
        mg.openConversation = async (id) => { opened = id; };
        await mg.start();
        assert.equal(mg.preloadCalls, 0, 'no whole-phone preload on a ringer call');
        assert.equal(opened, 'the_architect');
    } finally {
        globalThis.window = dom.window;
    }
});

test('a text phone still preloads intros before the contact list', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 } };
    try {
        const { mg } = harness();
        mg.currentNPCId = null;
        mg.params = {};
        await mg.start();
        assert.equal(mg.preloadCalls, 1);
    } finally {
        globalThis.window = dom.window;
    }
});

test('a terminal ringer call does not draw thread history on the call screen', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    try {
        const history = [
            { type: 'call', text: 'Missed call: No caller ID' },
            { type: 'npc', text: 'You let it ring. Sensible. Don\'t look for the trace.' },
        ];
        const { mg, drawn } = harness({ history });
        mg.params = { ringerCall: { id: 'call-1' }, voiced: true, theme: 'terminal', startKnot: 'redirect_live', npcId: 'the_architect' };
        await mg.openConversation('the_architect');
        assert.equal(drawn.length, 1);
        assert.equal(drawn[0].callScreenOnly, true, 'terminal ringer call hides history');
    } finally {
        globalThis.window = dom.window;
    }
});

test('an answered ringer call settles the preloaded greeting; real texts stay unread', () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 } };
    try {
        const m = src.match(/\n    _drawOpenedHistory\((history, \{[^}]*\})\) \{\n([\s\S]*?)\n    \}\n/);
        assert.ok(m, '_drawOpenedHistory found');
        const draw = new Function('isVoicedCall', `return function (${m[1]}) {\n${m[2]}\n};`)(() => true);
        const history = [
            { type: 'npc', text: 'Greeting.', preloaded: true, read: false },
            { type: 'npc', text: 'A text that arrived.', read: false },
        ];
        let synced = 0;
        const mg = { params: { ringerCall: { id: 'call-1' }, callViewFrom: 2 }, ui: {}, history: { markAllRead() {} },
            _requestPhoneSync() { synced++; } };
        draw.call(mg, history, { conversationHistory: history, callScreenOnly: true, conversation: {} });
        assert.deepEqual(history.map((r) => r.read), [true, false]);
        assert.equal(synced, 1);
    } finally {
        globalThis.window = dom.window;
    }
});

test('a terminal text thread still draws its history', async () => {
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, npcConversationStateManager: null };
    try {
        const history = [{ type: 'npc', text: 'Earlier line.' }];
        const { mg, drawn } = harness({ history });
        mg.params = { theme: 'terminal' };
        await mg.openConversation('the_architect');
        assert.equal(drawn.length, 1);
        assert.equal(drawn[0].callScreenOnly, false);
    } finally {
        globalThis.window = dom.window;
    }
});

// First-line timing uses the real minigame methods on a jsdom terminal UI.
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = globalThis.window || dom.window;
globalThis.document = globalThis.document || dom.window.document;

const uiStubs = `
const displayPhoneLine = (type, text) => ({ type, text }), otherSpeaker = () => null,
  displayDashes = (s) => s, messageClockText = () => '9:41', ASSETS_PATH = '';
const noop = () => {};
const portraitFor = () => ({}), npcDmFields = () => ({}), onAccentColour = noop;
class TTSManager {} class MusicController {} class ChatInfluence {} class PhoneChatConversation {} class InkEngine {}
const hasHiddenChoicesBelow = noop, numberedChoiceText = noop, createBottomPin = () => ({}),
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
  addEventListener() {}
  cleanup() {}
}
const openModalCount = () => 0;
class PhoneChatUI {} class PhoneChatHistory {} class InkEngine {} class PhoneCallVoice {} class TTSManager {}
class PhoneChatConversation { static stepKnot() { return null; } static async waitForPreload() {} static isPreloadedOpening() { return false; } }
const phoneCloseLocked = noop, phoneEscapeAction = noop, FORCED_CALL_END_CLOSE_MS = 0, TERMINAL_CALL_END_READ_MS = 0,
  attachPretext = async () => null, processGameActionTags = noop, choiceAsksEnding = () => false,
  confirmEndingBeforeChoice = async () => true, partitionSlowTags = () => ({}),
  classifyPhoneLine = (t, raw) => ({ type: 'npc', text: raw }),
  displayPhoneLine = () => ({}), phoneStepLines = (t) => String(t || '').split('|').filter(Boolean), choiceIndexFromKey = () => -1,
  whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false, threadSpeaks = () => false,
  phoneLineVoice = noop, outcomeLineVoice = noop, stepDeliveries = () => [], voicedCallKnots = () => new Set(), callUnfinished = () => false,
  callStartKnots = () => new Set(), callHomeKnot = () => 'start', deliveryFromTags = () => null, resolvePhoneApp = () => ({}),
  npcDmFields = () => ({}), profileLaunch = () => ({});
`;
const mgSrc = src.replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import(dataUrl(mgHeader + mgSrc));

function delayRig(params) {
    document.body.innerHTML = '<div id="host"><div id="messages-container"></div><div id="choices-container"></div><div id="typing-indicator" style="display:none"></div></div>';
    const ui = Object.create(UI.prototype);
    ui.isTerminalTheme = true;
    ui.isCallMode = false;
    ui.elements = {
        messagesContainer: document.getElementById('messages-container'),
        choicesContainer: document.getElementById('choices-container'),
        typingIndicator: document.getElementById('typing-indicator'),
    };
    ui.scrollToBottom = () => {};
    ui.addChoices = () => {};
    const waits = [];
    const mg = Object.create(PhoneChatMinigame.prototype);
    mg.ui = ui;
    mg.params = params;
    mg.isConversationActive = true;
    mg._typeoutRun = 1;
    mg.history = { addMessage() {} };
    mg.playMessageSent = () => {};
    mg.saveStoryState = () => {};
    mg.gameState = { isActive: true };
    mg._placeCallFromTags = () => false;
    mg._releaseForcedCall = () => {};
    mg._finishPretextCall = () => false;
    mg._notifyConversationEnded = () => {};
    mg._endingKeptGoing = async () => false;
    mg._showStoryLine = async (_raw, typingDelayMs) => { waits.push(typingDelayMs); return true; };
    mg._runLineTags = () => {};
    mg._applyLineTags = () => {};
    mg._resetSkip = () => {};
    mg._setBatchBudget = () => {};
    mg._setRepliesCue = () => {};
    mg._beginBatch = () => 1;
    mg._scaledPause = (ms) => ms;
    mg._pace = async () => {};
    return { mg, waits };
}

test('a ringer call starts its first spoken line with no typing-indicator wait', async () => {
    const { mg, waits } = delayRig({ ringerCall: { id: 'call-1' }, theme: 'terminal', voiced: true });
    await mg._presentOutput(['You found the real Austin numbers.'], [], { choices: [], canContinue: false, hasEnded: false }, { tagsApplied: true });
    assert.deepEqual(waits, [0]);
});

test('a later line on the same ringer call keeps the usual typing wait', async () => {
    const { mg, waits } = delayRig({ ringerCall: { id: 'call-1' }, theme: 'terminal', voiced: true });
    await mg._presentOutput(['First.', 'Second.'], [], { choices: [], canContinue: false, hasEnded: false }, { tagsApplied: true });
    assert.deepEqual(waits, [0, 1000]);
});

test('a text thread still waits out the typing indicator on its first line', async () => {
    const { mg, waits } = delayRig({ theme: 'terminal' });
    await mg._presentOutput(['Hello.'], [], { choices: [], canContinue: false, hasEnded: false }, { tagsApplied: true });
    assert.deepEqual(waits, [1000]);
});
